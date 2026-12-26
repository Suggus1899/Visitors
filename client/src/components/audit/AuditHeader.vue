<script setup lang="ts">
import { computed, unref } from 'vue';
import { useRouter } from 'vue-router';
import { SwitchRoot, SwitchThumb } from 'reka-ui';
import { ArrowLeft, Download, LayoutDashboard, LogOut, RefreshCw, Shield } from 'lucide-vue-next';
import Button from '../ui/Button.vue';
import ThemeToggle from '../ThemeToggle.vue';
import { useAuth } from '../../composables/useAuth';

defineProps<{ autoRefresh: boolean; loading: boolean }>();
const emit = defineEmits<{
  'update:autoRefresh': [value: boolean];
  export: [];
  logout: [];
  refresh: [];
}>();

const router = useRouter();
const { user } = useAuth();
const role = computed(() => unref(user)?.role);

function handleBack() {
  if (role.value === 'admin') router.push('/admin');
  else if (role.value === 'root') router.push('/root');
  else router.push('/');
}
</script>

<template>
  <div class="flex flex-col md:flex-row justify-between items-center panel-tech p-6 rounded-xl gap-4">
    <div>
      <h1 class="text-2xl font-display uppercase tracking-[0.18em] text-[color:var(--text-1)] flex items-center gap-2">
        <Shield class="text-[color:var(--accent-0)]" />
        Dashboard de Auditoría
      </h1>
      <p class="text-[color:var(--text-3)]">Monitorización y rastro de actividades del sistema</p>
    </div>
    <div class="flex gap-3 items-center flex-wrap">
      <Button
        class="btn-ghost px-4 py-2 border border-[color:var(--border-1)] flex items-center gap-2"
        title="Volver al dashboard"
        @click="handleBack"
      >
        <ArrowLeft :size="16" />
        <LayoutDashboard :size="16" />
        <span class="hidden sm:inline text-xs">Dashboard</span>
      </Button>
      <Button class="btn-ghost border border-[color:var(--border-1)] px-3 py-2 text-xs" @click="router.push('/privacy')">
        Privacidad
      </Button>
      <ThemeToggle />
      <div class="flex items-center gap-2 mr-4 bg-[color:var(--surface-2)] rounded-lg px-3 py-2 border border-[color:var(--border-1)]">
        <span class="text-xs text-[color:var(--text-3)] font-medium">Auto-refresh</span>
        <SwitchRoot
          :model-value="autoRefresh"
          aria-label="Actualización automática"
          :class="[
            'flex h-4 w-8 items-center rounded-full p-0.5 transition-colors',
            autoRefresh ? 'bg-[color:var(--accent-0)]' : 'bg-[color:var(--border-1)]',
          ]"
          @update:model-value="(v: boolean) => emit('update:autoRefresh', v)"
        >
          <SwitchThumb
            :class="['h-3 w-3 rounded-full bg-white shadow-sm transition-transform', autoRefresh ? 'translate-x-4' : 'translate-x-0']"
          />
        </SwitchRoot>
      </div>
      <Button aria-label="Exportar auditoría" class="btn-ghost px-4 py-2" @click="emit('export')">
        <Download :size="18" />
        <span class="hidden sm:inline">Exportar</span>
      </Button>
      <Button
        aria-label="Actualizar auditoría"
        :class="['btn-ghost px-4 py-2', loading ? 'opacity-70' : '']"
        :disabled="loading"
        @click="emit('refresh')"
      >
        <RefreshCw :size="18" :class="loading ? 'animate-spin' : ''" />
        <span class="hidden sm:inline">Actualizar</span>
      </Button>
      <Button
        aria-label="Cerrar sesión"
        class="border border-red-400 text-red-300 hover:text-red-200 hover:border-red-300 px-4 py-2 rounded-lg transition-colors font-medium ml-2"
        @click="emit('logout')"
      >
        <LogOut :size="18" />
        <span class="hidden sm:inline">Salir</span>
      </Button>
    </div>
  </div>
</template>
