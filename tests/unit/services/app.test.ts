import { beforeEach, describe, expect, it, vi } from 'vitest'

const apiMocks = vi.hoisted(() => ({
  addApp: vi.fn(),
  createAppPreview: vi.fn(),
  deleteApp: vi.fn(),
  deleteAppByAdmin: vi.fn(),
  deployApp: vi.fn(),
  getAppVoById: vi.fn(),
  getAppVoByIdByAdmin: vi.fn(),
  getGoodAppVoById: vi.fn(),
  listAppVoByPageByAdmin: vi.fn(),
  listGoodAppVoByPage: vi.fn(),
  listMyAppVoByPage: vi.fn(),
  updateApp: vi.fn(),
  updateAppByAdmin: vi.fn(),
}))

vi.mock('@/api/application', () => apiMocks)

import {
  buildAdminUpdatePayload,
  buildOwnerUpdatePayload,
  createApplication,
  deleteAdminApplication,
  deleteOwnerApplication,
  deployApplication,
  fetchAdminApplication,
  fetchFeaturedApplication,
  fetchOwnerApplication,
  queryAdminApplications,
  queryFeaturedApplications,
  queryMyApplications,
  refreshApplicationPreview,
  updateAdminApplication,
  updateOwnerApplication,
} from '@/services/app'

