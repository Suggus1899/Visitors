<script setup lang="ts">
import VisitorPhoto from './VisitorPhoto.vue';
import Button from './ui/Button.vue';
import { useAuth } from '../composables/useAuth';
import type { IntermittentVisit, IntermittentLog } from '../types';
import SkeletonVisitCard from './ui/SkeletonVisitCard.vue';
import { useReactivateVisitMutation } from '../composables/useVisitQueries';
import { VisitService } from '../services/api.v1';
import { sanitizeInput } from '../utils/sanitizer';
import toast from '../utils/toast';
import IntermittentAccessLog from './IntermittentAccessLog.vue';
import ConfirmDialog from './ui/ConfirmDialog.vue';
import { LogIn, Clock, Briefcase, ChevronDown, ChevronUp, User } from 'lucide-vue-next';
import { computed, ref } from 'vue';

import { useVisitClock, formatElapsed } from '../composables/useVisitClock';

const now = useVisitClock();
const { user } = useAuth();
const canOperate = computed(() => ['operador', 'admin', 'root'].includes(user.value?.role || ''));
const { visits, loading = false } = defineProps<{visits: IntermittentVisit[]; loading?: boolean}>();
const emit = defineEmits<{ reactivated: [] }>();
const reactivating = ref<number | null>(null);
const expandedId = ref<number | null>(null);
const reactivateMutation = useReactivateVisitMutation();

const confirmDialog = ref<{
    isOpen: boolean;
    title: string;
    message: string;
    onConfirm: () => void;
    variant: 'danger' | 'warning' | 'info';
}>({ isOpen: false, title: '', message: '', onConfirm: () => {}, variant: 'info' });

const handleReactivate = (id: number, visitorName: string) => {
    confirmDialog.value = {
        isOpen: true,
        title: 'Confirmar Reingreso',
        message: `¿Confirmar reingreso de ${visitorName}?`,
        variant: 'info',
        onConfirm: async () => {
            confirmDialog.value.isOpen = false;
            reactivating.value = id;
            try {
                await reactivateMutation.mutateAsync(id);
                toast.success(`¡Bienvenido de vuelta, ${visitorName}!`);
                emit('reactivated');
            } catch {
                toast.error('Error al registrar reingreso');
            } finally {
                reactivating.value = null;
            }
        }
    };
};
const rows = computed(() => visits.map((visit) => {
    const visitorName = sanitizeInput(visit.visitorName || 'Visitante');
    const company = sanitizeInput(visit.company || 'Sin empresa');
    const purpose = sanitizeInput(visit.purpose || 'Visita');
    const isReactivating = reactivating.value === visit.id;
    const isExpanded = expandedId.value === visit.id;
    const photoUrl = visit.visitorCedula
        ? VisitService.getVisitorPhotoUrl(visit.visitorCedula)
        : undefined;
    const adaptedLogs: IntermittentLog[] = visit.intervals.map((interval, idx) => ({
        id: interval.id ?? idx,
        visit_id: visit.id,
        check_out: interval.exitTime,
        re_entry: interval.reentryTime ?? null,
        notes: interval.notes ?? null
    }));
    return { visit, visitorName, company, purpose, isReactivating, isExpanded, photoUrl, adaptedLogs };
}));
</script>

