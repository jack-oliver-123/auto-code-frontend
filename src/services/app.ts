import {
  addApp,
  createAppPreview,
  deleteApp,
  deleteAppByAdmin,
  deployApp,
  getAppVoById,
  getAppVoByIdByAdmin,
  getGoodAppVoById,
  listAppVoByPageByAdmin,
  listGoodAppVoByPage,
  listMyAppVoByPage,
  updateApp,
  updateAppByAdmin,
} from '@/api/application'
import { ApiError, asGeneratedLongId, unwrapApiData } from '@/utils/api'
import {
  APP_NAME_MAX_LENGTH,
  ADMIN_APP_PAGE_SIZE_MAX,
  OWNER_APP_PAGE_SIZE_MAX,
  getSafeCoverUrl,
  getSafeDeploymentUrl,
  getSafePreviewUrl,
  normalizeApplicationDetail,
  normalizeApplicationRecord,
  normalizeExpiry,
  normalizePageNumber,
  normalizePageTotal,
  normalizePublicApplicationDetail,
  requireAppId,
} from '@/utils/app'
import type {
  AppId,
  ApplicationDeployment,
  ApplicationDetail,
  ApplicationPage,
  ApplicationPreview,
  PublicApplicationDetail,
} from '@/utils/app'

export interface OwnerApplicationQuery {
  pageNum?: number
  pageSize?: number
  appName?: string
  sortField?: string
  sortOrder?: string
}

export interface AdminApplicationQuery extends OwnerApplicationQuery {
  id?: AppId
  cover?: string
  initPrompt?: string
  codeGenType?: string
  deployKey?: string
  priority?: number
  userId?: AppId
}

export interface OwnerApplicationUpdate {
  id: AppId
  appName: string
}

export interface AdminApplicationUpdate {
  id: AppId
  appName?: string
  cover?: string
  priority?: number
}

function normalizeText(value?: string): string | undefined {
  const normalized = value?.trim()
  return normalized || undefined
}

function normalizePageSize(value: number | undefined, maximum?: number): number {
  const parsed = normalizePageNumber(value, 10)
  return maximum ? Math.min(parsed, maximum) : parsed
}

function ensureMutationSucceeded(updated: boolean, message: string): true {
  if (!updated) {
    throw new ApiError(message)
  }

  return true
}

function normalizePage(
  page: API.PageAppVO,
  requestedPage: number,
  requestedSize: number,
): ApplicationPage {
  return {
    records: (page.records ?? []).map(normalizeApplicationRecord),
    total: normalizePageTotal(page.total),
    current: normalizePageNumber(page.current, requestedPage),
    pageSize: normalizePageNumber(page.size, requestedSize),
  }
}

function buildOwnerQuery(input: OwnerApplicationQuery): API.AppNameQueryDTO {
  return {
    pageNum: normalizePageNumber(input.pageNum, 1),
    pageSize: normalizePageSize(input.pageSize, OWNER_APP_PAGE_SIZE_MAX),
    appName: normalizeText(input.appName),
    sortField: normalizeText(input.sortField),
    sortOrder: normalizeText(input.sortOrder),
  }
}

export function buildOwnerUpdatePayload(input: OwnerApplicationUpdate): API.AppUpdateDTO {
  const appName = input.appName.trim()

  if (!appName || appName.length > APP_NAME_MAX_LENGTH) {
    throw new ApiError(`应用名称须为 1-${APP_NAME_MAX_LENGTH} 个字符`)
  }

  return {
    id: asGeneratedLongId(requireAppId(input.id, '缺少有效的应用 ID')),
    appName,
  }
}

export function buildAdminUpdatePayload(input: AdminApplicationUpdate): API.AppAdminUpdateDTO {
  const payload: API.AppAdminUpdateDTO = {
    id: asGeneratedLongId(requireAppId(input.id, '缺少有效的应用 ID')),
  }

  if (input.appName !== undefined) {
    const appName = input.appName.trim()

    if (!appName || appName.length > APP_NAME_MAX_LENGTH) {
      throw new ApiError(`应用名称须为 1-${APP_NAME_MAX_LENGTH} 个字符`)
    }

    payload.appName = appName
  }

  if (input.cover !== undefined) {
    const cover = input.cover.trim()
    const safeCover = getSafeCoverUrl(cover)

    if (cover && !safeCover) {
      throw new ApiError('封面地址必须使用 HTTP 或 HTTPS')
    }

    payload.cover = safeCover || ''
  }

  if (input.priority !== undefined) {
    if (!Number.isSafeInteger(input.priority) || input.priority < 0) {
      throw new ApiError('优先级必须是大于或等于 0 的整数')
    }

    payload.priority = input.priority
  }

  return payload
}

export async function createApplication(initPrompt: string): Promise<AppId> {
  const prompt = initPrompt.trim()

  if (!prompt) {
    throw new ApiError('请先描述你想创建的应用')
  }

  const id = unwrapApiData(await addApp({ initPrompt: prompt }), '创建应用失败')
  return requireAppId(id, '应用已创建，但服务端返回了无效的应用 ID')
}

