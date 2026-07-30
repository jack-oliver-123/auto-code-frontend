export interface GlobalMenuItem {
  key: string
  label: string
  path: string
  requiresAdmin?: boolean
}

export const globalMenuItems: GlobalMenuItem[] = [
  {
    key: 'home',
    label: '首页',
    path: '/',
  },
  {
    key: 'users',
    label: '用户管理',
    path: '/admin/userManage',
    requiresAdmin: true,
  },
  {
    key: 'apps',
    label: '应用管理',
    path: '/admin/appManage',
    requiresAdmin: true,
  },
  {
    key: 'chats',
    label: '对话管理',
    path: '/admin/chatManage',
    requiresAdmin: true,
  },
]

export function getAvailableMenuItems(isAdmin: boolean): GlobalMenuItem[] {
  return globalMenuItems.filter((item) => !item.requiresAdmin || isAdmin)
}
