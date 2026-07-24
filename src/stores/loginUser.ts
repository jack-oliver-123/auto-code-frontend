import { computed, ref } from 'vue'
import axios from 'axios'
import { defineStore } from 'pinia'

import { fetchLoginUser, logoutUser } from '@/services/user'
import { ApiError } from '@/utils/api'
import type { LoginUser } from '@/utils/user'

type SessionStatus = 'idle' | 'loading' | 'authenticated' | 'guest' | 'error'

export const useLoginUserStore = defineStore('login-user', () => {
  const currentUser = ref<LoginUser | null>(null)
  const status = ref<SessionStatus>('idle')
  const logoutLoading = ref(false)
  let sessionRequest: Promise<LoginUser | null> | null = null
  let sessionGeneration = 0

  const isAdmin = computed(() => currentUser.value?.userRole === 'admin')
  const isAuthenticated = computed(() => status.value === 'authenticated' && !!currentUser.value)
  const requiresPasswordChange = computed(
    () => isAuthenticated.value && currentUser.value?.needChangePassword === true,
  )

  function applyLoginUser(user: LoginUser) {
    currentUser.value = user
    status.value = 'authenticated'
  }

  function applyGuestSession() {
    currentUser.value = null
    status.value = 'guest'
  }

  function invalidateSessionRequest() {
    sessionGeneration += 1
    sessionRequest = null
  }

  function setLoginUser(user: LoginUser) {
    invalidateSessionRequest()
    applyLoginUser(user)
  }

  function clearLoginUser() {
    invalidateSessionRequest()
    applyGuestSession()
  }

  async function ensureSession(force = false): Promise<LoginUser | null> {
    if (!force && status.value === 'authenticated') {
      return currentUser.value
    }

    if (!force && status.value === 'guest') {
      return null
    }

    if (sessionRequest) {
      return sessionRequest
    }

    const requestGeneration = sessionGeneration
    status.value = 'loading'
    const request = fetchLoginUser()
      .then((user) => {
        if (requestGeneration !== sessionGeneration) {
          return currentUser.value
        }

        applyLoginUser(user)
        return user
      })
      .catch((error: unknown) => {
        if (requestGeneration !== sessionGeneration) {
          return currentUser.value
        }

        if (
          (error instanceof ApiError && error.code === 40100) ||
          (axios.isAxiosError(error) && error.response?.status === 401)
        ) {
          applyGuestSession()
          return null
        }

        status.value = 'error'
        throw error
      })
      .finally(() => {
        if (sessionRequest === request) {
          sessionRequest = null
        }
      })

    sessionRequest = request
    return request
  }

  async function logout() {
    logoutLoading.value = true

    try {
      await logoutUser()
      clearLoginUser()
    } finally {
      logoutLoading.value = false
    }
  }

  return {
    currentUser,
    status,
    logoutLoading,
    isAdmin,
    isAuthenticated,
    requiresPasswordChange,
    setLoginUser,
    clearLoginUser,
    ensureSession,
    logout,
  }
})