describe('application service', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('preserves a Long application id as a string', async () => {
    apiMocks.addApp.mockResolvedValue({
      data: { code: 0, data: '9007199254740993123' },
    })

    await expect(createApplication('  创建一个排班应用  ')).resolves.toBe('9007199254740993123')
    expect(apiMocks.addApp).toHaveBeenCalledWith({ initPrompt: '创建一个排班应用' })
  })

  it('normalizes detail URLs and rejects a malformed identifier', async () => {
    apiMocks.getAppVoById
      .mockResolvedValueOnce({
        data: {
          code: 0,
          data: {
            id: '42',
            userId: '7',
            appName: '库存台账',
            cover: 'javascript:alert(1)',
            deployUrl: 'https://apps.example.com/inventory',
          },
        },
      })
      .mockResolvedValueOnce({ data: { code: 0, data: { id: 0 } } })

    await expect(fetchOwnerApplication('42')).resolves.toMatchObject({
      id: '42',
      userId: '7',
      cover: undefined,
      deployUrl: 'https://apps.example.com/inventory',
    })
    await expect(fetchOwnerApplication('42')).rejects.toThrow('无效的应用 ID')
  })

  it('caps owner queries at 20 and normalizes page records', async () => {
    apiMocks.listMyAppVoByPage.mockResolvedValue({
      data: {
        code: 0,
        data: { records: [{ id: '88', appName: '巡检' }], total: '21', current: 1, size: 20 },
      },
    })

    await expect(
      queryMyApplications({ pageNum: 2, pageSize: 200, appName: '  巡检  ' }),
    ).resolves.toMatchObject({ records: [{ id: '88' }], total: 21, pageSize: 20 })
    expect(apiMocks.listMyAppVoByPage).toHaveBeenCalledWith({
      pageNum: 2,
      pageSize: 20,
      appName: '巡检',
      sortField: undefined,
      sortOrder: undefined,
    })
  })

  it('normalizes featured and administrator detail adapters', async () => {
    apiMocks.getGoodAppVoById.mockResolvedValue({
      data: {
        code: 0,
        data: { id: '43', appName: '精选排班', cover: 'https://example.com/cover.png' },
      },
    })
    apiMocks.getAppVoByIdByAdmin.mockResolvedValue({
      data: { code: 0, data: { id: '44', userId: '7', appName: '管理应用' } },
    })

    await expect(fetchFeaturedApplication('43')).resolves.toMatchObject({
      id: '43',
      cover: 'https://example.com/cover.png',
    })
    await expect(fetchAdminApplication('44')).resolves.toMatchObject({ id: '44', userId: '7' })
    expect(apiMocks.getGoodAppVoById).toHaveBeenCalledWith({ id: '43' })
    expect(apiMocks.getAppVoByIdByAdmin).toHaveBeenCalledWith({ id: '44' })
  })

  it('queries featured applications through the public adapter', async () => {
    apiMocks.listGoodAppVoByPage.mockResolvedValue({
      data: {
        code: 0,
        data: { records: [{ id: '45', appName: '精选巡检' }], total: 1, current: 1, size: 20 },
      },
    })

    await expect(queryFeaturedApplications({ pageSize: 50 })).resolves.toMatchObject({
      records: [{ id: '45' }],
      total: 1,
      pageSize: 20,
    })
    expect(apiMocks.listGoodAppVoByPage).toHaveBeenCalledWith(
      expect.objectContaining({ pageNum: 1, pageSize: 20 }),
    )
  })

  it('serializes active administrator query fields and caps page size', async () => {
    apiMocks.listAppVoByPageByAdmin.mockResolvedValue({
      data: { code: 0, data: { records: [], total: 0 } },
    })

    await queryAdminApplications({
      pageNum: 1,
      pageSize: 500,
      id: '9007199254740993123',
      userId: '9',
      appName: '  报表  ',
      cover: ' ',
      priority: 99,
    })

    expect(apiMocks.listAppVoByPageByAdmin).toHaveBeenCalledWith(
      expect.objectContaining({
        pageSize: 100,
        id: '9007199254740993123',
        userId: '9',
        appName: '报表',
        cover: undefined,
        priority: 99,
      }),
    )
  })

  it('whitelists owner and administrator update payloads', async () => {
    apiMocks.updateApp.mockResolvedValue({ data: { code: 0, data: true } })
    apiMocks.updateAppByAdmin.mockResolvedValue({ data: { code: 0, data: true } })

    const unsafeOwnerInput = {
      id: '12',
      appName: '  新名称  ',
      cover: 'https://example.com/not-allowed.png',
      priority: 99,
    }
    const unsafeAdminInput = {
      id: '12',
      appName: '  管理名称  ',
      cover: ' https://example.com/cover.png ',
      priority: 99,
      deployKey: 'not-allowed',
    }

    await updateOwnerApplication(unsafeOwnerInput)
    await updateAdminApplication(unsafeAdminInput)

    expect(apiMocks.updateApp).toHaveBeenCalledWith({ id: '12', appName: '新名称' })
    expect(apiMocks.updateAppByAdmin).toHaveBeenCalledWith({
      id: '12',
      appName: '管理名称',
      cover: 'https://example.com/cover.png',
      priority: 99,
    })
  })

  it('validates mutation fields before sending them', () => {
    expect(() => buildOwnerUpdatePayload({ id: '1', appName: ' ' })).toThrow('应用名称')
    expect(() => buildAdminUpdatePayload({ id: '1', priority: -1 })).toThrow('优先级')
    expect(() => buildAdminUpdatePayload({ id: '1', cover: 'javascript:alert(1)' })).toThrow(
      'HTTP 或 HTTPS',
    )
    expect(buildAdminUpdatePayload({ id: '1', cover: ' ' })).toEqual({ id: '1', cover: '' })
  })

  it('rejects malformed preview metadata', async () => {
    apiMocks.createAppPreview.mockResolvedValue({
      data: { code: 0, data: { previewUrl: 'javascript:alert(1)', expiresAt: 100 } },
    })

    await expect(refreshApplicationPreview('8')).rejects.toThrow('无效的预览地址')
  })

  it('normalizes deployment metadata and rejects unsafe deployment URLs', async () => {
    apiMocks.deployApp
      .mockResolvedValueOnce({
        data: {
          code: 0,
          data: {
            deployKey: ' shift-app ',
            deployUrl: 'https://apps.example.com/shift-app',
            deployedTime: ' 2026-07-25T08:00:00Z ',
          },
        },
      })
      .mockResolvedValueOnce({
        data: { code: 0, data: { deployUrl: 'javascript:alert(1)' } },
      })

    await expect(deployApplication('8')).resolves.toEqual({
      deployKey: 'shift-app',
      deployUrl: 'https://apps.example.com/shift-app',
      deployedTime: '2026-07-25T08:00:00Z',
    })
    await expect(deployApplication('8')).rejects.toThrow('无效的访问地址')
  })

  it('requires owner and administrator delete mutations to succeed', async () => {
    apiMocks.deleteApp.mockResolvedValue({ data: { code: 0, data: true } })
    apiMocks.deleteAppByAdmin.mockResolvedValue({ data: { code: 0, data: false } })

    await expect(deleteOwnerApplication('8')).resolves.toBe(true)
    await expect(deleteAdminApplication('9')).rejects.toThrow('应用未被删除')
    expect(apiMocks.deleteApp).toHaveBeenCalledWith({ id: '8' })
    expect(apiMocks.deleteAppByAdmin).toHaveBeenCalledWith({ id: '9' })
  })
})
