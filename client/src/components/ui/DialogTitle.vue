<script setup lang="ts">
import { computed } from 'vue';
import { DialogTitle as RekaDialogTitle } from 'reka-ui';
import { cn } from '../../lib/utils';

const props = defineProps<{ class?: string | (string | false | undefined)[] | Record<string, boolean> }>();
const classes = computed(() => cn('text-lg font-semibold leading-tight', props.class));
</script>

<template>
  <RekaDialogTitle :class="classes">
    <slot />
  </RekaDialogTitle>
</template>
