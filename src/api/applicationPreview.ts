// @ts-ignore
/* eslint-disable */
import request from '@/request'

/** Redirect a legacy generated-code preview URL Owner-authenticated compatibility endpoint. It never serves generated files from the API origin; it creates a fresh bootstrap bearer grant and returns a 307 redirect to the isolated preview origin, where the grant is exchanged for an HttpOnly, path-scoped cookie before loading a token-free snapshot URL. The preview origin must remain same-site with an iframe editor while still using a distinct origin. GET /static/${param0} */
export async function redirectToPreview1(
  // 叠加生成的Param类型 (非body参数swagger默认没有生成对象)
  params: API.redirectToPreview1Params,
  options?: { [key: string]: any }
) {
  const { codeOutputDirectory: param0, ...queryParams } = params
  return request<any>(`/static/${param0}`, {
    method: 'GET',
    params: { ...queryParams },
    ...(options || {}),
  })
}

/** Redirect a legacy generated-code preview URL Owner-authenticated compatibility endpoint. It never serves generated files from the API origin; it creates a fresh bootstrap bearer grant and returns a 307 redirect to the isolated preview origin, where the grant is exchanged for an HttpOnly, path-scoped cookie before loading a token-free snapshot URL. The preview origin must remain same-site with an iframe editor while still using a distinct origin. GET /static/${param0}/ */
export async function redirectToPreview(
  // 叠加生成的Param类型 (非body参数swagger默认没有生成对象)
  params: API.redirectToPreviewParams,
  options?: { [key: string]: any }
) {
  const { codeOutputDirectory: param0, ...queryParams } = params
  return request<any>(`/static/${param0}/`, {
    method: 'GET',
    params: { ...queryParams },
    ...(options || {}),
  })
}
