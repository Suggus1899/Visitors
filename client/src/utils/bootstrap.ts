import type { User } from '../types';

export interface BootstrapPayload {
  theme: 'light' | 'dark';
  user: User | null;
}

export function readBootstrapPayload(): BootstrapPayload {
  if (typeof document === 'undefined') {
    return { theme: 'light', user: null };
  }
  const el = document.getElementById('logmaster-bootstrap');
  if (el?.textContent) {
    try {
      const parsed = JSON.parse(el.textContent) as Partial<BootstrapPayload>;
      return {
        theme: parsed.theme === 'dark' ? 'dark' : 'light',
        user: parsed.user ?? null,
      };
    } catch {
      // Fallback below
    }
  }
  const darkClass = document.documentElement.classList.contains('dark');
  const storedTheme = typeof localStorage !== 'undefined' ? localStorage.getItem('theme') : null;
  return {
    theme: darkClass || storedTheme === 'dark' ? 'dark' : 'light',
    user: null,
  };
}
