<script setup lang="ts">
import { computed, ref } from 'vue';
import { Eye, EyeOff, Lock, AlertCircle, CheckCircle, Info } from 'lucide-vue-next';
import Input from './ui/Input.vue';
import Button from './ui/Button.vue';
import { Dialog, DialogContent, DialogTitle, DialogDescription } from './ui/dialog';
import { AuthAPI } from '../services/api.v1';
import toast from '../utils/toast';

const props = defineProps<{
  show: boolean;
}>();

const emit = defineEmits<{
  passwordChanged: [];
}>();

interface PasswordRequirement {
  label: string;
  test: (password: string) => boolean;
}

const passwordRequirements: PasswordRequirement[] = [
  { label: 'Mínimo 12 caracteres', test: p => p.length >= 12 },
  { label: 'Máximo 72 bytes UTF-8', test: p => new TextEncoder().encode(p).length <= 72 },
  { label: 'Al menos una letra mayúscula', test: p => /[A-Z]/.test(p) },
  { label: 'Al menos una letra minúscula', test: p => /[a-z]/.test(p) },
  { label: 'Al menos un número', test: p => /[0-9]/.test(p) },
  { label: 'Al menos un carácter especial', test: p => /[!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?]/.test(p) },
];

const currentPassword = ref('');
const newPassword = ref('');
const confirmPassword = ref('');
const showCurrent = ref(false);
const showNew = ref(false);
const showConfirm = ref(false);
const errors = ref<string[]>([]);
const loading = ref(false);

const metCount = computed(() =>
  newPassword.value ? passwordRequirements.filter(req => req.test(newPassword.value)).length : 0,
);
const allMet = computed(() => metCount.value === passwordRequirements.length);

const confirmState = computed(() =>
  !confirmPassword.value ? null : confirmPassword.value === newPassword.value,
);

const formValidation = computed(() => {
  const validationErrors: string[] = [];
  if (!currentPassword.value) validationErrors.push('La contraseña actual es requerida');
  if (!newPassword.value) validationErrors.push('La nueva contraseña es requerida');
  if (newPassword.value !== confirmPassword.value) validationErrors.push('Las contraseñas no coinciden');
  if (!allMet.value) validationErrors.push('La nueva contraseña no cumple con todos los requisitos');
  return validationErrors;
});

function updateCurrent(value: string) {
  currentPassword.value = value;
  errors.value = [];
}

function updateNew(value: string) {
  newPassword.value = value;
  errors.value = [];
}

function updateConfirm(value: string) {
  confirmPassword.value = value;
  errors.value = [];
}

async function handleSubmit() {
  if (formValidation.value.length > 0) {
    errors.value = formValidation.value;
    return;
  }

  loading.value = true;
  errors.value = [];
  try {
    await AuthAPI.changePassword({
      currentPassword: currentPassword.value,
      newPassword: newPassword.value,
      confirmPassword: confirmPassword.value,
    });
    toast.success('¡Contraseña cambiada exitosamente!');
    currentPassword.value = '';
    newPassword.value = '';
    confirmPassword.value = '';
    emit('passwordChanged');
  } catch (error: unknown) {
    const axiosError = error as {
      response?: { data?: { error?: { details?: string[]; message?: string } } };
    };
    const serverErrors = axiosError.response?.data?.error?.details || [
      axiosError.response?.data?.error?.message || 'Error al cambiar la contraseña',
    ];
    errors.value = Array.isArray(serverErrors) ? serverErrors : [serverErrors];
  } finally {
    loading.value = false;
  }
}
</script>

