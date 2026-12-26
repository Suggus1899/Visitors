<script setup lang="ts">
import { computed } from 'vue';

const props = withDefaults(
  defineProps<{
    class?: string | (string | false | undefined)[] | Record<string, boolean>;
    variant?: 'text' | 'circular' | 'rectangular';
    width?: string | number;
    height?: string | number;
  }>(),
  {
    class: '',
    variant: 'rectangular',
    width: undefined,
    height: undefined,
  },
);

const variantClasses = {
  text: 'rounded',
  circular: 'rounded-full',
  rectangular: 'rounded-lg',
};

const toCssSize = (v: string | number | undefined, fallback: string) =>
  v === undefined ? fallback : typeof v === 'number' ? `${v}px` : v;

const style = computed(() => ({
  width: toCssSize(props.width, '100%'),
  height: toCssSize(props.height, props.variant === 'text' ? '1rem' : '100%'),
}));
</script>

<template>
  <div :class="['animate-pulse bg-[color:var(--surface-2)]', variantClasses[props.variant], props.class]" :style="style" />
</template>