export async function fetchOwnerApplication(id: AppId): Promise<ApplicationDetail> {
  const app = unwrapApiData(
    await getAppVoById({ id: asGeneratedLongId(requireAppId(id)) }),
    '获取应用详情失败',
  )
  return normalizeApplicationDetail(app)
}

export async function fetchFeaturedApplication(id: AppId): Promise<PublicApplicationDetail> {
  const app = unwrapApiData(
    await getGoodAppVoById({ id: asGeneratedLongId(requireAppId(id)) }),
    '获取精选应用失败',
  )
  return normalizePublicApplicationDetail(app)
}

export async function queryMyApplications(input: OwnerApplicationQuery): Promise<ApplicationPage> {
  const query = buildOwnerQuery(input)
  const page = unwrapApiData(await listMyAppVoByPage(query), '获取我的应用失败')
  return normalizePage(page, query.pageNum ?? 1, query.pageSize ?? 10)
}

export async function queryFeaturedApplications(
  input: OwnerApplicationQuery,
): Promise<ApplicationPage> {
  const query = buildOwnerQuery(input)
  const page = unwrapApiData(await listGoodAppVoByPage(query), '获取精选应用失败')
  return normalizePage(page, query.pageNum ?? 1, query.pageSize ?? 10)
}

export async function refreshApplicationPreview(id: AppId): Promise<ApplicationPreview> {
  const value = unwrapApiData(
    await createAppPreview({ appId: asGeneratedLongId(requireAppId(id)) }),
    '刷新预览失败',
  )
  const previewUrl = getSafePreviewUrl(value.previewUrl)
  const expiresAt = normalizeExpiry(value.expiresAt)

  if (!previewUrl || !expiresAt) {
    throw new ApiError('服务端返回了无效的预览地址')
  }

  return { previewUrl, expiresAt }
}

export async function deployApplication(id: AppId): Promise<ApplicationDeployment> {
  const value = unwrapApiData(
    await deployApp({ appId: asGeneratedLongId(requireAppId(id)) }),
    '部署应用失败',
  )
  const deployUrl = getSafeDeploymentUrl(value.deployUrl)

  if (!deployUrl) {
    throw new ApiError('应用已部署，但服务端返回了无效的访问地址')
  }

  return {
    deployKey: normalizeText(value.deployKey),
    deployUrl,
    deployedTime: normalizeText(value.deployedTime),
  }
}

export async function updateOwnerApplication(input: OwnerApplicationUpdate): Promise<true> {
  return ensureMutationSucceeded(
    unwrapApiData(await updateApp(buildOwnerUpdatePayload(input)), '更新应用失败'),
    '应用信息未更新',
  )
}

export async function deleteOwnerApplication(id: AppId): Promise<true> {
  const payload = { id: asGeneratedLongId(requireAppId(id)) }
  return ensureMutationSucceeded(
    unwrapApiData(await deleteApp(payload), '删除应用失败'),
    '应用未被删除',
  )
}

export async function queryAdminApplications(
  input: AdminApplicationQuery,
): Promise<ApplicationPage> {
  const pageNum = normalizePageNumber(input.pageNum, 1)
  const pageSize = normalizePageSize(input.pageSize, ADMIN_APP_PAGE_SIZE_MAX)
  const query: API.AppQueryDTO = {
    pageNum,
    pageSize,
    sortField: normalizeText(input.sortField),
    sortOrder: normalizeText(input.sortOrder),
    id: input.id ? asGeneratedLongId(requireAppId(input.id)) : undefined,
    appName: normalizeText(input.appName),
    cover: normalizeText(input.cover),
    initPrompt: normalizeText(input.initPrompt),
    codeGenType: normalizeText(input.codeGenType),
    deployKey: normalizeText(input.deployKey),
    priority: input.priority,
    userId: input.userId ? asGeneratedLongId(requireAppId(input.userId)) : undefined,
  }
  const page = unwrapApiData(await listAppVoByPageByAdmin(query), '获取应用列表失败')
  return normalizePage(page, pageNum, pageSize)
}

export async function fetchAdminApplication(id: AppId): Promise<ApplicationDetail> {
  const app = unwrapApiData(
    await getAppVoByIdByAdmin({ id: asGeneratedLongId(requireAppId(id)) }),
    '获取应用详情失败',
  )
  return normalizeApplicationDetail(app)
}

export async function updateAdminApplication(input: AdminApplicationUpdate): Promise<true> {
  return ensureMutationSucceeded(
    unwrapApiData(await updateAppByAdmin(buildAdminUpdatePayload(input)), '更新应用失败'),
    '应用信息未更新',
  )
}

export async function deleteAdminApplication(id: AppId): Promise<true> {
  const payload = { id: asGeneratedLongId(requireAppId(id)) }
  return ensureMutationSucceeded(
    unwrapApiData(await deleteAppByAdmin(payload), '删除应用失败'),
    '应用未被删除',
  )
}
