import { ApiError } from '@/utils/api'

export type AppId = string

export type ApplicationCreator = Partial<
  Pick<API.UserVO, 'userAccount' | 'userName' | 'userAvatar'>
>

export type ApplicationRecord = Omit<API.AppVO, 'id' | 'userId'> & {
  id: AppId
  userId?: AppId
} & ApplicationCreator

export type ApplicationDetail = Omit<API.AppDetailVO, 'id' | 'userId'> & {
  id: AppId
  userId?: AppId
}

export type PublicApplicationDetail = Omit<API.PublicAppDetailVO, 'id'> & {
  id: AppId
}

export interface ApplicationPage {
  records: ApplicationRecord[]
  total: number
  current: number
  pageSize: number
}

export interface ApplicationPreview {
  previewUrl: string
  expiresAt: number
}

export interface ApplicationDeployment {
  deployKey?: string
  deployUrl: string
  deployedTime?: string
}

export type ApplicationGenerationStatus = 'waiting' | 'ready'
export type ApplicationDeploymentStatus = 'waiting' | 'deployed'

export const APPLICATION_CODE_GEN_TYPES = ['html', 'multi_file', 'vue_project'] as const
export type ApplicationCodeGenType = (typeof APPLICATION_CODE_GEN_TYPES)[number]

export const DEFAULT_APPLICATION_CODE_GEN_TYPE: ApplicationCodeGenType = 'vue_project'
export const APPLICATION_CODE_GEN_TYPE_LABELS: Record<ApplicationCodeGenType, string> = {
  html: '单页 HTML',
  multi_file: '原生多文件',
  vue_project: 'Vue 3 工程',
}
export const APPLICATION_CODE_GEN_TYPE_OPTIONS = APPLICATION_CODE_GEN_TYPES.map((value) => ({
  value,
  label: APPLICATION_CODE_GEN_TYPE_LABELS[value],
}))

export const APP_NAME_MAX_LENGTH = 128
export const OWNER_APP_PAGE_SIZE_MAX = 20
export const ADMIN_APP_PAGE_SIZE_MAX = 100
export const FEATURED_APPLICATION_PRIORITY = 99

export function normalizeAppId(value: unknown): AppId | undefined {
  if (typeof value === 'string') {
    const normalized = value.trim()
    return /^[1-9]\d*$/.test(normalized) ? normalized : undefined
  }

  if (typeof value === 'number' && Number.isSafeInteger(value) && value > 0) {
    return String(value)
  }

  return undefined
}

export function requireAppId(value: unknown, message = '服务端返回了无效的应用 ID'): AppId {
  const id = normalizeAppId(value)

  if (!id) {
    throw new ApiError(message)
  }

  return id
}

export function normalizePageTotal(value: unknown): number {
  const parsed = typeof value === 'string' && /^\d+$/.test(value) ? Number(value) : value
  return typeof parsed === 'number' && Number.isSafeInteger(parsed) && parsed >= 0 ? parsed : 0
}

export function normalizePageNumber(value: unknown, fallback = 1): number {
  const parsed = typeof value === 'string' && /^\d+$/.test(value) ? Number(value) : value
  return typeof parsed === 'number' && Number.isSafeInteger(parsed) && parsed > 0
    ? parsed
    : fallback
}

export function getSafeHttpUrl(value?: string | null): string | undefined {
  if (!value?.trim()) {
    return undefined
  }

  try {
    const url = new URL(value.trim())
    return url.protocol === 'http:' || url.protocol === 'https:' ? url.toString() : undefined
  } catch {
    return undefined
  }
}

export const getSafeCoverUrl = getSafeHttpUrl
export const getSafeDeploymentUrl = getSafeHttpUrl
export const getSafePreviewUrl = getSafeHttpUrl

export const APPLICATION_FRAME_SANDBOX = 'allow-scripts'

export function normalizeExpiry(value: unknown): number | undefined {
  const parsed = typeof value === 'string' && /^\d+(?:\.\d+)?$/.test(value) ? Number(value) : value

  if (typeof parsed !== 'number' || !Number.isFinite(parsed) || parsed <= 0) {
    return undefined
  }

  return parsed < 1_000_000_000_000 ? parsed * 1000 : parsed
}

export function normalizeApplicationRecord(value: API.AppVO): ApplicationRecord {
  return {
    ...value,
    id: requireAppId(value.id),
    userId: normalizeAppId(value.userId),
    codeGenType: value.codeGenType?.trim() || undefined,
    cover: getSafeCoverUrl(value.cover),
    deployUrl: getSafeDeploymentUrl(value.deployUrl),
  }
}

export function normalizeApplicationDetail(value: API.AppDetailVO): ApplicationDetail {
  return {
    ...value,
    id: requireAppId(value.id),
    userId: normalizeAppId(value.userId),
    codeGenType: value.codeGenType?.trim() || undefined,
    cover: getSafeCoverUrl(value.cover),
    deployUrl: getSafeDeploymentUrl(value.deployUrl),
  }
}

export function normalizePublicApplicationDetail(
  value: API.PublicAppDetailVO,
): PublicApplicationDetail {
  return {
    ...value,
    id: requireAppId(value.id),
    codeGenType: value.codeGenType?.trim() || undefined,
    cover: getSafeCoverUrl(value.cover),
    deployUrl: getSafeDeploymentUrl(value.deployUrl),
  }
}

export function getApplicationName(app?: { appName?: string } | null): string {
  return app?.appName?.trim() || '未命名应用'
}

export function getApplicationInitial(app?: { appName?: string } | null): string {
  return getApplicationName(app).slice(0, 1).toUpperCase()
}

export function normalizeApplicationCodeGenType(
  value?: string | null,
): ApplicationCodeGenType | undefined {
  const normalized = value?.trim() as ApplicationCodeGenType | undefined
  return normalized && APPLICATION_CODE_GEN_TYPES.includes(normalized) ? normalized : undefined
}

export function getApplicationCodeGenTypeLabel(
  value?: string | null,
  emptyLabel = '未生成',
): string {
  const normalized = value?.trim()

  if (!normalized) {
    return emptyLabel
  }

  const codeGenType = normalizeApplicationCodeGenType(normalized)
  return codeGenType ? APPLICATION_CODE_GEN_TYPE_LABELS[codeGenType] : normalized
}

export function getGenerationStatus(
  app?: { codeGenType?: string } | null,
): ApplicationGenerationStatus {
  return app?.codeGenType?.trim() ? 'ready' : 'waiting'
}

export function getGenerationStatusLabel(app?: { codeGenType?: string } | null): string {
  return getGenerationStatus(app) === 'ready' ? '已生成' : '待生成'
}

export function getDeploymentStatus(
  app?: { deployUrl?: string; deployKey?: string } | null,
): ApplicationDeploymentStatus {
  return getSafeDeploymentUrl(app?.deployUrl) || app?.deployKey?.trim() ? 'deployed' : 'waiting'
}

export function getDeploymentStatusLabel(
  app?: { deployUrl?: string; deployKey?: string } | null,
): string {
  return getDeploymentStatus(app) === 'deployed' ? '已部署' : '未部署'
}

export function formatApplicationDate(value?: string): string {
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
    hour12: false,
  }).format(date)
}
