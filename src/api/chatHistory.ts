// @ts-ignore
/* eslint-disable */
import request from '@/request'

/** List chat history for moderation Administrators can page through active history across applications, optionally filtering by appId, userId, or messageType. Results are ordered by createTime and id descending. POST /chatHistory/admin/list/page/vo */
export async function listAllHistoryByAdmin(
  body: API.ChatHistoryAdminQueryDTO,
  options?: { [key: string]: any }
) {
  return request<API.Page>('/chatHistory/admin/list/page/vo', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    data: body,
    ...(options || {}),
  })
}

/** Load application chat history The application owner or an administrator can load the latest messages. Omit beforeId for the newest page and pass nextCursor to prepend older messages. Records are returned in chronological display order. POST /chatHistory/list/page/vo */
export async function listAppHistory(
  body: API.ChatHistoryCursorQueryDTO,
  options?: { [key: string]: any }
) {
  return request<API.ChatHistoryCursorPageVO>('/chatHistory/list/page/vo', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    data: body,
    ...(options || {}),
  })
}
