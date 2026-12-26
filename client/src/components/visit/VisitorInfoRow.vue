<script setup lang="ts">
import type { Component } from 'vue';

defineProps<{ label: string; value: string; icon?: Component; iconClass?: string }>();
</script>

<template>
  <div class="flex items-start gap-3">
    <div v-if="icon" :class="['mt-0.5 flex-shrink-0', iconClass || 'text-[color:var(--accent-0)]']">
      <component :is="icon" :size="15" />
    </div>
    <div class="flex flex-col gap-0.5">
      <span class="text-[10px] font-semibold text-[color:var(--text-3)] uppercase tracking-[0.18em]">{{ label }}</span>
      <span class="text-sm font-medium text-[color:var(--text-1)]">{{ value }}</span>
    </div>
  </div>
</template>
