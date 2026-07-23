export interface GlobalMenuItem {
  key: string
  label: string
  path: string
}

export const globalMenuItems: GlobalMenuItem[] = [
  {
    key: 'home',
    label: '首页',
    path: '/',
  },
  {
    key: 'about',
    label: '关于',
    path: '/about',
  },
]
