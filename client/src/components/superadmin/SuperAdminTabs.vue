<script setup lang="ts">
import { Activity, RefreshCw, Users } from 'lucide-vue-next';
import Button from '../ui/Button.vue';

defineProps<{ loading: boolean }>();
const activeTab = defineModel<'users' | 'audit'>('activeTab', { required: true });
const emit = defineEmits<{ reload: [] }>();

const tabClass = (active: boolean) => [
  'flex items-center gap-2 px-4 py-2 rounded-lg font-medium transition-colors',
  active
    ? 'bg-[color:var(--accent-0)] text-white'
    : 'bg-[color:var(--surface-1)] text-[color:var(--text-2)] hover:bg-[color:var(--surface-2)]',
];
</script>

<template>
  <div class="flex gap-2 mb-6">
    <Button :class="tabClass(activeTab === 'users')" @click="activeTab = 'users'">
      <Users class="w-4 h-4" />
      Usuarios
    </Button>
    <Button :class="tabClass(activeTab === 'audit')" @click="activeTab = 'audit'">
      <Activity class="w-4 h-4" />
      Logs de Auditoría
    </Button>
    <Button class="btn-ghost ml-auto flex items-center gap-2" :disabled="loading" @click="emit('reload')">
      <RefreshCw :class="['w-4 h-4', loading ? 'animate-spin' : '']" />
      Actualizar
    </Button>
  </div>
</template>
