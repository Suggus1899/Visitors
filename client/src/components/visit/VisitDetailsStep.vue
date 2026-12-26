<script setup lang="ts">
import { ArrowLeft, Check } from 'lucide-vue-next';
import Button from '../ui/Button.vue';
import Input from '../ui/Input.vue';
import PhotoCapture from '../PhotoCapture.vue';

const VISIT_PURPOSES = [
  'Reunión',
  'Entrega',
  'Mantenimiento',
  'Capacitación',
  'Inspección',
  'Otro'
];

const DEPARTMENTS = [
  'Administracion',
  'SySO',
  'Almacén PT',
  'Almacén de Repuestos',
  'Servicios Generales',
  'RRHH',
  'Seguridad Patrimonial',
  'Operaciones',
  'Servicio Medico'
];


interface VisitDetailsStepProps {
  visitAction: 'Carga' | 'Descarga' | 'Ninguna';
  formData: {
    target_department: string;
    host_person: string;
    department: string;
    reason: string;
    photo_url: string;
    id_photo_url: string;
    consent_accepted: boolean;
  };
  loading: boolean;
  canSubmit: boolean;
  onFormDataChange: (field: string, value: string | boolean) => void;
  onPhotoCapture: (img: string) => void;
  onPhotoRetake: () => void;
  onIdPhotoCapture: (img: string) => void;
  onIdPhotoRetake: () => void;
  onVisitActionChange: (action: 'Carga' | 'Descarga' | 'Ninguna') => void;
  onPrev: () => void;
  onSaveStatus: (status: 'active' | 'waiting') => void;
  getInputClass: (valid: boolean | null) => string;
}

defineProps<VisitDetailsStepProps>();
</script>

