import { createRouter, createWebHistory } from 'vue-router'
import { message } from 'ant-design-vue'

import HomePage from '@/pages/HomePage.vue'
import UserManagePage from '@/pages/admin/UserManagePage.vue'
import UserRegisterPage from '@/pages/user/UserRegisterPage.vue'
import UserLoginPage from '@/pages/user/UserLoginPage.vue'
import UserChangePasswordPage from '@/pages/user/UserChangePasswordPage.vue'
import StatusPage from '@/pages/StatusPage.vue'
import { resolveAuthRedirect } from '@/router/auth'
import { useLoginUserStore } from '@/stores/loginUser'

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    {
      path: '/',
      name: '主页',
      component: HomePage,
      meta: { title: '首页' },
    },
    {
      path: '/user/login',
      name: '用户登录',
      component: UserLoginPage,
      meta: { title: '登录', guestOnly: true, layout: 'standalone' },
    },
    {
      path: '/user/register',
      name: '用户注册',
      component: UserRegisterPage,
      meta: { title: '注册', guestOnly: true, layout: 'standalone' },
    },
    {
      path: '/user/change-password',
      name: '修改初始密码',
      component: UserChangePasswordPage,
      meta: { title: '修改初始密码', requiresAuth: true, layout: 'standalone' },
    },
    {
      path: '/admin/userManage',
      name: '用户管理',
      component: UserManagePage,
      meta: { title: '用户管理', requiresAuth: true, requiresAdmin: true },
    },
    {
      path: '/403',
      name: '无权限',
      component: StatusPage,
      props: {
        code: '403',
        title: '这条权限分支不属于当前账号',
        description: '用户管理仅向管理员开放。你可以返回首页，继续使用当前账号可访问的功能。',
      },
      meta: { title: '无访问权限' },
    },
    {
      path: '/:pathMatch(.*)*',
      name: '页面不存在',
      component: StatusPage,
      props: {
        code: '404',
        title: '没有找到这条路径',
        description: '链接可能已调整，返回首页即可重新开始。',
      },
      meta: { title: '页面不存在' },
    },
  ],
})

router.beforeEach(async (to) => {
  const loginUserStore = useLoginUserStore()

  try {
    const loginUser = await loginUserStore.ensureSession()
    return resolveAuthRedirect(to, loginUser) ?? true
  } catch {
    if (to.meta.requiresAuth) {
      message.error('暂时无法确认登录状态，请检查服务连接')
      return {
        name: '用户登录',
        query: { redirect: to.fullPath },
      }
    }

    return true
  }
})

router.afterEach((to) => {
  document.title = `${String(to.meta.title || '工作台')} · Auto Code`
})

export default router
