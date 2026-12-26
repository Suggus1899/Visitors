<script setup lang="ts">
import { useRouter } from 'vue-router';
import { LogOut, Shield } from 'lucide-vue-next';
import Button from '../ui/Button.vue';
import type { User } from '../../types';

defineProps<{ user: User | null }>();
const emit = defineEmits<{ logout: [] }>();
const router = useRouter();
</script>

<template>
  <header class="bg-[color:var(--surface-1)] border-b border-[color:var(--border-1)] p-4">
    <div class="max-w-7xl mx-auto flex justify-between items-center">
      <div class="flex items-center gap-3">
        <Shield class="w-8 h-8 text-[color:var(--accent-0)]" />
        <div>
          <h1 class="text-xl font-bold text-[color:var(--text-1)]">Super Admin Panel</h1>
          <p class="text-sm text-[color:var(--text-3)]">Gestión completa del sistema</p>
        </div>
      </div>
      <div class="flex items-center gap-4">
        <span class="text-sm text-[color:var(--text-2)]">{{ user?.username }} ({{ user?.role }})</span>
        <Button class="btn-ghost border border-[color:var(--border-1)] px-3 py-1.5 text-xs" @click="router.push('/privacy')">Privacidad</Button>
        <Button class="btn-ghost flex items-center gap-2" @click="emit('logout')">
          <LogOut class="w-4 h-4" />
          Salir
        </Button>
      </div>
    </div>
  </header>
</template>
