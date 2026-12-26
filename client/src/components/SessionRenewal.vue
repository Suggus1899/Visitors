<script setup lang="ts">
import { onBeforeUnmount, onMounted } from 'vue';
import AuthService from '../services/AuthService';
import { useRoute } from 'vue-router';
import { safeReturnTo } from '../utils/safeReturnTo';

const props = defineProps<{
  returnTo?: string;
}>();

const route = useRoute();

let active = true;

onMounted(() => {
  const target =
    props.returnTo !== undefined
      ? safeReturnTo(props.returnTo)
      : safeReturnTo(typeof route?.query?.returnTo === 'string' ? route.query.returnTo : undefined);

  // Reload the protected document so the BFF bootstraps the renewed session.
  AuthService.refreshAccessToken().then(
    () => { if (active) window.location.replace(target); },
    () => { if (active) window.location.replace('/login'); },
  );
});

onBeforeUnmount(() => {
  active = false;
});
</script>

<template>
  <main class="grid min-h-screen place-items-center bg-[color:var(--bg-0)] text-[color:var(--text-2)]" role="status">
    Renovando sesión…
  </main>
</template>
