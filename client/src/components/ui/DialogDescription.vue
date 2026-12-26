<script setup lang="ts">
import { computed } from 'vue';
import { DialogDescription as RekaDialogDescription } from 'reka-ui';
import { cn } from '../../lib/utils';

const props = defineProps<{ class?: string | (string | false | undefined)[] | Record<string, boolean> }>();
const classes = computed(() => cn('text-sm text-[color:var(--text-3)]', props.class));
</script>

<template>
  <RekaDialogDescription :class="classes">
    <slot />
  </RekaDialogDescription>
</template>
