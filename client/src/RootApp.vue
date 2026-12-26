<script setup lang="ts">
import { onBeforeUnmount, onMounted } from 'vue';
import { RouterView, useRouter } from 'vue-router';
import { provideAuth } from './composables/useAuth';
import { provideTheme, type Theme } from './composables/useTheme';
import { Toaster } from 'vue-sonner';
import type { User } from './types';

const props = withDefaults(
  defineProps<{
    initialTheme?: Theme;
    initialUser?: User | null;
  }>(),
  {
    initialTheme: 'light',
    initialUser: null,
  },
);

const router = useRouter();
provideTheme(props.initialTheme);
const auth = provideAuth(props.initialUser);

function handlePasswordChangeRequired() {
  if (auth.user.value) {
    auth.user.value = { ...auth.user.value, mustChangePassword: true };
  }
  router.replace('/change-password');
}

onMounted(() => {
  window.addEventListener('password-change-required', handlePasswordChangeRequired);
});

onBeforeUnmount(() => {
  window.removeEventListener('password-change-required', handlePasswordChangeRequired);
});
</script>

<template>
  <RouterView />
  <Toaster position="top-right" />
</template>
