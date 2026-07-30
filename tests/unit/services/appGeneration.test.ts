import { afterEach, describe, expect, it, vi } from 'vitest'

import {
  GenerationError,
  consumeGenerationSse,
  streamApplicationGeneration,
} from '@/services/appGeneration'

const encoder = new TextEncoder()
const terminalErrorEvent =
  'event:error\ndata:{"code":50001,"message":"AI 返回内容不完整，请重试","status":"FAILED"}\n\n'

function makeStream(chunks: Array<string | Uint8Array>): ReadableStream<Uint8Array> {
  return new ReadableStream({
    start(controller) {
      chunks.forEach((chunk) =>
        controller.enqueue(typeof chunk === 'string' ? encoder.encode(chunk) : chunk),
      )
      controller.close()
    },
  })
}

describe('application generation SSE', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('reconstructs UTF-8 content split across byte and line boundaries', async () => {
    const bytes = encoder.encode(
      'data: {"d":"你好"}\n\nevent: done\ndata: {"previewUrl":"http://localhost:9330/p/1","expiresAt":1900000000}\n\n',
    )
    const chunks = [bytes.slice(0, 15), bytes.slice(15, 20), bytes.slice(20, 31), bytes.slice(31)]
    const content: string[] = []

    await expect(
      consumeGenerationSse(makeStream(chunks), (value) => content.push(value)),
    ).resolves.toEqual({
      previewUrl: 'http://localhost:9330/p/1',
      expiresAt: 1_900_000_000_000,
    })
    expect(content).toEqual(['你好'])
  })

  it('supports CRLF, comments, named message events, and multiline data', async () => {
    const content: string[] = []
    const stream = makeStream([
      ': heartbeat\r\n\r\nevent: message\r\ndata: {"d":\r\ndata: "完成"}\r\n\r\n',
      'event: done\r\ndata: {"previewUrl":"https://preview.example.com/a","expiresAt":1900000000000}\r\n\r\n',
    ])

    await consumeGenerationSse(stream, (value) => content.push(value))
    expect(content).toEqual(['完成'])
  })

  it('propagates a valid terminal error with its safe message and business code', async () => {
    await expect(
      consumeGenerationSse(makeStream([terminalErrorEvent]), () => undefined),
    ).rejects.toMatchObject<Partial<GenerationError>>({
      name: 'GenerationError',
      message: 'AI 返回内容不完整，请重试',
      kind: 'http',
      code: 50001,
    })
  })

  it('reconstructs a terminal error split across UTF-8 and frame boundaries', async () => {
    const bytes = encoder.encode(terminalErrorEvent)
    const messageIndex = terminalErrorEvent.indexOf('内')
    const splitInsideCharacter =
      encoder.encode(terminalErrorEvent.slice(0, messageIndex)).length + 1
    const chunks = [
      bytes.slice(0, 7),
      bytes.slice(7, splitInsideCharacter),
      bytes.slice(splitInsideCharacter, bytes.length - 1),
      bytes.slice(bytes.length - 1),
    ]

    await expect(consumeGenerationSse(makeStream(chunks), () => undefined)).rejects.toMatchObject<
      Partial<GenerationError>
    >({
      message: 'AI 返回内容不完整，请重试',
      kind: 'http',
      code: 50001,
    })
  })

  it('keeps partial content before propagating a terminal error', async () => {
    const content: string[] = []
    const source = `data:{"d":"partial"}\n\n${terminalErrorEvent}`

    await expect(
      consumeGenerationSse(makeStream([source]), (value) => content.push(value)),
    ).rejects.toMatchObject<Partial<GenerationError>>({
      message: 'AI 返回内容不完整，请重试',
      code: 50001,
    })
    expect(content).toEqual(['partial'])
  })

  it('rejects malformed terminal error JSON as a protocol failure', async () => {
    await expect(
      consumeGenerationSse(makeStream(['event:error\ndata:not-json\n\n']), () => undefined),
    ).rejects.toMatchObject<Partial<GenerationError>>({
      message: '生成服务返回了无法解析的错误消息',
      kind: 'protocol',
    })
  })

  it.each([
    ['missing code', '{"message":"生成失败","status":"FAILED"}'],
    ['non-numeric code', '{"code":"50001","message":"生成失败","status":"FAILED"}'],
    ['zero code', '{"code":0,"message":"生成失败","status":"FAILED"}'],
    ['blank message', '{"code":50001,"message":"   ","status":"FAILED"}'],
    ['missing status', '{"code":50001,"message":"生成失败"}'],
    ['wrong status', '{"code":50001,"message":"生成失败","status":"SUCCEEDED"}'],
  ])('rejects an invalid terminal error payload: %s', async (_name, data) => {
    await expect(
      consumeGenerationSse(makeStream([`event:error\ndata:${data}\n\n`]), () => undefined),
    ).rejects.toMatchObject<Partial<GenerationError>>({
      message: '生成服务返回了无效的错误消息',
      kind: 'protocol',
    })
  })

  it.each([
    ['content', 'data:{"d":"late"}\n\n'],
    [
      'done',
      'event:done\ndata:{"previewUrl":"https://preview.example.com/a","expiresAt":1900000000000}\n\n',
    ],
  ])('rejects %s sent after a terminal error', async (_name, trailingEvent) => {
    await expect(
      consumeGenerationSse(makeStream([`${terminalErrorEvent}${trailingEvent}`]), () => undefined),
    ).rejects.toMatchObject<Partial<GenerationError>>({
      message: '生成服务在错误后继续发送了消息',
      kind: 'protocol',
    })
  })

  it.each([
    ['missing done', 'data: {"d":"partial"}\n\n', '提前结束'],
    [
      'duplicate done',
      'event: done\ndata: {"previewUrl":"https://preview.example.com/a","expiresAt":1900000000000}\n\nevent: done\ndata: {"previewUrl":"https://preview.example.com/b","expiresAt":1900000000000}\n\n',
      '重复发送',
    ],
    ['malformed json', 'data: nope\n\n', '无法解析'],
    ['invalid content shape', 'data: {"value":"no d"}\n\n', '无效的消息格式'],
    [
      'invalid done payload',
      'event: done\ndata: {"previewUrl":"javascript:alert(1)","expiresAt":0}\n\n',
      '无效的预览信息',
    ],
  ])('rejects %s', async (_name, source, expectedMessage) => {
    await expect(consumeGenerationSse(makeStream([source]), () => undefined)).rejects.toThrow(
      expectedMessage,
    )
  })

  it('uses credentialed POST JSON and emits content', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(
        new Response(
          makeStream([
            'data: {"d":"ready"}\n\nevent: done\ndata: {"previewUrl":"https://preview.example.com/a","expiresAt":1900000000000}\n\n',
          ]),
          { status: 200, headers: { 'Content-Type': 'text/event-stream' } },
        ),
      )
    vi.stubGlobal('fetch', fetchMock)
    const controller = new AbortController()
    const content: string[] = []

    await streamApplicationGeneration({
      appId: '9007199254740993123',
      message: '  调整颜色  ',
      signal: controller.signal,
      onContent: (value) => content.push(value),
    })

    expect(fetchMock).toHaveBeenCalledWith(
      '/api/app/chat/gen/code',
      expect.objectContaining({
        method: 'POST',
        credentials: 'include',
        body: JSON.stringify({ appId: '9007199254740993123', message: '调整颜色' }),
        signal: controller.signal,
      }),
    )
    expect(content).toEqual(['ready'])
  })

  it('maps HTTP business codes and cancellation into stable errors', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ code: 40100, message: '请先登录' }), {
          status: 401,
          headers: { 'Content-Type': 'application/json' },
        }),
      )
      .mockRejectedValueOnce(new DOMException('aborted', 'AbortError'))
    vi.stubGlobal('fetch', fetchMock)

    const activeController = new AbortController()
    await expect(
      streamApplicationGeneration({
        appId: '1',
        signal: activeController.signal,
        onContent: () => undefined,
      }),
    ).rejects.toMatchObject<Partial<GenerationError>>({ kind: 'authentication', code: 40100 })

    const abortedController = new AbortController()
    abortedController.abort()
    await expect(
      streamApplicationGeneration({
        appId: '1',
        signal: abortedController.signal,
        onContent: () => undefined,
      }),
    ).rejects.toMatchObject<Partial<GenerationError>>({ kind: 'cancelled' })
  })
})
