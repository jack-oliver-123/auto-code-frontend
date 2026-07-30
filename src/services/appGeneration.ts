import { ApiError } from '@/utils/api'
import { getSafePreviewUrl, normalizeExpiry, requireAppId } from '@/utils/app'
import type { AppId, ApplicationPreview } from '@/utils/app'

export type GenerationErrorKind =
  | 'authentication'
  | 'authorization'
  | 'password-change'
  | 'http'
  | 'network'
  | 'protocol'
  | 'cancelled'

export class GenerationError extends ApiError {
  readonly kind: GenerationErrorKind
  readonly status?: number

  constructor(message: string, kind: GenerationErrorKind, code?: number, status?: number) {
    super(message, code)
    this.name = 'GenerationError'
    this.kind = kind
    this.status = status
  }
}

export interface StreamApplicationGenerationInput {
  appId: AppId
  message?: string
  signal: AbortSignal
  onContent: (content: string) => void
}

interface FailurePayload {
  code?: number
  message?: string
}

function getGenerationEndpoint(): string {
  const baseUrl = (import.meta.env.VITE_API_BASE_URL || '/api').replace(/\/$/, '')
  return `${baseUrl}/app/chat/gen/code`
}

function errorKindFor(code?: number, status?: number): GenerationErrorKind {
  if (code === 40100 || status === 401) {
    return 'authentication'
  }

  if (code === 40301) {
    return 'password-change'
  }

  if (code === 40101 || status === 403) {
    return 'authorization'
  }

  return 'http'
}

async function readFailurePayload(response: Response): Promise<FailurePayload> {
  try {
    const text = await response.text()
    const value = JSON.parse(text) as FailurePayload
    return value && typeof value === 'object' ? value : {}
  } catch {
    return {}
  }
}

function parseContentEvent(data: string): string {
  let value: unknown

  try {
    value = JSON.parse(data)
  } catch {
    throw new GenerationError('生成服务返回了无法解析的消息', 'protocol')
  }

  if (!value || typeof value !== 'object' || typeof (value as { d?: unknown }).d !== 'string') {
    throw new GenerationError('生成服务返回了无效的消息格式', 'protocol')
  }

  return (value as { d: string }).d
}

function parseDoneEvent(data: string): ApplicationPreview {
  let value: unknown

  try {
    value = JSON.parse(data)
  } catch {
    throw new GenerationError('生成服务返回了无法解析的完成消息', 'protocol')
  }

  if (!value || typeof value !== 'object') {
    throw new GenerationError('生成服务返回了无效的完成消息', 'protocol')
  }

  const previewUrl = getSafePreviewUrl((value as { previewUrl?: unknown }).previewUrl as string)
  const expiresAt = normalizeExpiry((value as { expiresAt?: unknown }).expiresAt)

  if (!previewUrl || !expiresAt) {
    throw new GenerationError('生成服务返回了无效的预览信息', 'protocol')
  }

  return { previewUrl, expiresAt }
}

function parseErrorEvent(data: string): GenerationError {
  let value: unknown

  try {
    value = JSON.parse(data)
  } catch {
    throw new GenerationError('生成服务返回了无法解析的错误消息', 'protocol')
  }

  if (!value || typeof value !== 'object') {
    throw new GenerationError('生成服务返回了无效的错误消息', 'protocol')
  }

  const payload = value as { code?: unknown; message?: unknown; status?: unknown }

  if (
    typeof payload.code !== 'number' ||
    !Number.isSafeInteger(payload.code) ||
    payload.code <= 0 ||
    typeof payload.message !== 'string' ||
    !payload.message.trim() ||
    payload.status !== 'FAILED'
  ) {
    throw new GenerationError('生成服务返回了无效的错误消息', 'protocol')
  }

  return new GenerationError(payload.message, errorKindFor(payload.code), payload.code)
}

function getFrameBoundary(buffer: string): { index: number; length: number } | undefined {
  const match = /\r?\n\r?\n/.exec(buffer)
  return match?.index === undefined ? undefined : { index: match.index, length: match[0].length }
}

