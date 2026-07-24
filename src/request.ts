import axios from 'axios'
import { message } from 'ant-design-vue'

// 创建 Axios 实例
const myAxios = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || '/api',
  timeout: 60000,
  withCredentials: true,
})

let redirectingToLogin = false
let redirectingToPasswordChange = false

function getCurrentPath() {
  return `${window.location.pathname}${window.location.search}${window.location.hash}`
}

function redirectToLogin(requestUrl?: string) {
  if (
    typeof window === 'undefined' ||
    redirectingToLogin ||
    requestUrl?.includes('/user/get/login') ||
    window.location.pathname === '/user/login'
  ) {
    return
  }

  redirectingToLogin = true
  const currentPath = getCurrentPath()
  message.warning('登录状态已失效，请重新登录')
  window.location.assign(`/user/login?redirect=${encodeURIComponent(currentPath)}`)
}

function redirectToPasswordChange(requestUrl?: string) {
  if (
    typeof window === 'undefined' ||
    redirectingToPasswordChange ||
    requestUrl?.includes('/user/password/change') ||
    window.location.pathname === '/user/change-password'
  ) {
    return
  }

  redirectingToPasswordChange = true
  const currentPath = getCurrentPath()
  message.warning('请先更新初始密码，再继续使用工作区')
  window.location.assign(
    `/user/change-password?redirect=${encodeURIComponent(currentPath)}`,
  )
}

// 全局请求拦截器
myAxios.interceptors.request.use(
  function (config) {
    // Do something before request is sent
    return config
  },
  function (error) {
    // Do something with request error
    return Promise.reject(error)
  },
)

// 全局响应拦截器
myAxios.interceptors.response.use(
  function (response) {
    const data = response.data as { code?: number }

    if (data.code === 40100) {
      redirectToLogin(response.config.url)
    } else if (data.code === 40301) {
      redirectToPasswordChange(response.config.url)
    }

    return response
  },
  function (error) {
    if (axios.isAxiosError(error)) {
      const code = (error.response?.data as { code?: number } | undefined)?.code

      if (error.response?.status === 401 || code === 40100) {
        redirectToLogin(error.config?.url)
      } else if (code === 40301) {
        redirectToPasswordChange(error.config?.url)
      }
    }

    return Promise.reject(error)
  },
)

export default myAxios
