<script setup lang="ts">
import { computed } from 'vue';
import { Check } from 'lucide-vue-next';

const { currentStep } = defineProps<{ currentStep: number }>();
const steps = ['Identificación', 'Información', 'Extra', 'Visita'];
const progressPercent = computed(() => Math.max(0, Math.min(100, (currentStep - 1) / (steps.length - 1) * 100)));
</script>

<template>
  <div class="mb-6">
    <div class="wizard-progress">
      <div class="wizard-progress-bar" :style="{ width: progressPercent + '%' }" />
    </div>
    <div class="flex justify-between mt-3">
      <div v-for="(step, i) in steps" :key="step" class="flex flex-col items-center" :aria-current="currentStep === i + 1 ? 'step' : undefined">
        <div class="step-indicator" :class="currentStep > i + 1 ? 'step-completed' : currentStep === i + 1 ? 'step-active' : 'step-pending'">
          <Check v-if="currentStep > i + 1" :size="16" />
          <template v-else>{{ i + 1 }}</template>
        </div>
        <span class="text-[11px] uppercase tracking-[0.16em] mt-2" :class="currentStep >= i + 1 ? 'text-[color:var(--text-1)] font-semibold' : 'text-[color:var(--text-3)]'">
          {{ step }}
        </span>
      </div>
    </div>
  </div>
</template>
