<script setup lang="ts">
import { computed, ref, useAttrs } from 'vue';
import { cn } from '../../lib/utils';

defineOptions({ inheritAttrs: false });

const props = defineProps<{
  modelValue?: string | number;
  value?: string | number;
  class?: string | (string | false | undefined)[] | Record<string, boolean>;
}>();

const emit = defineEmits<{
  'update:modelValue': [value: string];
}>();

const attrs = useAttrs();
const inputRef = ref<HTMLInputElement | null>(null);

const currentValue = computed(() => (props.modelValue !== undefined ? props.modelValue : props.value ?? ''));

const classes = computed(() =>
  cn(
    'rounded-lg border border-[color:var(--border-1)] bg-[color:var(--surface-0)] px-3 py-2 text-[color:var(--text-1)] placeholder-[color:var(--text-3)] focus:outline-none focus:border-[color:var(--accent-0)] disabled:opacity-50 disabled:cursor-not-allowed',
    props.class,
  ),
);

function onInput(event: Event) {
  const target = event.target as HTMLInputElement;
  emit('update:modelValue', target.value);
}

defineExpose({
  focus: () => inputRef.value?.focus(),
  blur: () => inputRef.value?.blur(),
  el: inputRef,
});
</script>

<template>
  <input
    ref="inputRef"
    v-bind="attrs"
    :value="currentValue"
    :class="classes"
    @input="onInput"
  />
</template>
