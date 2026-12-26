<script setup lang="ts">
import { computed, useAttrs } from 'vue';
import { DialogClose, DialogContent as RekaDialogContent, DialogOverlay, DialogPortal } from 'reka-ui';
import { X } from 'lucide-vue-next';
import { cn } from '../../lib/utils';

defineOptions({ inheritAttrs: false });

const props = withDefaults(
  defineProps<{
    showCloseButton?: boolean;
    preventDismiss?: boolean;
    class?: string | (string | false | undefined)[] | Record<string, boolean>;
  }>(),
  {
    showCloseButton: true,
    preventDismiss: false,
    class: undefined,
  },
);

const attrs = useAttrs();

const contentClasses = computed(() =>
  cn(
    'fixed left-1/2 top-1/2 z-50 -translate-x-1/2 -translate-y-1/2 max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-xl border border-[color:var(--border-1)] bg-[color:var(--surface-1)] p-6 text-[color:var(--text-1)] shadow-xl focus:outline-none',
    props.class,
  ),
);

function handleDismiss(event: Event) {
  if (props.preventDismiss) {
    event.preventDefault();
  }
}
</script>

<template>
  <DialogPortal>
    <DialogOverlay class="fixed inset-0 z-50 bg-black/65 backdrop-blur-[1px]" />
    <RekaDialogContent
      v-bind="attrs"
      :class="contentClasses"
      @escape-key-down="handleDismiss"
      @pointer-down-outside="handleDismiss"
      @interact-outside="handleDismiss"
    >
      <slot />
      <DialogClose
        v-if="props.showCloseButton"
        aria-label="Cerrar"
        class="absolute right-3 top-3 rounded-md p-2 text-[color:var(--text-3)] hover:bg-[color:var(--surface-2)] hover:text-[color:var(--text-1)]"
      >
        <X :size="16" />
      </DialogClose>
    </RekaDialogContent>
  </DialogPortal>
</template>
