declare namespace API {
  type AppAddDTO = {
    initPrompt?: string
  }

  type AppAdminUpdateDTO = {
    id?: number
    appName?: string
    cover?: string
    priority?: number
  }

  type AppChatRequestDTO = {
    /** Positive application id owned by the current user */
    appId: number
    /** Ignored for the first generation, which uses the stored initPrompt; required and non-blank for every later generation */
    message?: string
  }

  type AppDeployVO = {
    deployKey?: string
    deployUrl?: string
    deployedTime?: string
  }

  type AppDetailVO = {
    id?: number
    appName?: string
    cover?: string
    initPrompt?: string
    codeGenType?: string
    generationStatus?: string
    generationFailureCode?: string
    generationFailureMessage?: string
    generationStartedTime?: string
    generationFinishedTime?: string
    deployKey?: string
    deployUrl?: string
    deployedTime?: string
    priority?: number
    userId?: number
    createTime?: string
    updateTime?: string
  }

  type AppNameQueryDTO = {
    pageNum?: number
    pageSize?: number
    sortField?: string
    sortOrder?: string
    appName?: string
  }

  type AppPreviewRequestDTO = {
    /** Positive application id owned by the current user */
    appId: number
  }

  type AppPreviewVO = {
    previewUrl?: string
    expiresAt?: number
  }

  type AppQueryDTO = {
    pageNum?: number
    pageSize?: number
    sortField?: string
    sortOrder?: string
    id?: number
    appName?: string
    cover?: string
    initPrompt?: string
    codeGenType?: string
    generationStatus?: string
    deployKey?: string
    priority?: number
    userId?: number
  }

  type AppUpdateDTO = {
    id?: number
    appName?: string
  }

  type AppVO = {
    id?: number
    appName?: string
    cover?: string
    codeGenType?: string
    generationStatus?: string
    deployKey?: string
    deployUrl?: string
    deployedTime?: string
    priority?: number
    userId?: number
    createTime?: string
    updateTime?: string
  }

  type BaseResponse = {
    code?: number
    data?: Record<string, any>
    message?: string
  }

  type BaseResponseAppDeployVO = {
    code?: number
    data?: AppDeployVO
    message?: string
  }

  type BaseResponseAppDetailVO = {
    code?: number
    data?: AppDetailVO
    message?: string
  }

  type BaseResponseAppPreviewVO = {
    code?: number
    data?: AppPreviewVO
    message?: string
  }

  type BaseResponseBoolean = {
    code?: number
    data?: boolean
    message?: string
  }

  type BaseResponseLong = {
    code?: number
    data?: number
    message?: string
  }

  type BaseResponsePageAppVO = {
    code?: number
    data?: PageAppVO
    message?: string
  }

  type BaseResponsePageUserVO = {
    code?: number
    data?: PageUserVO
    message?: string
  }

  type BaseResponsePublicAppDetailVO = {
    code?: number
    data?: PublicAppDetailVO
    message?: string
  }

  type BaseResponseString = {
    code?: number
    data?: string
    message?: string
  }

  type BaseResponseUserAddResultVO = {
    code?: number
    data?: UserAddResultVO
    message?: string
  }

  type BaseResponseUserLoginVO = {
    code?: number
    data?: UserLoginVO
    message?: string
  }

  type BaseResponseUserPasswordResetResultVO = {
    code?: number
    data?: UserPasswordResetResultVO
    message?: string
  }

  type BaseResponseUserVO = {
    code?: number
    data?: UserVO
    message?: string
  }

  type ChatHistoryAdminQueryDTO = {
    /** Positive page number */
    pageNum?: number
    /** Page size from 1 through 100 */
    pageSize?: number
    /** Optional positive application id filter */
    appId?: number
    /** Optional positive initiating-user id filter */
    userId?: number
    /** Optional validated message type filter */
    messageType?: 'user' | 'ai'
  }

  type ChatHistoryCursorPageVO = {
    /** At most the requested number of records, oldest first */
    records?: ChatHistoryVO[]
    /** Whether active records exist before this page */
    hasMore?: boolean
    /** Oldest returned id when hasMore is true; otherwise null */
    nextCursor?: number
  }

