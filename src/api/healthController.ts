// @ts-ignore
/* eslint-disable */
import request from '@/request'

/** 此处后端没有提供注释 GET /health/check */
export async function liveness1(options?: { [key: string]: any }) {
  return request<API.BaseResponseString>('/health/check', {
    method: 'GET',
    ...(options || {}),
  })
}

/** 此处后端没有提供注释 GET /health/live */
export async function liveness(options?: { [key: string]: any }) {
  return request<API.BaseResponseString>('/health/live', {
    method: 'GET',
    ...(options || {}),
  })
}

/** 此处后端没有提供注释 GET /health/ready */
export async function readiness(options?: { [key: string]: any }) {
  return request<API.BaseResponse>('/health/ready', {
    method: 'GET',
    ...(options || {}),
  })
}
