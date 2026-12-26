<script setup lang="ts">
import { ref, onMounted, onBeforeUnmount } from 'vue';
import type { AxiosError } from 'axios';
import { useRouter, RouterLink } from 'vue-router';
import { Loader2, Eye, EyeOff, AlertCircle, CheckCircle } from 'lucide-vue-next';
import Input from './ui/Input.vue';
import Button from './ui/Button.vue';
import { useAuth } from '../composables/useAuth';
import AuthService from '../services/AuthService';
import toast from '../utils/toast';
import type { User } from '../types';

const highlights = [
  'Registro de ingresos y salidas en la garita',
  'Historial completo de cada visita',
  'Permisos por rol y bitácora de auditoría',
];

const username = ref('');
const password = ref('');
const showPassword = ref(false);
const capsLock = ref(false);
const error = ref('');
const isLoading = ref(false);

const { login } = useAuth();
const router = useRouter();

function accountLocked(event: Event) {
  const { message, minutesRemaining } = (event as CustomEvent).detail;
  error.value = [message || 'Cuenta bloqueada.', minutesRemaining && `Intenta nuevamente en ${minutesRemaining} minutos.`].filter(Boolean).join(' ');
}
onMounted(() => window.addEventListener('account-locked', accountLocked));
onBeforeUnmount(() => window.removeEventListener('account-locked', accountLocked));

function onUsernameInput(value: string) {
  username.value = value;
  error.value = '';
}

function onPasswordInput(value: string) {
  password.value = value;
  error.value = '';
}

function trackCapsLock(e: KeyboardEvent) {
  capsLock.value = Boolean(e.getModifierState?.('CapsLock'));
}

async function handleSubmit() {
  if (!username.value.trim()) {
    error.value = 'Ingresa tu usuario.';
    return;
  }
  if (!password.value) {
    error.value = 'Ingresa tu contraseña.';
    return;
  }

  error.value = '';
  isLoading.value = true;
  try {
    const user = await AuthService.login(username.value, password.value);
    toast.success(`¡Bienvenido, ${user.username}!`);
    login({
      username: user.username,
      role: user.role as User['role'],
      mustChangePassword: user.mustChangePassword,
    });
    router.replace(user.mustChangePassword ? '/change-password' : user.role === 'root' ? '/root' : user.role === 'auditor' ? '/audit' : '/');
  } catch (err) {
    if (error.value) return;
    const failure = err as AxiosError<{ error?: { message?: string } }>;
    const status = failure.response?.status;
    // One message for both cases, so the form does not reveal which usernames exist.
    if (status === 401 || status === 404) {
      error.value = 'Usuario o contraseña incorrectos.';
    } else {
      error.value =
        failure.response?.data?.error?.message ||
        'No se pudo conectar con el servidor. Verifica que esté activo.';
    }
  } finally {
    isLoading.value = false;
  }
}
</script>