  type ChatHistoryCursorQueryDTO = {
    /** Positive application id */
    appId: number
    /** Exclusive cursor; only records with a smaller id are returned */
    beforeId?: number
    /** Number of records to return, from 1 through 20 */
    pageSize?: number
  }

  type ChatHistoryVO = {
    /** History record id */
    id?: number
    /** Exact stored message content */
    message?: string
    /** Message sender type */
    messageType?: 'user' | 'ai'
    /** Owning application id */
    appId?: number
    /** User who initiated the generation request */
    userId?: number
    /** Record creation time */
    createTime?: string
  }

  type DeleteRequest = {
    id?: number
  }

  type deployAppParams = {
    appId: number
  }

  type getAppVOByIdByAdminParams = {
    id: number
  }

  type getAppVOByIdParams = {
    id: number
  }

  type getGoodAppVOByIdParams = {
    id: number
  }

  type getUserByIdParams = {
    id: number
  }

  type getUserVOByIdParams = {
    id: number
  }

  type OrderItem = {
    column?: string
    asc?: boolean
  }

  type Page = {
    records?: Record<string, any>[]
    total?: number
    size?: number
    current?: number
    orders?: OrderItem[]
    optimizeCountSql?: PageObject
    searchCount?: PageObject
    optimizeJoinOfCountSql?: boolean
    maxLimit?: number
    countId?: string
    pages?: number
  }

  type PageAppVO = {
    records?: AppVO[]
    total?: number
    size?: number
    current?: number
    orders?: OrderItem[]
    optimizeCountSql?: PageAppVO
    searchCount?: PageAppVO
    optimizeJoinOfCountSql?: boolean
    maxLimit?: number
    countId?: string
    pages?: number
  }

  type PageObject = {
    records?: Record<string, any>[]
    total?: number
    size?: number
    current?: number
    orders?: OrderItem[]
    optimizeCountSql?: PageObject
    searchCount?: PageObject
    optimizeJoinOfCountSql?: boolean
    maxLimit?: number
    countId?: string
    pages?: number
  }

  type PageUserVO = {
    records?: UserVO[]
    total?: number
    size?: number
    current?: number
    orders?: OrderItem[]
    optimizeCountSql?: PageUserVO
    searchCount?: PageUserVO
    optimizeJoinOfCountSql?: boolean
    maxLimit?: number
    countId?: string
    pages?: number
  }

  type PublicAppDetailVO = {
    id?: number
    appName?: string
    cover?: string
    codeGenType?: string
    /** Latest generation status; failure details are never public */
    generationStatus?: string
    /** Public deployment URL; null until a deployment completes */
    deployUrl?: string
    deployedTime?: string
    createTime?: string
    updateTime?: string
  }

  type redirectToPreview1Params = {
    codeOutputDirectory: string
  }

  type redirectToPreviewParams = {
    codeOutputDirectory: string
  }

  type UserAddDTO = {
    userName?: string
    userAccount?: string
    userAvatar?: string
    userProfile?: string
    userRole?: string
  }

  type UserAddResultVO = {
    userId?: number
    initialPassword?: string
  }

  type UserLoginDTO = {
    userAccount?: string
    userPassword?: string
  }

  type UserLoginVO = {
    id?: number
    userAccount?: string
    userName?: string
    userAvatar?: string
    userProfile?: string
    userRole?: string
    needChangePassword?: boolean
    createTime?: string
    updateTime?: string
  }

  type UserPasswordChangeDTO = {
    oldPassword?: string
    newPassword?: string
    checkPassword?: string
  }

  type UserPasswordResetDTO = {
    userId?: number
  }

  type UserPasswordResetResultVO = {
    userId?: number
    temporaryPassword?: string
  }

  type UserQueryDTO = {
    pageNum?: number
    pageSize?: number
    sortField?: string
    sortOrder?: string
    id?: number
    userName?: string
    userAccount?: string
    userProfile?: string
    userRole?: string
  }

  type UserRegisterDTO = {
    userAccount?: string
    userPassword?: string
    checkPassword?: string
  }

  type UserUpdateDTO = {
    id?: number
    userName?: string
    userAvatar?: string
    userProfile?: string
    userRole?: string
  }

  type UserVO = {
    id?: number
    userAccount?: string
    userName?: string
    userAvatar?: string
    userProfile?: string
    userRole?: string
    createTime?: string
  }
}