<template>
  <div class="space-y-4 animate-slideUp">

    <div>
      <label class="block text-[11px] font-semibold text-[color:var(--text-2)] mb-2 uppercase tracking-[0.2em]">
        Área / Departamento a Visitar <span class="text-red-500">*</span>
      </label>
      <select
        aria-label="Área o departamento" :value="formData.target_department"
        @change="onFormDataChange('target_department', ($event.target as HTMLSelectElement).value)"
        :class="`${getInputClass(formData.target_department.trim() ? true : null)} w-full bg-[color:var(--surface-0)]`"
        required
      >
        <option value="">Seleccione un área...</option>
        <option v-for="(dept) in DEPARTMENTS" :key="dept" :value="dept">{{ dept }}</option>

      </select>
    </div>

    <div>
      <label class="block text-[11px] font-semibold text-[color:var(--text-2)] mb-2 uppercase tracking-[0.2em]">
        Persona a Visitar <span class="text-red-500">*</span>
      </label>
      <Input
        type="text"
        placeholder="Ej: Ing. Carlos Machado, Dra. Ana Rodríguez..."
        aria-label="Persona a visitar"
        :value="formData.host_person"
        @update:model-value="onFormDataChange('host_person', $event)"
        :class="getInputClass(formData.host_person.trim() ? true : null)"
        required
      />
    </div>

    <div>
      <label class="block text-[11px] font-semibold text-[color:var(--text-2)] mb-2 uppercase tracking-[0.2em]">
        Actividad de acceso
      </label>
      <select
        aria-label="Actividad de acceso"
        :value="visitAction"
        @change="onVisitActionChange(($event.target as HTMLSelectElement).value as 'Carga' | 'Descarga' | 'Ninguna')"
        :class="`${getInputClass(true)} w-full bg-[color:var(--surface-0)]`"
      >
        <option value="Ninguna">Ninguna</option>
        <option value="Carga">Carga</option>
        <option value="Descarga">Descarga</option>
      </select>
      <p class="mt-1 text-xs text-[color:var(--text-3)]">Seleccione Descarga para el personal que descarga materia prima.</p>
    </div>

    <div>

      <label class="block text-[11px] font-semibold text-[color:var(--text-2)] mb-2 uppercase tracking-[0.2em]">
        Motivo de la Visita <span class="text-red-500">*</span>
      </label>
      <select
        aria-label="Motivo de la visita" :value="formData.reason === 'Otro' || formData.reason.startsWith('Otro: ') ? 'Otro' : formData.reason"
        @change="onFormDataChange('reason', ($event.target as HTMLSelectElement).value)"
        :class="`${getInputClass(formData.reason.trim() ? true : null)} w-full bg-[color:var(--surface-0)]`"
        required
      >
        <option value="">Seleccione un motivo...</option>
        <option v-for="(purpose) in VISIT_PURPOSES" :key="purpose" :value="purpose">{{ purpose }}</option>

      </select>
      <Input v-if="(formData.reason === 'Otro' || formData.reason.startsWith('Otro: '))"
             type="text"
             placeholder="Especifique el motivo (opcional)..."
             aria-label="Otro motivo de visita"
             :value="formData.reason.startsWith('Otro: ') ? formData.reason.slice(6) : ''"
             @update:model-value="onFormDataChange('reason', $event.trim() ? 'Otro: ' + $event : 'Otro')"
             :class="`${getInputClass(true)} w-full mt-2`"
      />

    </div>

    <label :class="`flex items-start gap-3 rounded-lg border p-3 ${formData.consent_accepted ? 'border-[color:var(--accent-0)] bg-[color:var(--surface-2)]' : 'border-red-400 bg-[color:var(--surface-2)]'}`">
      <input
        type="checkbox"
        :checked="formData.consent_accepted"
        @change="onFormDataChange('consent_accepted', ($event.target as HTMLInputElement).checked)"
        class="mt-1 h-4 w-4"
      />
      <span class="text-xs text-[color:var(--text-2)] leading-relaxed">
        Confirmo que el visitante otorgo consentimiento expreso e informado para el tratamiento de datos personales y captura de fotografias segun el aviso de privacidad vigente.
        <span class="text-red-500"> *</span>
      </span>
    </label>

    <div :class="`border-2 rounded-lg p-4 ${formData.photo_url ? 'border-[color:var(--accent-0)] bg-[color:var(--surface-2)]' : 'border-[color:var(--border-1)] bg-[color:var(--surface-2)]'}`">
      <label class="block text-sm font-medium text-[color:var(--text-1)] mb-2 text-center">
        📸 Foto del Rostro <span class="text-xs text-[color:var(--text-3)]">(Opcional)</span>
      </label>
      <PhotoCapture
        @capture="onPhotoCapture"
        @retake="onPhotoRetake"
        :initialImage="formData.photo_url"
      />
    </div>

    <div :class="`border-2 rounded-lg p-4 ${formData.id_photo_url ? 'border-[color:var(--accent-0)] bg-[color:var(--surface-2)]' : 'border-[color:var(--border-1)] bg-[color:var(--surface-2)]'}`">
      <label class="block text-sm font-medium text-[color:var(--text-1)] mb-2 text-center">
        🪪 Foto de Identificación <span class="text-xs text-[color:var(--text-3)]">(Opcional)</span>
      </label>
      <PhotoCapture
        @capture="onIdPhotoCapture"
        @retake="onIdPhotoRetake"
        :initialImage="formData.id_photo_url"
      />
    </div>

    <div class="flex flex-col gap-3 mt-4">
      <div class="flex gap-3">
        <Button
          type="button"
          @click="onPrev"
          class="flex-1 btn-ghost flex items-center justify-center gap-2 text-sm"
        >
          <ArrowLeft :size="16" /> Atrás
        </Button>
        <Button
          type="button"
          @click="onSaveStatus('waiting')"
          :disabled="loading || !canSubmit"
          class="flex-1 rounded border-2 border-[color:var(--accent-0)] text-[color:var(--accent-0)] px-4 py-2 hover:bg-[color:var(--surface-3)] transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex justify-center items-center gap-2 text-sm font-bold tracking-wider"
        >
          <div v-if="loading" class="animate-spin w-4 h-4 border-2 border-current border-t-transparent rounded-full" />
          <template v-else>PONER EN ESPERA</template>
        </Button>
      </div>
      <Button
        type="button"
        @click="onSaveStatus('active')"
        :disabled="loading || !canSubmit"
        class="w-full btn-tech disabled:opacity-50 disabled:cursor-not-allowed flex justify-center items-center gap-2 text-sm"
      >
        <template v-if="loading">
          <div class="animate-spin w-4 h-4 border-2 border-white border-t-transparent rounded-full" />
          Registrando...
        </template>
        <template v-else>
          <Check :size="18" />
          REGISTRAR ENTRADA
        </template>

      </Button>
    </div>
  </div>
</template>
