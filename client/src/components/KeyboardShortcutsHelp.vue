<script setup lang="ts">
import Button from './ui/Button.vue';

defineProps<{
  show: boolean;
}>();

const emit = defineEmits<{
  close: [];
}>();

const shortcuts = [
  { keys: ['Ctrl', 'N'], description: 'Nueva visita (enfocar cédula)' },
  { keys: ['Ctrl', 'K'], description: 'Buscar visitante' },
  { keys: ['/'], description: 'Enfocar búsqueda' },
  { keys: ['Esc'], description: 'Cerrar modal / Limpiar' },
];
</script>

<template>
  <div
    v-if="show"
    class="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center z-50"
    @click="emit('close')"
  >
    <div class="panel-tech rounded-xl shadow-2xl p-6 max-w-md w-full mx-4" @click.stop>
      <h3 class="text-lg font-display uppercase tracking-[0.18em] text-[color:var(--text-1)] mb-4">
        Atajos de Teclado
      </h3>
      <div class="space-y-3">
        <div v-for="(s, i) in shortcuts" :key="i" class="flex items-center justify-between">
          <span class="text-[color:var(--text-2)]">{{ s.description }}</span>
          <div class="flex gap-1">
            <kbd
              v-for="(key, j) in s.keys"
              :key="j"
              class="px-2 py-1 bg-[color:var(--surface-2)] rounded text-sm font-mono text-[color:var(--text-2)] border border-[color:var(--border-1)]"
            >
              {{ key }}
            </kbd>
          </div>
        </div>
      </div>
      <Button class="mt-6 w-full btn-tech" @click="emit('close')">Entendido</Button>
    </div>
  </div>
</template>
