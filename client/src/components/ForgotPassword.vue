<script setup lang="ts">
import { ref } from 'vue';
import { RouterLink } from 'vue-router';
import { Mail, ArrowLeft, Loader2 } from 'lucide-vue-next';
import Input from './ui/Input.vue';
import Button from './ui/Button.vue';
import api from '../services/api.v1';

const username = ref('');
const message = ref('');
const loading = ref(false);

async function handleSubmit() {
  loading.value = true;
  message.value = '';
  try {
    await api.post('/auth/forgot-password', { username: username.value });
    message.value = '✅ Si la cuenta tiene correo registrado, recibirás un enlace de recuperación.';
  } catch {
    message.value = '❌ No se pudo procesar la solicitud. Inténtalo nuevamente.';
  } finally {
    loading.value = false;
  }
}
</script>

<template>
  <div class="min-h-screen bg-[color:var(--bg-0)] text-[color:var(--text-1)] flex items-center justify-center p-4 relative overflow-hidden">
    <div class="absolute inset-0 bg-blueprint opacity-35" />
    <div class="absolute inset-0 bg-noise opacity-25 mix-blend-soft-light" />
    <div class="absolute -top-28 -left-28 h-72 w-72 rounded-full bg-[color:var(--accent-2)] opacity-20 blur-3xl" />
    <div class="absolute -bottom-28 -right-24 h-80 w-80 rounded-full bg-[color:var(--accent-0)] opacity-15 blur-3xl" />

    <div class="panel-tech rounded-2xl p-8 w-full max-w-md relative z-10">
      <RouterLink to="/login" class="flex items-center text-[color:var(--text-3)] hover:text-[color:var(--text-1)] mb-4 text-sm">
        <ArrowLeft :size="16" class="mr-1" /> Volver al Login
      </RouterLink>
      <div class="text-center mb-6">
        <h2 class="text-2xl font-display text-[color:var(--text-1)]">Recuperar Contraseña</h2>
        <p class="text-sm text-[color:var(--text-3)] mt-2">Ingresa tu usuario para enviarte un enlace de recuperación.</p>
      </div>

      <div
        v-if="message"
        :class="[
          'p-3 rounded text-sm mb-4 border bg-[color:var(--surface-2)]',
          message.includes('✅')
            ? 'border-[color:var(--accent-0)] text-[color:var(--accent-0)]'
            : 'border-red-400 text-red-300',
        ]"
      >
        {{ message }}
      </div>

      <form class="space-y-6" @submit.prevent="handleSubmit">
        <div class="relative">
          <Mail class="absolute left-3 top-3 text-[color:var(--text-3)]" :size="20" />
          <Input
            v-model="username"
            type="text"
            placeholder="Nombre de usuario"
            aria-label="Nombre de usuario"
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
          <template v-else>ENVIAR ENLACE</template>
        </Button>
      </form>

      <div class="mt-8 pt-6 border-t border-[color:var(--border-1)] text-center">
        <RouterLink to="/reset-password" class="text-xs text-[color:var(--accent-0)] hover:underline">
          ¿Ya tienes un token? Ingresa aquí
        </RouterLink>
      </div>
    </div>
  </div>
</template>