<template>
  <template v-if="loading">
    <div class="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
      <SkeletonVisitCard v-for="i in [1, 2, 3]" :key="i" />
    </div>
  </template>
  <template v-else-if="!visits || visits.length === 0">
    <div class="text-center p-12 panel-tech rounded-2xl border border-dashed border-[color:var(--border-1)]">
      <User class="mx-auto h-12 w-12 text-[color:var(--text-3)]" />
      <p class="mt-2 text-sm font-semibold text-[color:var(--text-1)]">Sin visitas en intermitencia</p>
      <p class="mt-1 text-sm text-[color:var(--text-3)]">Los visitantes con salida temporal aparecen aquí.</p>
    </div>
  </template>
  <template v-else>
    <div class="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
      <div v-for="{ visit, visitorName, company, purpose, isReactivating, isExpanded, photoUrl, adaptedLogs } in rows" :key="visit.id" class="group panel-tech rounded-2xl transition-all duration-300 overflow-visible border border-blue-600/30 flex flex-col relative transform hover:-translate-y-1 hover:shadow-md">
        <div class="p-5 flex items-start space-x-4 flex-grow">
          <div class="relative flex-shrink-0">
            <template v-if="photoUrl">
              <VisitorPhoto :src="photoUrl" :alt="visitorName" :name="visitorName" class="w-14 h-14 rounded-2xl object-cover shadow-sm bg-[color:var(--surface-0)] border border-blue-500/30 group-hover:scale-105 transition-transform duration-500" />
            </template>
            <template v-else>
              <div class="w-14 h-14 rounded-2xl bg-[color:var(--surface-2)] flex items-center justify-center text-[color:var(--text-2)] font-bold text-xl shadow-inner border border-blue-500/30">{{ visitorName.charAt(0).toUpperCase() }}</div>
            </template>
            <span class="absolute -top-1 -right-1 w-3 h-3 rounded-full bg-blue-500 animate-pulse border-2 border-[color:var(--bg-0)]" />
          </div>
          <div class="flex-1 min-w-0">
            <div class="flex items-start justify-between gap-2">
              <h3 class="text-base font-semibold text-[color:var(--text-1)] group-hover:text-blue-400 transition-colors leading-tight">{{ visitorName }}</h3>
              <span class="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-semibold bg-blue-600/10 text-blue-400 border border-blue-500/50 whitespace-nowrap flex-shrink-0">
                <Clock :size="10" />{{ formatElapsed(now - new Date(visit.lastExitTime || now).getTime()) }} fuera
              </span>
            </div>
            <div class="mt-1 space-y-0.5">
              <div class="flex items-center text-xs text-[color:var(--text-2)]">
                <Briefcase :size="12" class="mr-1.5 opacity-70 flex-shrink-0" />
                <span class="font-medium truncate">{{ company }}</span>
              </div>
              <div class="flex items-center text-xs text-[color:var(--text-3)] font-mono"> C.I. {{ visit.visitorCedula }}</div>
            </div>
            <div class="mt-2">
              <span class="inline-flex items-center px-2 py-1 rounded-md text-[10px] font-semibold bg-[color:var(--surface-2)] text-[color:var(--text-2)] border border-[color:var(--border-1)]">{{ purpose }}</span>
            </div>
          </div>
        </div>
        <div class="px-4 py-3 border-t border-blue-600/20 bg-blue-600/5 mt-auto">
          <div class="flex items-center justify-between">
            <div class="flex items-center gap-2">
              <div class="flex items-center text-[color:var(--text-3)] text-xs font-medium">
                <Clock :size="13" class="mr-1.5 flex-shrink-0" />
                <span class="whitespace-nowrap">Salió: {{ new Date(visit.lastExitTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) }}</span>
              </div>
              <Button :aria-expanded="isExpanded" aria-label="Registro de accesos intermitentes" @click="expandedId = isExpanded ? null : visit.id" class="flex items-center gap-0.5 text-[10px] text-[color:var(--text-3)] hover:text-blue-400 transition-colors px-1 py-0.5 rounded hover:bg-blue-600/10">
                <template v-if="isExpanded">
                  <ChevronUp :size="12" />
                </template>
                <template v-else>
                  <ChevronDown :size="12" />
                </template>
                <span class="font-medium">{{ visit.intervals.length }}</span>
              </Button>
            </div>
            <template v-if="canOperate">
              <Button @click="handleReactivate(visit.id, visitorName)" :disabled="isReactivating" class="group/rbtn relative px-3 py-1.5 rounded-lg border border-emerald-500/50 text-emerald-300 text-[11px] font-semibold hover:border-emerald-400 hover:bg-emerald-500/10 transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-1.5 flex-shrink-0">
                <template v-if="isReactivating">
                  <div class="w-3 h-3 border-2 border-emerald-400 border-t-transparent rounded-full animate-spin" />
                </template>
                <template v-else>
                  <LogIn :size="12" />
                </template>
                <span>REGRESÓ</span>
              </Button>
            </template>
          </div>
          <template v-if="isExpanded">
            <div class="mt-3 pt-3 border-t border-blue-600/20">
              <IntermittentAccessLog :logs="adaptedLogs" />
            </div>
          </template>
        </div>
      </div>
    </div>
    <ConfirmDialog :isOpen="confirmDialog.isOpen" :title="confirmDialog.title" :message="confirmDialog.message" :variant="confirmDialog.variant" confirmText="Confirmar" cancelText="Cancelar" @confirm="confirmDialog.onConfirm" @cancel="confirmDialog.isOpen = false" />
  </template>
</template>
