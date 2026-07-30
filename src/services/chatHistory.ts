import type { AxiosResponse } from 'axios'

import { listAllHistoryByAdmin, listAppHistory } from '@/api/chatHistory'
import { asGeneratedLongId, unwrapApiData } from '@/utils/api'
import { normalizePageNumber, normalizePageTotal, requireAppId } from '@/utils/app'
import { normalizeChatHistoryId, normalizeChatHistoryRecords } from '@/utils/chatHistory'
import type {
  ChatHistoryCursorPage,
  ChatHistoryId,
  ChatHistoryMessageType,
  ChatHistoryPage,
} from '@/utils/chatHistory'

export const CHAT_HISTORY_PAGE_SIZE = 10
export const ADMIN_CHAT_HISTORY_PAGE_SIZE_MAX = 100

export interface ApplicationHistoryQuery {
  appId: string
  beforeId?: ChatHistoryId
  pageSize?: number
}

export interface AdminChatHistoryQuery {
  pageNum?: number
  pageSize?: number
  appId?: string
  userId?: string
  messageType?: ChatHistoryMessageType
}

type ApiPayloadResponse<T> = AxiosResponse<{
  code?: number
  data?: T
  message?: string
}>

function unwrapGeneratedResponse<T>(response: unknown, fallback: string): T {
  // The generated history methods expose the documented inner schema, while the runtime
  // response still uses the project's BaseResponse envelope.
  return unwrapApiData(response as ApiPayloadResponse<T>, fallback)
}

function normalizePageSize(value: number | undefined, maximum: number): number {
  return Math.min(normalizePageNumber(value, CHAT_HISTORY_PAGE_SIZE), maximum)
}

function normalizeOptionalFilterId(value: string | undefined, label: string): number | undefined {
  const normalized = value?.trim()
  return normalized
    ? asGeneratedLongId(normalizeChatHistoryId(normalized, `${label}不合法`))
    : undefined
}

export async function queryApplicationHistory(
  input: ApplicationHistoryQuery,
): Promise<ChatHistoryCursorPage> {
  const pageSize = normalizePageSize(input.pageSize, 20)
  const beforeId = input.beforeId
    ? asGeneratedLongId(normalizeChatHistoryId(input.beforeId, '对话游标不合法'))
    : undefined
  const response = await listAppHistory({
    appId: asGeneratedLongId(requireAppId(input.appId, '应用 ID 不合法')),
    beforeId,
    pageSize,
  })
  const page = unwrapGeneratedResponse<API.ChatHistoryCursorPageVO>(response, '对话历史加载失败')
  const records = normalizeChatHistoryRecords(page.records)
  const hasMore = page.hasMore === true
  const nextCursor = hasMore
    ? normalizeChatHistoryId(page.nextCursor, '服务端返回了无效的下一页游标')
    : undefined

  return { records, hasMore, nextCursor }
}

export async function queryAdminChatHistory(
  input: AdminChatHistoryQuery,
): Promise<ChatHistoryPage> {
  const pageNum = normalizePageNumber(input.pageNum, 1)
  const pageSize = normalizePageSize(input.pageSize, ADMIN_CHAT_HISTORY_PAGE_SIZE_MAX)
  const response = await listAllHistoryByAdmin({
    pageNum,
    pageSize,
    appId: normalizeOptionalFilterId(input.appId, '应用 ID'),
    userId: normalizeOptionalFilterId(input.userId, '用户 ID'),
    messageType: input.messageType,
  })
  const page = unwrapGeneratedResponse<API.Page>(response, '对话列表加载失败')

  return {
    records: normalizeChatHistoryRecords(page.records as API.ChatHistoryVO[] | undefined).reverse(),
    total: normalizePageTotal(page.total),
    current: normalizePageNumber(page.current, pageNum),
    pageSize: normalizePageNumber(page.size, pageSize),
  }
}
