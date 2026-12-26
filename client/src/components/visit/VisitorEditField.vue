<script setup lang="ts">
import Input from '../ui/Input.vue';

defineProps<{ label: string; type?: string }>();
const model = defineModel<string>({ required: true });
</script>

<template>
  <label class="flex flex-col gap-0.5">
    <span class="text-[10px] font-semibold text-[color:var(--text-3)] uppercase tracking-[0.18em]">{{ label }}</span>
    <Input v-model="model" :type="type || 'text'" :aria-label="label"
      class="input-tech px-3 py-2 rounded-lg text-sm text-[color:var(--text-1)] border border-[color:var(--border-1)] bg-[color:var(--surface-0)] focus:outline-none focus:ring-2 focus:ring-[color:var(--accent-0)]/20" />
  </label>
</template>
