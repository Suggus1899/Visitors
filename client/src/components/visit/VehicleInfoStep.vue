<script setup lang="ts">
import { ArrowRight, ArrowLeft, Car } from 'lucide-vue-next';
import Button from '../ui/Button.vue';
import Input from '../ui/Input.vue';

interface VehicleInfoStepProps {
  formData: {
    has_vehicle: boolean;
    vehicle_brand: string;
    vehicle_model: string;
    vehicle_plate: string;
  };
  onFormDataChange: (field: string, value: string | boolean) => void;
  canProceed: boolean;
  onNext: () => void;
  onPrev: () => void;
  getInputClass: (valid: boolean | null) => string;
}

defineProps<VehicleInfoStepProps>();
</script>

<template>
  <div class="space-y-6 animate-slideUp">
    <p role="note" class="rounded-lg border border-[color:var(--border-0)] bg-[color:var(--surface-2)] p-3 text-sm text-[color:var(--text-2)]">
      Cada acompañante debe registrarse por separado, con sus propios datos, consentimiento y visita.
    </p>

    <div class="p-4 rounded-xl border border-[color:var(--border-0)] bg-[color:var(--surface-2)] shadow-sm relative overflow-hidden">
      <div class="flex items-center justify-between mb-4">
        <h3 class="text-[color:var(--text-1)] font-semibold flex items-center gap-2">
          <Car class="text-[color:var(--accent-0)]" :size="18" />
          ¿Ingresa con Vehículo?
        </h3>
        <label class="relative inline-flex items-center cursor-pointer">
          <input
            type="checkbox"
            class="sr-only peer"
            :checked="formData.has_vehicle"
            aria-label="Ingresa con vehículo"
            @change="onFormDataChange('has_vehicle', ($event.target as HTMLInputElement).checked)"
          />
          <div class="w-11 h-6 bg-[color:var(--surface-3)] peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-[color:var(--accent-0)]"></div>
        </label>
      </div>

      <div v-if="formData.has_vehicle" class="space-y-4 pt-2 border-t border-[color:var(--border-0)] animate-fadeIn">
        <div class="grid grid-cols-2 gap-4">
          <div>
            <label class="block text-[11px] font-semibold text-[color:var(--text-2)] mb-2 uppercase tracking-[0.2em]">
              Marca <span class="text-red-500">*</span>
            </label>
            <Input
              type="text"
              :value="formData.vehicle_brand"
              aria-label="Marca del vehículo"
              @update:model-value="onFormDataChange('vehicle_brand', $event)"
              placeholder="Ej: Toyota"
              :class="getInputClass(formData.vehicle_brand.trim().length > 1 ? true : formData.vehicle_brand.length === 0 ? null : false)"
            />
          </div>
          <div>
            <label class="block text-[11px] font-semibold text-[color:var(--text-2)] mb-2 uppercase tracking-[0.2em]">
              Modelo
            </label>
            <Input
              type="text"
              :value="formData.vehicle_model"
              aria-label="Modelo del vehículo"
              @update:model-value="onFormDataChange('vehicle_model', $event)"
              placeholder="Ej: Corolla"
              :class="getInputClass(null)"
            />
          </div>
        </div>
        <div>
          <label class="block text-[11px] font-semibold text-[color:var(--text-2)] mb-2 uppercase tracking-[0.2em]">
            Placa <span class="text-red-500">*</span>
          </label>
          <Input
            type="text"
            :value="formData.vehicle_plate"
            aria-label="Placa del vehículo"
            @update:model-value="onFormDataChange('vehicle_plate', $event.toUpperCase())"
            placeholder="Ej: AB123CD"
            :class="getInputClass(formData.vehicle_plate.trim().length > 3 ? true : formData.vehicle_plate.length === 0 ? null : false)"
          />
        </div>
      </div>

    </div>

    <div class="flex gap-4 pt-4 mt-6 border-t border-[color:var(--border-0)]">
      <Button type="button" @click="onPrev" class="flex-1 btn-ghost flex items-center justify-center gap-2">
        <ArrowLeft :size="16" /> Atrás
      </Button>
      <Button
        type="button"
        @click="onNext"
        :disabled="!canProceed"
        class="flex-1 btn-tech flex justify-center items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
      >
        Continuar <ArrowRight :size="16" />
      </Button>
    </div>
  </div>
</template>
