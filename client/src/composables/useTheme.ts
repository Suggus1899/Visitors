import { inject, provide, ref, watch, type InjectionKey, type Ref } from 'vue';

export type Theme = 'light' | 'dark';

export interface ThemeContextValue {
  theme: Ref<Theme>;
  toggleTheme: () => void;
}

export const ThemeInjectionKey: InjectionKey<ThemeContextValue> = Symbol('LogMasterTheme');

function syncThemeDom(next: Theme) {
  if (typeof document === 'undefined') return;
  document.documentElement.classList.toggle('dark', next === 'dark');
  document.cookie = `logmaster-theme=${next}; Path=/; Max-Age=31536000; SameSite=Lax; Secure`;
  try {
    localStorage.setItem('theme', next);
  } catch {
    // Ignore storage quota / sandbox restrictions
  }
}

export function provideTheme(initialTheme: Theme = 'light'): ThemeContextValue {
  const theme = ref<Theme>(initialTheme);
  watch(theme, next => syncThemeDom(next), { immediate: true });
  const toggleTheme = () => {
    theme.value = theme.value === 'dark' ? 'light' : 'dark';
  };
  const ctx: ThemeContextValue = { theme, toggleTheme };
  provide(ThemeInjectionKey, ctx);
  return ctx;
}

export function useTheme(): ThemeContextValue {
  const injected = inject(ThemeInjectionKey, null);
  if (injected) return injected;
  const theme = ref<Theme>('light');
  const toggleTheme = () => {
    theme.value = theme.value === 'dark' ? 'light' : 'dark';
    syncThemeDom(theme.value);
  };
  return { theme, toggleTheme };
}
