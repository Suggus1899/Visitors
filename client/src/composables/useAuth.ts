import { inject, onBeforeUnmount, onMounted, provide, ref, type InjectionKey, type Ref } from 'vue';
import { useQueryClient } from '@tanstack/vue-query';
import AuthService from '../services/AuthService';
import type { User } from '../types';

export interface AuthContextValue {
  user: Ref<User | null>;
  loading: Ref<boolean>;
  login: (nextUser: User) => void;
  logout: () => Promise<void>;
}

export const AuthInjectionKey: InjectionKey<AuthContextValue> = Symbol('LogMasterAuth');

const sharedUser = ref<User | null>(null);

export function getActiveAuthUser(): User | null {
  return sharedUser.value;
}

export function setActiveAuthUser(nextUser: User | null): void {
  sharedUser.value = nextUser;
}

export function provideAuth(initialUser: User | null = null): AuthContextValue {
  const queryClient = useQueryClient();
  sharedUser.value = initialUser;
  const loading = ref(false);

  const clearSession = () => {
    queryClient.clear();
    sharedUser.value = null;
  };

  onMounted(() => {
    window.addEventListener('auth:logout', clearSession);
  });

  onBeforeUnmount(() => {
    window.removeEventListener('auth:logout', clearSession);
  });

  const login = (nextUser: User) => {
    sharedUser.value = nextUser;
  };

  const logout = async () => {
    queryClient.clear();
    try {
      await AuthService.logout();
    } finally {
      sharedUser.value = null;
      window.location.replace('/login');
    }
  };

  const ctx: AuthContextValue = { user: sharedUser, loading, login, logout };
  provide(AuthInjectionKey, ctx);
  return ctx;
}

export function useAuth(): AuthContextValue {
  const injected = inject(AuthInjectionKey, null);
  if (injected) return injected;
  const fallbackLoading = ref(false);
  return {
    user: sharedUser,
    loading: fallbackLoading,
    login: (nextUser: User) => {
      sharedUser.value = nextUser;
    },
    logout: async () => {
      try {
        await AuthService.logout();
      } finally {
        sharedUser.value = null;
        window.location.replace('/login');
      }
    },
  };
}
