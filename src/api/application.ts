// @ts-ignore
/* eslint-disable */
import request from '@/request'

/** 此处后端没有提供注释 POST /app/add */
export async function addApp(body: API.AppAddDTO, options?: { [key: string]: any }) {
  return request<API.BaseResponseLong>('/app/add', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    data: body,
    ...(options || {}),
  })
}

/** 此处后端没有提供注释 POST /app/admin/delete */
export async function deleteAppByAdmin(body: API.DeleteRequest, options?: { [key: string]: any }) {
  return request<API.BaseResponseBoolean>('/app/admin/delete', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    data: body,
    ...(options || {}),
  })
}

/** 此处后端没有提供注释 GET /app/admin/get/vo */
export async function getAppVoByIdByAdmin(
  // 叠加生成的Param类型 (非body参数swagger默认没有生成对象)
  params: API.getAppVOByIdByAdminParams,
  options?: { [key: string]: any }
) {
  return request<API.BaseResponseAppDetailVO>('/app/admin/get/vo', {
    method: 'GET',
    params: {
      ...params,
    },
    ...(options || {}),
  })
}

/** 此处后端没有提供注释 POST /app/admin/list/page/vo */
export async function listAppVoByPageByAdmin(
  body: API.AppQueryDTO,
  options?: { [key: string]: any }
) {
  return request<API.BaseResponsePageAppVO>('/app/admin/list/page/vo', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    data: body,
    ...(options || {}),
  })
}

/** 此处后端没有提供注释 POST /app/admin/update */
export async function updateAppByAdmin(
  body: API.AppAdminUpdateDTO,
  options?: { [key: string]: any }
) {
  return request<API.BaseResponseBoolean>('/app/admin/update', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    data: body,
    ...(options || {}),
  })
}

/** Generate or refine application code as an SSE stream The first generation uses the stored initPrompt and ignores message. Later generations require a non-blank message. Each content event contains JSON data shaped as {"d":"<chunk>"}. The named done event is emitted with a time-limited bootstrap bearer previewUrl and expiresAt only after generation, parsing, file publication, required database updates, and immutable preview-snapshot creation succeed. Opening previewUrl exchanges the bearer grant for an HttpOnly, SameSite=Strict, path-scoped cookie and redirects to a token-free preview-content URL. For iframe preview, configure the isolated preview origin to remain same-site with the editor (for example localhost on a separate port); a cross-site host suppresses the strict cookie. If preview capability is unavailable, the request fails before AI generation. A generation error or cancellation terminates the stream without a done event. Comment-only keep-alives may appear while work is active. An asynchronous failure emits exactly one named error event and then closes normally; streamed content remains provisional until done. POST /app/chat/gen/code */
export async function chatToGenCode(body: API.AppChatRequestDTO, options?: { [key: string]: any }) {
  return request<string>('/app/chat/gen/code', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    data: body,
    ...(options || {}),
  })
}

/** 此处后端没有提供注释 POST /app/delete */
export async function deleteApp(body: API.DeleteRequest, options?: { [key: string]: any }) {
  return request<API.BaseResponseBoolean>('/app/delete', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    data: body,
    ...(options || {}),
  })
}

/** 此处后端没有提供注释 POST /app/deploy */
export async function deployApp(
  // 叠加生成的Param类型 (非body参数swagger默认没有生成对象)
  params: API.deployAppParams,
  options?: { [key: string]: any }
) {
  return request<API.BaseResponseAppDeployVO>('/app/deploy', {
    method: 'POST',
    params: {
      ...params,
    },
    ...(options || {}),
  })
}

/** Get the current user's application detail Returns an active application only when the authenticated caller owns it. GET /app/get/vo */
export async function getAppVoById(
  // 叠加生成的Param类型 (非body参数swagger默认没有生成对象)
  params: API.getAppVOByIdParams,
  options?: { [key: string]: any }
) {
  return request<API.BaseResponseAppDetailVO>('/app/get/vo', {
    method: 'GET',
    params: {
      ...params,
    },
    ...(options || {}),
  })
}

/** Get public featured application detail Anonymous endpoint. Non-featured and deleted applications are reported as missing. The response excludes initPrompt, owner id, and deployKey. GET /app/good/get/vo */
export async function getGoodAppVoById(
  // 叠加生成的Param类型 (非body参数swagger默认没有生成对象)
  params: API.getGoodAppVOByIdParams,
  options?: { [key: string]: any }
) {
  return request<API.BaseResponsePublicAppDetailVO>('/app/good/get/vo', {
    method: 'GET',
    params: {
      ...params,
    },
    ...(options || {}),
  })
}

/** 此处后端没有提供注释 POST /app/good/list/page/vo */
export async function listGoodAppVoByPage(
  body: API.AppNameQueryDTO,
  options?: { [key: string]: any }
) {
  return request<API.BaseResponsePageAppVO>('/app/good/list/page/vo', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    data: body,
    ...(options || {}),
  })
}

/** 此处后端没有提供注释 POST /app/my/list/page/vo */
export async function listMyAppVoByPage(
  body: API.AppNameQueryDTO,
  options?: { [key: string]: any }
) {
  return request<API.BaseResponsePageAppVO>('/app/my/list/page/vo', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    data: body,
    ...(options || {}),
  })
}

/** Create or refresh the current user's generated application preview Returns a time-limited bootstrap bearer URL on the isolated preview origin. Opening it exchanges the grant for an HttpOnly, SameSite=Strict, path-scoped cookie and redirects to a token-free URL serving an immutable snapshot. For iframe preview, this isolated origin must remain same-site with the editor while using a separate port or subdomain. The application must belong to the authenticated caller and have a complete generated draft. This operation does not deploy the application. POST /app/preview */
export async function createAppPreview(
  body: API.AppPreviewRequestDTO,
  options?: { [key: string]: any }
) {
  return request<API.BaseResponseAppPreviewVO>('/app/preview', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    data: body,
    ...(options || {}),
  })
}

/** 此处后端没有提供注释 POST /app/update */
export async function updateApp(body: API.AppUpdateDTO, options?: { [key: string]: any }) {
  return request<API.BaseResponseBoolean>('/app/update', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    data: body,
    ...(options || {}),
  })
}