<template>
  <div class="min-h-screen bg-[color:var(--bg-0)] text-[color:var(--text-1)] lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">

    <aside class="relative overflow-hidden bg-gradient-to-br from-[#14532d] via-[#166534] to-[#15803d] text-white px-6 py-8 lg:px-14 lg:py-14 flex flex-col">
      <div aria-hidden="true" class="pointer-events-none absolute -right-24 -bottom-24 h-80 w-80 rounded-full bg-white/10" />
      <div aria-hidden="true" class="pointer-events-none absolute -right-6 -bottom-6 h-40 w-40 rounded-full bg-white/10" />
      <div class="relative flex items-center gap-4">
        <div class="rounded-xl bg-white p-2 shadow-sm">
          <img :src="'/logo.png'" alt="Industrias de Alimentos El Trébol" class="h-12 w-auto object-contain lg:h-14" />
        </div>
        <div>
          <p class="text-xl font-semibold tracking-tight">LogMaster</p>
          <p class="text-sm text-green-100">Industrias de Alimentos El Trébol</p>
        </div>
      </div>
      <div class="relative mt-10 hidden lg:block">
        <h1 class="text-4xl font-semibold leading-tight tracking-tight">Control de visitantes y trazabilidad de acceso</h1>
        <p class="mt-4 max-w-md text-base text-green-100">
          Registra cada ingreso y salida, consulta quién está en la planta y reconstruye el historial de cualquier visita.
        </p>
        <ul class="mt-8 space-y-3">
          <li v-for="item in highlights" :key="item" class="flex items-center gap-3 text-green-50">
            <CheckCircle :size="18" class="shrink-0 text-green-300" aria-hidden="true" />
            <span>{{ item }}</span>
          </li>
        </ul>
      </div>
      <p class="relative mt-auto hidden pt-10 text-xs text-green-200 lg:block">© Industrias de Alimentos El Trébol · LogMaster</p>
    </aside>

    <main class="flex items-center justify-center px-6 py-10 lg:px-12">
      <div class="w-full max-w-sm">
        <h2 class="text-2xl font-semibold tracking-tight">Iniciar sesión</h2>
        <p class="mt-1 text-sm text-[color:var(--text-2)]">Ingresa con la cuenta que te asignó el administrador.</p>

        <div
          v-if="error"
          role="alert"
          class="mt-6 flex items-start gap-2 rounded-lg border border-red-300 bg-red-50 p-3 text-sm text-red-800 dark:border-red-500/40 dark:bg-red-500/10 dark:text-red-300"
        >
          <AlertCircle :size="18" class="mt-0.5 shrink-0" aria-hidden="true" />
          <span>{{ error }}</span>
        </div>

        <form class="mt-6 space-y-5" novalidate @submit.prevent="handleSubmit">
          <div>
            <label for="login-username" class="mb-1.5 block text-sm font-medium text-[color:var(--text-2)]">Usuario</label>
            <Input
              id="login-username"
              autocomplete="username"
              autofocus
              type="text"
              :model-value="username"
              :disabled="isLoading"
              class="input-tech w-full"
              placeholder="Ingrese su usuario"
              @update:model-value="onUsernameInput"
            />
          </div>

          <div>
            <div class="mb-1.5 flex items-baseline justify-between">
              <label for="login-password" class="block text-sm font-medium text-[color:var(--text-2)]">Contraseña</label>
              <RouterLink to="/forgot-password" class="text-sm font-medium text-[color:var(--accent-0)] hover:underline">
                ¿La olvidaste?
              </RouterLink>
            </div>
            <div class="relative">
              <Input
                id="login-password"
                autocomplete="current-password"
                :type="showPassword ? 'text' : 'password'"
                :model-value="password"
                :disabled="isLoading"
                class="input-tech w-full pr-10"
                placeholder="••••••••"
                @update:model-value="onPasswordInput"
                @keyup="trackCapsLock"
                @keydown="trackCapsLock"
                @blur="capsLock = false"
              />
              <Button
                type="button"
                :aria-label="showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'"
                class="absolute right-3 top-1/2 -translate-y-1/2 text-[color:var(--text-3)] hover:text-[color:var(--accent-0)]"
                @click="showPassword = !showPassword"
              >
                <EyeOff v-if="showPassword" :size="18" />
                <Eye v-else :size="18" />
              </Button>
            </div>
            <p aria-live="polite" class="mt-1.5 min-h-5 text-xs font-medium text-amber-700 dark:text-amber-400">
              {{ capsLock ? 'Bloq Mayús está activado.' : '' }}
            </p>
          </div>

          <Button
            type="submit"
            :disabled="isLoading"
            class="btn-tech btn-press flex w-full items-center justify-center gap-2 py-3 text-sm tracking-wide disabled:cursor-not-allowed disabled:opacity-70"
          >
            <template v-if="isLoading">
              <Loader2 class="animate-spin" :size="18" aria-hidden="true" />
              <span>Verificando...</span>
            </template>
            <span v-else>INGRESAR</span>
          </Button>
        </form>

        <p class="mt-10 text-center text-xs text-[color:var(--text-3)] lg:hidden">© Industrias de Alimentos El Trébol · LogMaster</p>
      </div>
    </main>
  </div>
</template>