export async function consumeGenerationSse(
  stream: ReadableStream<Uint8Array>,
  onContent: (content: string) => void,
): Promise<ApplicationPreview> {
  const reader = stream.getReader()
  const decoder = new TextDecoder()
  let buffer = ''
  let doneEvent: ApplicationPreview | undefined
  let doneCount = 0
  let terminalError: GenerationError | undefined

  const consumeFrame = (frame: string) => {
    let eventName = ''
    const dataLines: string[] = []

    for (const line of frame.split(/\r?\n/)) {
      if (!line || line.startsWith(':')) {
        continue
      }

      const separatorIndex = line.indexOf(':')
      const field = separatorIndex === -1 ? line : line.slice(0, separatorIndex)
      let value = separatorIndex === -1 ? '' : line.slice(separatorIndex + 1)

      if (value.startsWith(' ')) {
        value = value.slice(1)
      }

      if (field === 'event') {
        eventName = value
      } else if (field === 'data') {
        dataLines.push(value)
      }
    }

    if (!dataLines.length) {
      if (eventName === 'error') {
        throw new GenerationError('生成服务返回了无效的错误消息', 'protocol')
      }

      return
    }

    const data = dataLines.join('\n')

    if (terminalError) {
      throw new GenerationError('生成服务在错误后继续发送了消息', 'protocol')
    }

    if (eventName === 'done') {
      doneCount += 1

      if (doneCount > 1) {
        throw new GenerationError('生成服务重复发送了完成消息', 'protocol')
      }

      doneEvent = parseDoneEvent(data)
      return
    }

    if (doneCount) {
      throw new GenerationError('生成服务在完成后继续发送了内容', 'protocol')
    }

    if (eventName === 'error') {
      terminalError = parseErrorEvent(data)
      return
    }

    if (eventName && eventName !== 'message') {
      return
    }

    onContent(parseContentEvent(data))
  }

  const consumeAvailableFrames = () => {
    let boundary = getFrameBoundary(buffer)

    while (boundary) {
      const frame = buffer.slice(0, boundary.index)
      buffer = buffer.slice(boundary.index + boundary.length)
      consumeFrame(frame)
      boundary = getFrameBoundary(buffer)
    }

    if (terminalError) {
      throw terminalError
    }
  }

  try {
    while (true) {
      const { value, done } = await reader.read()

      if (done) {
        break
      }

      buffer += decoder.decode(value, { stream: true })
      consumeAvailableFrames()
    }

    buffer += decoder.decode()
    consumeAvailableFrames()

    if (buffer.trim()) {
      consumeFrame(buffer)

      if (terminalError) {
        throw terminalError
      }
    }
  } catch (error) {
    await reader.cancel().catch(() => undefined)
    throw error
  } finally {
    reader.releaseLock()
  }

  if (doneCount !== 1 || !doneEvent) {
    throw new GenerationError('生成连接提前结束，请重试', 'protocol')
  }

  return doneEvent
}

export async function streamApplicationGeneration(
  input: StreamApplicationGenerationInput,
): Promise<ApplicationPreview> {
  const appId = requireAppId(input.appId, '缺少有效的应用 ID')
  const message = input.message?.trim()

  try {
    const response = await fetch(getGenerationEndpoint(), {
      method: 'POST',
      credentials: 'include',
      headers: {
        Accept: 'text/event-stream',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ appId, message: message || undefined }),
      signal: input.signal,
    })

    const contentType = response.headers.get('content-type') || ''

    if (!response.ok || contentType.includes('application/json')) {
      const payload = await readFailurePayload(response)
      throw new GenerationError(
        payload.message || `生成请求失败（HTTP ${response.status}）`,
        errorKindFor(payload.code, response.status),
        payload.code,
        response.status,
      )
    }

    if (!response.body) {
      throw new GenerationError('浏览器未收到生成数据流', 'protocol')
    }

    return await consumeGenerationSse(response.body, input.onContent)
  } catch (error) {
    if (error instanceof GenerationError) {
      throw error
    }

    if (input.signal.aborted || (error instanceof DOMException && error.name === 'AbortError')) {
      throw new GenerationError('生成已停止', 'cancelled')
    }

    throw new GenerationError(
      error instanceof Error && error.message ? error.message : '无法连接生成服务',
      'network',
    )
  }
}
