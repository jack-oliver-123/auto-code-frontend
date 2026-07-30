import axios from 'axios'
import type { AxiosResponse } from 'axios'

interface ApiPayload<T> {
  code?: number
  data?: T
  message?: string
}

export class ApiError extends Error {
  readonly code?: number

  constructor(message: string, code?: number) {
    super(message)
    this.name = 'ApiError'
    this.code = code
  }
}

export function asGeneratedLongId(id: string): number {
  // OpenAPI types Long as number, but the JSON transport keeps the validated decimal string intact.
  return id as unknown as number
}

export function unwrapApiData<T>(response: AxiosResponse<ApiPayload<T>>, fallback: string): T {
  const payload = response.data

  if (payload.code !== 0) {
    throw new ApiError(payload.message || fallback, payload.code)
  }

  if (payload.data === undefined || payload.data === null) {
    throw new ApiError(fallback, payload.code)
  }

  return payload.data
}

export function getErrorMessage(error: unknown, fallback: string): string {
  if (error instanceof ApiError) {
    return error.message
  }

  if (axios.isAxiosError(error)) {
    const responseData = error.response?.data as { message?: string } | undefined

    if (responseData?.message) {
      return responseData.message
    }

    if (error.code === 'ECONNABORTED') {
      return '请求超时，请稍后重试'
    }

    if (!error.response) {
      return '无法连接服务，请确认后端已启动'
    }
  }

  if (error instanceof Error && error.message) {
    return error.message
  }

  return fallback
}

export function getApiErrorCode(error: unknown): number | undefined {
  if (error instanceof ApiError) {
    return error.code
  }

  if (axios.isAxiosError(error)) {
    return (error.response?.data as { code?: number } | undefined)?.code
  }

  return undefined
}

export function isForbiddenError(error: unknown): boolean {
  return (
    getApiErrorCode(error) === 40101 ||
    (axios.isAxiosError(error) && error.response?.status === 403)
  )
}

export function isNotFoundError(error: unknown): boolean {
  const code = getApiErrorCode(error)
  return code === 40400 || (axios.isAxiosError(error) && error.response?.status === 404)
}
