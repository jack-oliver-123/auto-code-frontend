import { ApiError } from '@/utils/api'

export type ChatHistoryId = string
export type ChatHistoryMessageType = 'user' | 'ai'

export interface ChatHistoryRecord {
  id: ChatHistoryId
  message: string
  messageType: ChatHistoryMessageType
  appId: ChatHistoryId
  userId?: ChatHistoryId
  createTime?: string
}

export interface ChatHistoryCursorPage {
  records: ChatHistoryRecord[]
  hasMore: boolean
  nextCursor?: ChatHistoryId
}

export interface ChatHistoryPage {
  records: ChatHistoryRecord[]
  total: number
  current: number
  pageSize: number
}

export function normalizeChatHistoryId(
  value: unknown,
  message = '服务端返回了无效的对话记录 ID',
): ChatHistoryId {
  if (typeof value === 'string') {
    const normalized = value.trim()

    if (/^[1-9]\d*$/.test(normalized)) {
      return normalized
    }
  }

  if (typeof value === 'number' && Number.isSafeInteger(value) && value > 0) {
    return String(value)
  }

  throw new ApiError(message)
}

function normalizeOptionalChatHistoryId(
  value: unknown,
  message: string,
): ChatHistoryId | undefined {
  return value === undefined || value === null ? undefined : normalizeChatHistoryId(value, message)
}

export function normalizeChatHistoryRecord(value: API.ChatHistoryVO): ChatHistoryRecord {
  if (typeof value.message !== 'string') {
    throw new ApiError('服务端返回了无效的对话消息')
  }

  if (value.messageType !== 'user' && value.messageType !== 'ai') {
    throw new ApiError('服务端返回了无效的消息类型')
  }

  return {
    id: normalizeChatHistoryId(value.id),
    message: value.message,
    messageType: value.messageType,
    appId: normalizeChatHistoryId(value.appId, '服务端返回了无效的应用 ID'),
    userId: normalizeOptionalChatHistoryId(value.userId, '服务端返回了无效的用户 ID'),
    createTime: typeof value.createTime === 'string' ? value.createTime : undefined,
  }
}

function compareDecimalIds(first: ChatHistoryId, second: ChatHistoryId): number {
  if (first.length !== second.length) {
    return first.length - second.length
  }

  return first.localeCompare(second)
}

export function sortChatHistoryChronologically(records: ChatHistoryRecord[]): ChatHistoryRecord[] {
  return [...records].sort((first, second) => {
    const firstTime = first.createTime ? Date.parse(first.createTime) : Number.NaN
    const secondTime = second.createTime ? Date.parse(second.createTime) : Number.NaN

    if (Number.isFinite(firstTime) && Number.isFinite(secondTime) && firstTime !== secondTime) {
      return firstTime - secondTime
    }

    return compareDecimalIds(first.id, second.id)
  })
}

export function normalizeChatHistoryRecords(values?: API.ChatHistoryVO[]): ChatHistoryRecord[] {
  const uniqueRecords = new Map<ChatHistoryId, ChatHistoryRecord>()

  for (const value of values ?? []) {
    const record = normalizeChatHistoryRecord(value)
    uniqueRecords.set(record.id, record)
  }

  return sortChatHistoryChronologically([...uniqueRecords.values()])
}

export function getChatHistoryTypeLabel(type: ChatHistoryMessageType): string {
  return type === 'ai' ? 'AI' : '用户'
}

export function formatChatHistoryDate(value?: string): string {
  if (!value) {
    return '-'
  }

  const date = new Date(value)

  if (Number.isNaN(date.getTime())) {
    return value
  }

  return new Intl.DateTimeFormat('zh-CN', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).format(date)
}