<template>
  <Dialog v-if="props.show" :open="props.show">
    <DialogContent
      :show-close-button="false"
      :prevent-dismiss="true"
      class="max-h-[92vh] max-w-md overflow-y-auto rounded-2xl border border-[color:var(--border-1)] bg-[color:var(--surface-0)] p-0"
    >
      <div class="bg-gradient-to-br from-[#14532d] via-[#166534] to-[#15803d] px-6 py-5 text-white">
        <div class="flex items-center gap-3">
          <div class="rounded-xl bg-white/15 p-2.5">
            <Lock :size="22" aria-hidden="true" />
          </div>
          <div>
            <DialogTitle class="text-lg font-semibold tracking-tight text-white">
              Cambio de Contraseña Requerido
            </DialogTitle>
            <DialogDescription class="mt-0.5 text-sm text-green-100">
              Debes cambiar tu contraseña antes de continuar
            </DialogDescription>
          </div>
        </div>
      </div>

      <div class="p-6">
        <div
          v-if="errors.length > 0"
          role="alert"
          class="mb-5 flex items-start gap-2 rounded-lg border border-red-300 bg-red-50 p-3 dark:border-red-500/40 dark:bg-red-500/10"
        >
          <AlertCircle class="mt-0.5 shrink-0 text-red-600 dark:text-red-400" :size="16" aria-hidden="true" />
          <div class="flex-1">
            <p v-for="(err, index) in errors" :key="index" class="text-sm text-red-800 dark:text-red-300">
              {{ err }}
            </p>
          </div>
        </div>

        <form class="space-y-4" novalidate @submit.prevent="handleSubmit">
          <div>
            <label for="currentPassword" class="mb-1.5 block text-sm font-medium text-[color:var(--text-2)]">
              Contraseña Actual
            </label>
            <div class="relative">
              <Input
                id="currentPassword"
                :type="showCurrent ? 'text' : 'password'"
                :model-value="currentPassword"
                class="input-tech w-full pr-10"
                placeholder="Ingresa tu contraseña actual"
                autocomplete="current-password"
                :disabled="loading"
                @update:model-value="updateCurrent"
              />
              <Button
                type="button"
                :aria-label="`${showCurrent ? 'Ocultar' : 'Mostrar'} contraseña actual`"
                class="absolute right-3 top-1/2 -translate-y-1/2 text-[color:var(--text-3)] hover:text-[color:var(--accent-0)]"
                @click="showCurrent = !showCurrent"
              >
                <EyeOff v-if="showCurrent" :size="18" />
                <Eye v-else :size="18" />
              </Button>
            </div>
          </div>

          <div>
            <label for="newPassword" class="mb-1.5 block text-sm font-medium text-[color:var(--text-2)]">
              Nueva Contraseña
            </label>
            <div class="relative">
              <Input
                id="newPassword"
                :type="showNew ? 'text' : 'password'"
                :model-value="newPassword"
                class="input-tech w-full pr-10"
                placeholder="Ingresa tu nueva contraseña"
                autocomplete="new-password"
                :disabled="loading"
                @update:model-value="updateNew"
              />
              <Button
                type="button"
                :aria-label="`${showNew ? 'Ocultar' : 'Mostrar'} nueva contraseña`"
                class="absolute right-3 top-1/2 -translate-y-1/2 text-[color:var(--text-3)] hover:text-[color:var(--accent-0)]"
                @click="showNew = !showNew"
              >
                <EyeOff v-if="showNew" :size="18" />
                <Eye v-else :size="18" />
              </Button>
            </div>
          </div>

          <div>
            <label for="confirmPassword" class="mb-1.5 block text-sm font-medium text-[color:var(--text-2)]">
              Confirmar Nueva Contraseña
            </label>
            <div class="relative">
              <Input
                id="confirmPassword"
                :type="showConfirm ? 'text' : 'password'"
                :model-value="confirmPassword"
                class="input-tech w-full pr-10"
                placeholder="Confirma tu nueva contraseña"
                autocomplete="new-password"
                :disabled="loading"
                @update:model-value="updateConfirm"
              />
              <Button
                type="button"
                :aria-label="`${showConfirm ? 'Ocultar' : 'Mostrar'} confirmación`"
                class="absolute right-3 top-1/2 -translate-y-1/2 text-[color:var(--text-3)] hover:text-[color:var(--accent-0)]"
                @click="showConfirm = !showConfirm"
              >
                <EyeOff v-if="showConfirm" :size="18" />
                <Eye v-else :size="18" />
              </Button>
            </div>
            <p
              aria-live="polite"
              :class="[
                'mt-1.5 min-h-5 text-xs font-medium',
                confirmState ? 'text-green-700 dark:text-green-400' : 'text-red-700 dark:text-red-400',
              ]"
            >
              {{ confirmState === null ? '' : confirmState ? 'Las contraseñas coinciden.' : 'Todavía no coinciden.' }}
            </p>
          </div>

          <div class="rounded-xl border border-[color:var(--border-1)] bg-[color:var(--surface-1)] p-4">
            <div class="mb-3 flex items-center justify-between">
              <h3 class="text-sm font-semibold text-[color:var(--text-2)]">Requisitos de Contraseña:</h3>
              <span class="text-xs font-medium text-[color:var(--text-3)]">{{ metCount }} de {{ passwordRequirements.length }}</span>
            </div>
            <div
              role="progressbar"
              aria-label="Requisitos cumplidos"
              :aria-valuemin="0"
              :aria-valuemax="passwordRequirements.length"
              :aria-valuenow="metCount"
              class="mb-3 h-1.5 overflow-hidden rounded-full bg-[color:var(--surface-2)]"
            >
              <div
                class="h-full rounded-full bg-[color:var(--accent-1)] transition-[width] duration-200 ease-out"
                :style="{ width: `${(metCount / passwordRequirements.length) * 100}%` }"
              />
            </div>
            <ul class="space-y-1.5">
              <li
                v-for="req in passwordRequirements"
                :key="req.label"
                class="flex items-center gap-2"
              >
                <CheckCircle
                  v-if="Boolean(newPassword) && req.test(newPassword)"
                  class="shrink-0 text-[color:var(--accent-1)]"
                  :size="16"
                  aria-hidden="true"
                />
                <span
                  v-else
                  aria-hidden="true"
                  class="h-4 w-4 shrink-0 rounded-full border-2 border-[color:var(--border-1)]"
                />
                <span
                  :data-met="Boolean(newPassword) && req.test(newPassword) ? 'true' : 'false'"
                  :class="[
                    'text-sm',
                    Boolean(newPassword) && req.test(newPassword)
                      ? 'font-medium text-[color:var(--accent-0)]'
                      : 'text-[color:var(--text-3)]',
                  ]"
                >
                  {{ req.label }}
                </span>
              </li>
            </ul>
          </div>

          <Button
            type="submit"
            :disabled="loading"
            class="btn-tech btn-press w-full py-3 text-sm uppercase tracking-wider disabled:cursor-not-allowed disabled:opacity-60"
          >
            {{ loading ? 'Cambiando Contraseña...' : 'Cambiar Contraseña' }}
          </Button>
        </form>

        <div class="mt-4 flex items-start gap-2 rounded-lg bg-[color:var(--surface-2)] p-3">
          <Info :size="16" class="mt-0.5 shrink-0 text-[color:var(--accent-0)]" aria-hidden="true" />
          <p class="text-xs text-[color:var(--text-2)]">
            <strong>Nota:</strong> Esta ventana no se puede cerrar hasta que cambies tu contraseña.
            Es un requisito de seguridad para proteger tu cuenta.
          </p>
        </div>
      </div>
    </DialogContent>
  </Dialog>
</template>
