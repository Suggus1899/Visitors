<script setup lang="ts">
import { ref, useId, watch } from 'vue';
import { AlertTriangle } from 'lucide-vue-next';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from './dialog';
import Button from './Button.vue';
import Textarea from './Textarea.vue';

const props = withDefaults(
  defineProps<{
    isOpen: boolean;
    title: string;
    message: string;
    confirmText?: string;
    cancelText?: string;
    variant?: 'danger' | 'warning' | 'info';
    notesLabel?: string;
    notesPlaceholder?: string;
  }>(),
  {
    confirmText: 'Confirmar',
    cancelText: 'Cancelar',
    variant: 'warning',
    notesLabel: undefined,
    notesPlaceholder: 'Escribe un mensaje opcional...',
  },
);

const emit = defineEmits<{
  confirm: [notes?: string];
  cancel: [];
}>();

const notes = ref('');
const notesId = useId();

watch(
  () => props.isOpen,
  open => {
    if (!open) notes.value = '';
  },
);

const colors = {
  danger: 'border-red-400 text-red-400 bg-red-500/10',
  warning: 'border-amber-400 text-amber-400 bg-amber-500/10',
  info: 'border-[color:var(--accent-0)] text-[color:var(--accent-0)] bg-[color:var(--accent-0)]/10',
};

const buttonColors = {
  danger: 'bg-red-500 hover:bg-red-600',
  warning: 'bg-amber-500 hover:bg-amber-600',
  info: 'bg-[color:var(--accent-0)] hover:bg-[color:var(--accent-1)]',
};

function handleConfirm() {
  const trimmed = notes.value.trim();
  emit('confirm', trimmed || undefined);
  notes.value = '';
}

function handleCancel() {
  notes.value = '';
  emit('cancel');
}
</script>

<template>
  <Dialog :open="props.isOpen" @update:open="open => { if (!open) handleCancel(); }">
    <DialogContent class="panel-tech rounded-2xl max-w-md p-0">
      <div :class="['absolute inset-x-0 top-0 h-1 rounded-t-2xl', colors[props.variant].split(' ')[0]]" />

      <div class="p-6">
        <div class="flex items-start gap-4">
          <div :class="['p-3 rounded-full', colors[props.variant]]">
            <AlertTriangle :size="24" />
          </div>
          <div class="flex-1">
            <DialogTitle class="text-lg font-display uppercase tracking-[0.15em] text-[color:var(--text-1)] mb-2">
              {{ props.title }}
            </DialogTitle>
            <DialogDescription class="text-sm text-[color:var(--text-2)] leading-relaxed">
              {{ props.message }}
            </DialogDescription>
          </div>
        </div>

        <div v-if="props.notesLabel !== undefined" class="mt-4">
          <label
            :for="notesId"
            class="block text-xs font-semibold text-[color:var(--text-3)] uppercase tracking-wider mb-1.5"
          >
            {{ props.notesLabel }}
          </label>
          <Textarea
            :id="notesId"
            v-model="notes"
            :placeholder="props.notesPlaceholder"
            :rows="3"
            class="w-full bg-[color:var(--surface-2)] border border-[color:var(--border-1)] rounded-lg px-3 py-2 text-sm text-[color:var(--text-1)] placeholder-[color:var(--text-3)] focus:outline-none focus:border-[color:var(--accent-0)] resize-none transition-colors"
          />
        </div>

        <div class="flex gap-3 mt-6">
          <Button class="flex-1 btn-ghost py-2.5 text-sm font-semibold" @click="handleCancel">
            {{ props.cancelText }}
          </Button>
          <Button
            :class="[
              'flex-1 py-2.5 px-4 rounded-lg text-[#081116] font-semibold text-sm transition-colors',
              buttonColors[props.variant],
            ]"
            @click="handleConfirm"
          >
            {{ props.confirmText }}
          </Button>
        </div>
      </div>
    </DialogContent>
  </Dialog>
</template>
