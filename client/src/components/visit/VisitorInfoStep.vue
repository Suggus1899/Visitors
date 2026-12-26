<script lang="ts">
// Phone parsing in VisitForm uses the same choices as this control.
export const COUNTRY_CODES = [
  { code: '+58', country: 'VE', flag: '🇻🇪' },
  { code: '+1', country: 'US', flag: '🇺🇸' },
  { code: '+57', country: 'CO', flag: '🇨🇴' },
  { code: '+52', country: 'MX', flag: '🇲🇽' },
  { code: '+34', country: 'ES', flag: '🇪🇸' },
  { code: '+55', country: 'BR', flag: '🇧🇷' },
];
</script>
<script setup lang="ts">
import { ArrowRight, ArrowLeft, Building2, Phone } from 'lucide-vue-next';
import Button from '../ui/Button.vue';
import Input from '../ui/Input.vue';
import { computed } from 'vue';

interface VisitorInfoStepProps {
  formData: {
    company: string;
    job_title: string;
    phone: string;
  };
  phoneCode: string;
  companySuggestions: string[];
  showSuggestions: boolean;
  validation: { company: boolean | null; phone: boolean | null };
  canProceed: boolean;
  onCompanyChange: (value: string) => void;
  onCompanyFocus: () => void;
  onCompanyBlur: () => void;
  onSelectCompany: (company: string) => void;
  onFormDataChange: (field: string, value: string) => void;
  onPhoneCodeChange: (code: string) => void;
  onNext: () => void;
  onPrev: () => void;
  getInputClass: (valid: boolean | null) => string;
}

const props = defineProps<VisitorInfoStepProps>();
const filteredSuggestions = computed(() => props.companySuggestions
 .filter(c => c.toLowerCase().includes(props.formData.company.toLowerCase()))
 .slice(0, 5));
</script>

<template>
  <div class="space-y-4 animate-slideUp">

    <div class="relative">
      <label class="block text-[11px] font-semibold text-[color:var(--text-2)] mb-2 uppercase tracking-[0.2em]">Empresa *</label>
      <div class="relative">
        <Building2 class="absolute left-3 top-3 text-[color:var(--text-3)]" :size="18" />
        <Input
          type="text"
          placeholder="Nombre de la empresa"
          aria-label="Empresa"
          :value="formData.company"
          @update:model-value="onCompanyChange($event)"
          @focus="onCompanyFocus"
          @blur="onCompanyBlur"
          :class="`${getInputClass(validation.company)} pl-10`"
          required
        />
      </div>
      <ul v-if="showSuggestions && filteredSuggestions.length > 0" class="absolute z-10 w-full bg-[color:var(--surface-1)] border border-[color:var(--border-1)] rounded-lg shadow-lg mt-1 max-h-40 overflow-auto animate-slideDown">
        <li v-for="(company, i) in filteredSuggestions"
            :key="i"
            class="px-4 py-2 hover:bg-[color:var(--surface-2)] cursor-pointer text-sm text-[color:var(--text-1)]"
        >
          <Button type="button" class="w-full text-left" @mousedown.prevent @click="onSelectCompany(company)">{{ company }}</Button>
        </li>

      </ul>

    </div>

    <div>
      <label class="block text-[11px] font-semibold text-[color:var(--text-2)] mb-2 uppercase tracking-[0.2em]">Cargo</label>
      <Input
        type="text"
        placeholder="Ej: Gerente, Técnico, etc."
        aria-label="Cargo"
        :value="formData.job_title"
        @update:model-value="onFormDataChange('job_title', $event)"
        :class="getInputClass(null)"
      />
    </div>

    <div>
      <label class="block text-[11px] font-semibold text-[color:var(--text-2)] mb-2 uppercase tracking-[0.2em]">Teléfono</label>
      <div class="flex items-center">
        <select
          aria-label="Código de país del teléfono"
          :value="phoneCode"
          @change="onPhoneCodeChange(($event.target as HTMLSelectElement).value)"
          class="w-28 p-3 border border-[color:var(--border-1)] rounded-l bg-[color:var(--surface-0)] text-sm font-medium focus:outline-none cursor-pointer text-[color:var(--text-1)]"
        >
          <option v-for="cc in COUNTRY_CODES" :key="cc.code" :value="cc.code">
            {{ cc.flag }} {{ cc.code }}
          </option>

        </select>
        <div class="relative flex-1">
          <Phone class="absolute left-3 top-3 text-[color:var(--text-3)]" :size="18" />
          <Input
            type="tel"
            aria-label="Teléfono"
            placeholder="4121234567"
            :value="formData.phone"
            @update:model-value="onFormDataChange('phone', $event.replace(/\D/g, ''))"
            :class="`${getInputClass(validation.phone)} pl-10 rounded-l-none`"
          />
        </div>
      </div>
    </div>

    <div class="flex gap-3">
      <Button type="button" @click="onPrev" class="flex-1 btn-ghost flex items-center justify-center gap-2">
        <ArrowLeft :size="18" /> Atrás
      </Button>
      <Button
        type="button"
        @click="onNext"
        :disabled="!canProceed"
        class="flex-1 btn-tech disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
      >
        Siguiente <ArrowRight :size="18" />
      </Button>
    </div>
  </div>
</template>
