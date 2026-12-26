<script setup lang="ts">
import { Search, ArrowRight, CircleAlert, History } from 'lucide-vue-next';
import Button from '../ui/Button.vue';
import Input from '../ui/Input.vue';
import { ref } from 'vue';
import AuthenticatedImage from '../AuthenticatedImage.vue';
const failedImage = ref('');

interface ValidationState {
  cedula: boolean | null;
  first_name: boolean | null;
  last_name: boolean | null;
}

interface VisitorLookupStepProps {
  cedula: string;
  nationality: 'V' | 'E';
  cedulaError: string;
  formData: { first_name: string; last_name: string; photo_url: string; id_photo_url: string };
  validation: ValidationState;
  loading: boolean;
  canProceed: boolean;
  onCedulaChange: (value: string, nationality?: 'V' | 'E') => void;
  onSearch: () => void;
  onFormDataChange: (field: 'first_name' | 'last_name', value: string) => void;
  onShowHistory: () => void;
  onNext: () => void;
  getInputClass: (valid: boolean | null) => string;
}

defineProps<VisitorLookupStepProps>();
</script>

<template>
  <div class="space-y-4 animate-slideUp">

    <div>
      <label class="block text-[11px] font-semibold text-[color:var(--text-2)] mb-2 uppercase tracking-[0.2em]">Cédula de Identidad</label>
      <div class="flex items-center gap-2">
        <select
          aria-label="Nacionalidad"
          title="V: venezolano · E: extranjero"
          :value="nationality"
          @change="onCedulaChange(cedula, ($event.target as HTMLSelectElement).value as 'V' | 'E')"
          class="p-3 border border-[color:var(--border-1)] rounded-md bg-[color:var(--surface-0)] font-mono font-bold focus:outline-none cursor-pointer text-[color:var(--text-1)]"
        >
          <option value="V">V-</option>
          <option value="E">E-</option>
        </select>
        <div class="relative flex-1">
          <Input
            type="text"
            inputmode="numeric"
            placeholder="12345678"
            aria-label="Cédula" :value="cedula"
            @update:model-value="onCedulaChange($event)"
            @blur="onSearch"
            maxlength="8"
            :class="`${getInputClass(validation.cedula)} font-mono`"
          />
        </div>
        <Button
          type="button"
          @click="onSearch"
          :disabled="loading"
          class="px-3 py-2 rounded-md bg-[color:var(--accent-1)] hover:bg-[color:var(--accent-0)] text-[#081116] transition disabled:opacity-50"
          title="Buscar visitante"
        >
          <Search :size="18" />
        </Button>
        <Button v-if="validation.cedula === true"
                type="button"
                @click="onShowHistory"
                class="px-3 py-2 rounded-md border border-[color:var(--border-1)] bg-[color:var(--surface-2)] text-[color:var(--accent-0)] hover:text-[color:var(--text-1)] transition"
                title="Ver historial de visitas"
        >
          <History :size="18" />
        </Button>

      </div>
      <p v-if="cedulaError" class="text-red-400 text-xs mt-1 flex items-center gap-1">
        <CircleAlert :size="12" /> {{ cedulaError }}
      </p>

    </div>

    <div v-if="validation.cedula === true && formData.photo_url" class="flex items-center gap-4 p-3 bg-[color:var(--surface-2)] rounded-lg border border-[color:var(--border-1)]">
      <AuthenticatedImage v-if="failedImage !== formData.photo_url"
                          :src="formData.photo_url"
                          alt="Foto del visitante"
                          class="w-16 h-16 rounded-full object-cover border-2 border-[color:var(--accent-0)]"
                          @error="failedImage = formData.photo_url"
      />
      <div v-else class="w-16 h-16 rounded-full bg-[color:var(--surface-1)] flex items-center justify-center border-2 border-[color:var(--border-1)] flex-shrink-0">
        <span class="text-[color:var(--text-3)] text-lg font-bold">
          {{ (formData.first_name?.[0] || '?').toUpperCase() }}
        </span>
      </div>
      <div class="text-xs text-[color:var(--text-2)]">
        <span class="text-[color:var(--accent-0)] font-semibold">Foto existente</span>
        <br />Puede actualizarla en el paso final
      </div>
    </div>

    <div class="grid grid-cols-2 gap-4">
      <div>
        <label class="block text-[11px] font-semibold text-[color:var(--text-2)] mb-2 uppercase tracking-[0.2em]">Nombres *</label>
        <Input
          type="text"
          placeholder="Juan Carlos"
          aria-label="Nombres"
          :value="formData.first_name"
          @update:model-value="onFormDataChange('first_name', $event)"
          :class="getInputClass(validation.first_name)"
          required
        />
      </div>
      <div>
        <label class="block text-[11px] font-semibold text-[color:var(--text-2)] mb-2 uppercase tracking-[0.2em]">Apellidos *</label>
        <Input
          type="text"
          placeholder="Pérez García"
          aria-label="Apellidos"
          :value="formData.last_name"
          @update:model-value="onFormDataChange('last_name', $event)"
          :class="getInputClass(validation.last_name)"
          required
        />
      </div>
    </div>

    <Button
      type="button"
      @click="onNext"
      :disabled="!canProceed"
      class="btn-tech disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
    >
      Siguiente <ArrowRight :size="18" />
    </Button>
  </div>
</template>
