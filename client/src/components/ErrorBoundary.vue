<script setup lang="ts">
import { onErrorCaptured, ref } from 'vue';
import Button from './ui/Button.vue';

const hasError = ref(false);
const errorMessage = ref('');

onErrorCaptured(err => {
  hasError.value = true;
  errorMessage.value = err instanceof Error ? err.message : String(err);
  console.error('ErrorBoundary caught:', err);
  return false;
});

function reloadPage() {
  window.location.reload();
}
</script>

<template>
  <template v-if="hasError">
    <slot name="fallback">
      <div class="min-h-screen bg-[color:var(--bg-0)] flex items-center justify-center p-8">
        <div class="panel-tech rounded-2xl p-8 max-w-md w-full text-center">
          <div class="text-4xl mb-4">⚠️</div>
          <h2 class="text-xl font-display text-[color:var(--text-1)] mb-2">Algo salió mal</h2>
          <p class="text-[color:var(--text-2)] text-sm mb-4">
            Ha ocurrido un error inesperado. Por favor, recarga la página.
          </p>
          <pre class="text-xs text-red-400 bg-[color:var(--surface-2)] p-3 rounded-lg mb-4 overflow-auto max-h-32">{{
            errorMessage
          }}</pre>
          <Button class="btn-tech" @click="reloadPage">Recargar página</Button>
        </div>
      </div>
    </slot>
  </template>
  <slot v-else />
</template>
