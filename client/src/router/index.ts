import { createRouter, createWebHistory, type RouteRecordRaw } from 'vue-router';
import { getActiveAuthUser } from '../composables/useAuth';
import type { User } from '../types';

declare module 'vue-router' {
  interface RouteMeta {
    requiresAuth?: boolean;
    roles?: User['role'][];
    guestOnly?: boolean;
  }
}

function landingForRole(role: User['role']): string {
  if (role === 'root') return '/root';
  if (role === 'auditor') return '/audit';
  return '/';
}

export const routes: RouteRecordRaw[] = [
  {
    path: '/',
    name: 'operations',
    component: () => import('../views/OperationsView.vue'),
    meta: { requiresAuth: true, roles: ['operador', 'admin', 'root', 'demo'] },
  },
  {
    path: '/admin',
    name: 'admin',
    component: () => import('../components/AdminDashboard.vue'),
    meta: { requiresAuth: true, roles: ['admin', 'root'] },
  },
  {
    path: '/audit',
    name: 'audit',
    component: () => import('../components/AuditDashboard.vue'),
    meta: { requiresAuth: true, roles: ['admin', 'auditor', 'root'] },
  },
  {
    path: '/privacy',
    name: 'privacy',
    component: () => import('../components/PrivacyDashboard.vue'),
    meta: { requiresAuth: true, roles: ['operador', 'admin', 'auditor', 'root'] },
  },
  {
    path: '/root',
    name: 'root',
    component: () => import('../components/SuperAdminDashboard.vue'),
    meta: { requiresAuth: true, roles: ['root'] },
  },
  {
    path: '/change-password',
    name: 'change-password',
    component: () => import('../components/PasswordChangePage.vue'),
    meta: { requiresAuth: true },
  },
  {
    path: '/login',
    name: 'login',
    component: () => import('../components/Login.vue'),
    meta: { guestOnly: true },
  },
  {
    path: '/forgot-password',
    name: 'forgot-password',
    component: () => import('../components/ForgotPassword.vue'),
  },
  {
    path: '/reset-password',
    name: 'reset-password',
    component: () => import('../components/ResetPassword.vue'),
  },
  {
    path: '/auth/renew',
    name: 'auth-renew',
    component: () => import('../components/SessionRenewal.vue'),
  },
  {
    path: '/:pathMatch(.*)*',
    redirect: '/',
  },
];

export function createAppRouter() {
  const router = createRouter({
    history: createWebHistory(),
    routes,
  });

  router.beforeEach(to => {
    const user = getActiveAuthUser();

    if (to.meta.guestOnly && user) {
      if (user.mustChangePassword) return '/change-password';
      return landingForRole(user.role);
    }

    if (to.meta.requiresAuth) {
      if (!user) return '/login';
      if (user.mustChangePassword && to.path !== '/change-password') {
        return '/change-password';
      }
      if (to.meta.roles && !to.meta.roles.includes(user.role)) {
        return landingForRole(user.role);
      }
    }

    return true;
  });

  return router;
}
