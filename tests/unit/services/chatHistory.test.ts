import { beforeEach, describe, expect, it, vi } from 'vitest'

const apiMocks = vi.hoisted(() => ({
  listAllHistoryByAdmin: vi.fn(),
  listAppHistory: vi.fn(),
}))

vi.mock('@/api/chatHistory', () => apiMocks)

import { queryAdminChatHistory, queryApplicationHistory } from '@/services/chatHistory'

describe('chat history service', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('loads a ten-message cursor page, preserves Long ids, and sorts by creation time', async () => {
    apiMocks.listAppHistory.mockResolvedValue({
      data: {
        code: 0,
        data: {
          records: [
            {
              id: '9007199254740993124',
              appId: '9007199254740993000',
              userId: '7',
              messageType: 'ai',
              message: '第二条',
              createTime: '2026-07-25T08:00:01Z',
            },
            {
              id: '9007199254740993123',
              appId: '9007199254740993000',
              userId: '7',
              messageType: 'user',
              message: '第一条',
              createTime: '2026-07-25T08:00:00Z',
            },
          ],
          hasMore: true,
          nextCursor: '9007199254740993123',
        },
      },
    })

    await expect(queryApplicationHistory({ appId: '9007199254740993000' })).resolves.toMatchObject({
      records: [
        { id: '9007199254740993123', message: '第一条' },
        { id: '9007199254740993124', message: '第二条' },
      ],
      hasMore: true,
      nextCursor: '9007199254740993123',
    })
    expect(apiMocks.listAppHistory).toHaveBeenCalledWith({
      appId: '9007199254740993000',
      beforeId: undefined,
      pageSize: 10,
    })
  })

  it('passes the next cursor and rejects malformed history records', async () => {
    apiMocks.listAppHistory
      .mockResolvedValueOnce({
        data: { code: 0, data: { records: [], hasMore: false } },
      })
      .mockResolvedValueOnce({
        data: {
          code: 0,
          data: {
            records: [{ id: '1', appId: '8', messageType: 'system', message: '无效类型' }],
            hasMore: false,
          },
        },
      })

    await queryApplicationHistory({ appId: '8', beforeId: '20', pageSize: 10 })
    expect(apiMocks.listAppHistory).toHaveBeenLastCalledWith({
      appId: '8',
      beforeId: '20',
      pageSize: 10,
    })
    await expect(queryApplicationHistory({ appId: '8' })).rejects.toThrow('消息类型')
  })

  it('normalizes administrator filters, caps page size, and keeps newest records first', async () => {
    apiMocks.listAllHistoryByAdmin.mockResolvedValue({
      data: {
        code: 0,
        data: {
          records: [
            {
              id: '32',
              appId: '12',
              userId: '7',
              messageType: 'ai',
              message: '最新回复',
              createTime: '2026-07-25T08:00:02Z',
            },
            {
              id: '31',
              appId: '12',
              userId: '7',
              messageType: 'user',
              message: '较早需求',
              createTime: '2026-07-25T08:00:01Z',
            },
          ],
          total: '2',
          current: 1,
          size: 100,
        },
      },
    })

    const page = await queryAdminChatHistory({
      pageNum: 1,
      pageSize: 500,
      appId: ' 12 ',
      userId: '7',
      messageType: 'ai',
    })

    expect(apiMocks.listAllHistoryByAdmin).toHaveBeenCalledWith({
      pageNum: 1,
      pageSize: 100,
      appId: '12',
      userId: '7',
      messageType: 'ai',
    })
    expect(page).toMatchObject({
      records: [{ id: '32' }, { id: '31' }],
      total: 2,
      pageSize: 100,
    })
  })
})
