<script setup lang="ts">
import { ref } from 'vue';
import type { AxiosError } from 'axios';
import { useRouter, useRoute, RouterLink } from 'vue-router';
import { Key, Lock, Loader2, CheckCircle } from 'lucide-vue-next';
import Input from './ui/Input.vue';
import Button from './ui/Button.vue';
import api from '../services/api.v1';

const props = withDefaults(defineProps<{ initialToken?: string }>(), {
  initialToken: '',
});

const router = useRouter();
const route = useRoute();

const routeToken =
  typeof route?.query?.token === 'string'
    ? route.query.token
    : Array.isArray(route?.query?.token)
      ? (route.query.token[0] ?? '')
      : '';

const token = ref(props.initialToken || routeToken);
const newPassword = ref('');
const error = ref('');
const loading = ref(false);
const success = ref(false);

async function handleSubmit() {
  loading.value = true;
  error.value = '';
  try {
    await api.post('/auth/reset-password', { token: token.value, newPassword: newPassword.value });
    success.value = true;
    setTimeout(() => router?.replace('/login'), 3000);
  } catch (err) {
    const response = (err as AxiosError<{ error?: { message?: string } }>).response;
    error.value = response?.data?.error?.message || 'El enlace no es válido o ha expirado.';
  } finally {
    loading.value = false;
  }
}
</script>

<template>
  <div
    v-if="success"
    class="min-h-screen bg-[color:var(--bg-0)] text-[color:var(--text-1)] flex items-center justify-center p-4 relative overflow-hidden"
  >
    <div class="absolute inset-0 bg-blueprint opacity-35" />
    <div class="absolute inset-0 bg-noise opacity-25 mix-blend-soft-light" />
    <div class="panel-tech rounded-2xl p-8 w-full max-w-md text-center relative z-10">
      <CheckCircle class="mx-auto text-[color:var(--accent-0)] mb-4" :size="64" />
      <h2 class="text-2xl font-display text-[color:var(--text-1)] mb-2">¡Contraseña Actualizada!</h2>
      <p class="text-[color:var(--text-3)] mb-6">Tu contraseña ha sido restablecida correctamente.</p>
      <RouterLink to="/login" class="block w-full btn-tech">IR AL LOGIN</RouterLink>
    </div>
  </div>

  <div
    v-else
    class="min-h-screen bg-[color:var(--bg-0)] text-[color:var(--text-1)] flex items-center justify-center p-4 relative overflow-hidden"
  >
    <div class="absolute inset-0 bg-blueprint opacity-35" />
    <div class="absolute inset-0 bg-noise opacity-25 mix-blend-soft-light" />
    <div class="panel-tech rounded-2xl p-8 w-full max-w-md relative z-10">
      <h2 class="text-2xl font-display text-center text-[color:var(--text-1)] mb-6">Nueva Contraseña</h2>

      <p class="text-sm text-[color:var(--text-3)] mb-4">
        Usa al menos 12 caracteres y un máximo de 72 bytes UTF-8, con mayúscula, minúscula, número y símbolo.
      </p>
      <p v-if="error" role="alert" class="text-sm text-red-400 mb-4">{{ error }}</p>
      <form class="space-y-6" @submit.prevent="handleSubmit">
        <div class="relative">
          <Key class="absolute left-3 top-3 text-[color:var(--text-3)]" :size="20" />
          <Input
            v-model="token"
            type="text"
            placeholder="Token de Seguridad"
            aria-label="Token de seguridad"
            class="input-tech pl-10"
            required
          />
        </div>
        <div class="relative">
          <Lock class="absolute left-3 top-3 text-[color:var(--text-3)]" :size="20" />
          <Input
            v-model="newPassword"
            type="password"
            placeholder="Nueva Contraseña"
            aria-label="Nueva contraseña"
            minlength="12"
            maxlength="72"
            class="input-tech pl-10"
            required
          />
        </div>

        <Button
          type="submit"
          :disabled="loading"
          class="btn-tech disabled:opacity-70 flex justify-center items-center"
        >
          <Loader2 v-if="loading" class="animate-spin" />
          <template v-else>CAMBIAR CONTRASEÑA</template>
        </Button>
      </form>
    </div>
  </div>
</template>
