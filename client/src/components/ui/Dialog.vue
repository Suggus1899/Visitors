<script setup lang="ts">
import { DialogRoot } from 'reka-ui';

const props = defineProps<{
  open: boolean;
}>();

const emit = defineEmits<{
  'update:open': [open: boolean];
}>();
</script>

<template>
  <DialogRoot :open="props.open" @update:open="val => emit('update:open', val)">
    <slot />
  </DialogRoot>
</template>
