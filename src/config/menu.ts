export interface GlobalMenuItem {
  key: string
  label: string
  path: string
  requiresAdmin?: boolean
}

export const globalMenuItems: GlobalMenuItem[] = [
  {
    key: 'home',
    label: '工作台',
    path: '/',
  },
  {
    key: 'users',
    label: '用户管理',
    path: '/admin/userManage',
    requiresAdmin: true,
  },
]
