import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { ApiError } from '@/utils/api'
import type { LoginUser } from '@/utils/user'

const serviceMocks = vi.hoisted(() => ({
  fetchLoginUser: vi.fn(),
  logoutUser: vi.fn(),
}))

vi.mock('@/services/user', () => serviceMocks)

import { useLoginUserStore } from '@/stores/loginUser'

function createDeferred<T>() {
  let resolve!: (value: T) => void
  let reject!: (reason?: unknown) => void
  const promise = new Promise<T>((promiseResolve, promiseReject) => {
    resolve = promiseResolve
    reject = promiseReject
  })

  return { promise, reject, resolve }
}

const loggedInUser: LoginUser = {
  id: '301',
  userAccount: 'new-session-user',
  userRole: 'user',
  needChangePassword: false,
}

describe('login user store session concurrency', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.clearAllMocks()
  })

  it('keeps an explicit login when an older session request later returns unauthorized', async () => {
    const deferredSession = createDeferred<LoginUser>()
    serviceMocks.fetchLoginUser.mockReturnValue(deferredSession.promise)
    const store = useLoginUserStore()
    const staleRequest = store.ensureSession(true)

    store.setLoginUser(loggedInUser)
    deferredSession.reject(new ApiError('未登录', 40100))

    await expect(staleRequest).resolves.toEqual(loggedInUser)
    expect(store.currentUser).toEqual(loggedInUser)
    expect(store.status).toBe('authenticated')
  })

  it('keeps an explicit logout when an older session request later succeeds', async () => {
    const deferredSession = createDeferred<LoginUser>()
    serviceMocks.fetchLoginUser.mockReturnValue(deferredSession.promise)
    const store = useLoginUserStore()
    const staleRequest = store.ensureSession(true)

    store.clearLoginUser()
    deferredSession.resolve({ ...loggedInUser, userRole: 'admin' })

    await expect(staleRequest).resolves.toBeNull()
    expect(store.currentUser).toBeNull()
    expect(store.status).toBe('guest')
  })

  it('does not let an older request clear the active request reference', async () => {
    const firstSession = createDeferred<LoginUser>()
    const secondSession = createDeferred<LoginUser>()
    serviceMocks.fetchLoginUser
      .mockReturnValueOnce(firstSession.promise)
      .mockReturnValueOnce(secondSession.promise)
    const store = useLoginUserStore()
    const staleRequest = store.ensureSession(true)

    store.setLoginUser(loggedInUser)
    const activeRequest = store.ensureSession(true)
    firstSession.resolve({ ...loggedInUser, id: 'old-user' })
    await staleRequest

    void store.ensureSession(true)
    expect(serviceMocks.fetchLoginUser).toHaveBeenCalledTimes(2)

    const refreshedUser = { ...loggedInUser, userAccount: 'refreshed-user' }
    secondSession.resolve(refreshedUser)
    await expect(activeRequest).resolves.toEqual(refreshedUser)
    expect(store.currentUser).toEqual(refreshedUser)
  })
})
