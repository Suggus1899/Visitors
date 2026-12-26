<script setup lang="ts">
import { computed } from 'vue';
import { cn } from '../../lib/utils';

type ButtonVariant = 'default' | 'destructive' | 'outline' | 'secondary' | 'ghost' | 'link';
type ButtonSize = 'default' | 'sm' | 'lg' | 'icon';

const props = withDefaults(
  defineProps<{
    variant?: ButtonVariant;
    size?: ButtonSize;
    type?: 'button' | 'submit' | 'reset';
    disabled?: boolean;
    fullWidth?: boolean;
    class?: string | (string | false | undefined)[] | Record<string, boolean>;
  }>(),
  {
    variant: 'ghost',
    size: undefined,
    type: 'button',
    disabled: false,
    fullWidth: false,
    class: undefined,
  },
);

const variantClasses: Record<ButtonVariant, string> = {
  default: 'bg-[color:var(--accent-0)] text-white hover:bg-[color:var(--accent-2)]',
  destructive: 'bg-red-600 text-white hover:bg-red-700',
  outline: 'border border-[color:var(--border-1)] bg-transparent hover:bg-[color:var(--surface-2)]',
  secondary: 'bg-[color:var(--surface-2)] text-[color:var(--text-1)] hover:opacity-90',
  ghost: 'bg-transparent',
  link: 'bg-transparent underline-offset-4 hover:underline',
};

const sizeClasses: Record<ButtonSize, string> = {
  default: 'px-4 py-2 text-sm rounded-lg',
  sm: 'px-3 py-1.5 text-xs rounded-md',
  lg: 'px-6 py-3 text-base rounded-xl',
  icon: 'p-2 rounded-lg',
};

const classes = computed(() =>
  cn(
    'inline-flex items-center justify-center transition-colors disabled:opacity-50 disabled:cursor-not-allowed',
    variantClasses[props.variant],
    props.size ? sizeClasses[props.size] : '',
    props.fullWidth ? 'w-full' : '',
    props.class,
  ),
);
</script>

<template>
  <button :type="props.type" :disabled="props.disabled" :class="classes">
    <slot />
  </button>
</template>
