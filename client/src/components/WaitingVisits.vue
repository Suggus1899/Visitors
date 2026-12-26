<script setup lang="ts">
import AuthenticatedImage from './AuthenticatedImage.vue';
import Button from './ui/Button.vue';
import { useAuth } from '../composables/useAuth';
import type { Visit } from '../types';
import toast from '../utils/toast';
import VisitorDetailsModal from './visit/VisitorDetailsModal.vue';
import { sanitizeInput } from '../utils/sanitizer';
import { useAdmitVisitorMutation, useCancelWaitingVisitMutation, useWaitingVisitsQuery, useInvalidateVisitQueries } from '../composables/useVisitQueries';
import { VisitService } from '../services/api.v1';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from './ui/dialog';
import Textarea from './ui/Textarea.vue';
import { Clock, Building2, CheckCircle, Timer, X } from 'lucide-vue-next';
import { computed, ref, watch } from 'vue';

import { useVisitClock, formatElapsed } from '../composables/useVisitClock';

const now = useVisitClock();
const { user } = useAuth();
const canOperate = computed(() => ['operador', 'admin', 'root'].includes(user.value?.role || ''));
const { fallbackPollingMs = false } = defineProps<{ fallbackPollingMs?: number | false }>();
const emit = defineEmits<{ visitAdmitted: [] }>();
const admittingId = ref<number | null>(null);
const selectedVisit = ref<Visit | null>(null);
const cancelVisit = ref<Visit | null>(null);
const cancelReason = ref('');
const cancellingId = ref<number | null>(null);
const invalidateVisitQueries = useInvalidateVisitQueries();
const admitMutation = useAdmitVisitorMutation();
const cancelMutation = useCancelWaitingVisitMutation();
const { data, isLoading: loading, isError } = useWaitingVisitsQuery({refetchInterval: () => fallbackPollingMs});
const visits = computed(() => data.value ?? []);
watch(isError, failed => { if (failed) toast.error('Error al cargar visitas en espera'); }, { immediate: true });
const handleAdmit = async (id: number) => {
    try {
        admittingId.value = id;
        await admitMutation.mutateAsync(id);
        toast.success('Visitante admitido con éxito');
        emit('visitAdmitted');
    } catch {
        toast.error('Error al admitir al visitante');
    } finally {
        admittingId.value = null;
    }
};

const handleCancel = async () => {

    if (!cancelVisit.value || !cancelReason.value.trim()) return;
    try {
        cancellingId.value = cancelVisit.value.id;
        await cancelMutation.mutateAsync({ id: cancelVisit.value.id, reason: cancelReason.value.trim() });
        toast.success('Visita cancelada');
        cancelVisit.value = null;
        cancelReason.value = '';
    } catch (error) {
        const message = (error as { response?: { data?: { error?: { message?: string } } } }).response?.data?.error?.message;
        toast.error(message || 'No se pudo cancelar la visita');
    } finally {
        cancellingId.value = null;
    }
};
const rows = computed(() => visits.value.map((visit) => {
    const visitorName = `${visit.Visitor?.first_name || ''} ${visit.Visitor?.last_name || ''}`.trim();
    const sanitizedName = sanitizeInput(visitorName);
    const sanitizedCompany = sanitizeInput(visit.Visitor?.company || 'Independiente');
    const sanitizedReason = sanitizeInput(visit.reason || visit.purpose || visit.personToVisit || visit.person_to_visit || 'Visita General');
    const cedula = visit.Visitor?.cedula || visit.visitor_cedula || '';
    const photoUrl = cedula ? VisitService.getVisitorPhotoUrl(cedula) : null;
    return { visit, sanitizedName, sanitizedCompany, sanitizedReason, photoUrl };
}));
</script>

<template>
  <template v-if="loading && visits.length === 0 && !cancelVisit && !selectedVisit">
    <div class="panel-tech p-8 rounded-2xl flex flex-col items-center justify-center min-h-[300px]">
      <div class="animate-spin w-10 h-10 border-4 border-[color:var(--accent-0)] border-t-transparent rounded-full mb-4" />
      <p class="text-[color:var(--text-2)] animate-pulse">Cargando visitas en espera...</p>
    </div>
  </template>
  <template v-else-if="visits.length === 0 && !cancelVisit && !selectedVisit">
    <div class="panel-tech p-8 rounded-2xl flex flex-col items-center justify-center min-h-[300px] text-center border-dashed border-2 border-[color:var(--border-1)]">
      <div class="w-16 h-16 bg-[color:var(--surface-1)] rounded-full flex items-center justify-center mb-4">
        <Clock :size="32" class="text-[color:var(--text-3)]" />
      </div>
      <h3 class="text-lg font-bold text-[color:var(--text-1)] mb-1">Sin Visitas en Espera</h3>
      <p class="text-[color:var(--text-2)] text-sm">No hay visitantes aguardando ingreso en este momento.</p>
    </div>
  </template>
  <template v-else>
    <div class="space-y-4">
      <h2 class="text-lg font-display uppercase tracking-[0.2em] mb-4 flex items-center text-[color:var(--text-1)]">
        <Clock class="mr-2 text-[color:var(--status-warning)]" /> Visitas en Espera
        <span class="ml-2 text-xs font-semibold text-[color:var(--text-3)]"> ({{ visits.length }}) </span>
      </h2>
      <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div v-for="{ visit, sanitizedName, sanitizedCompany, sanitizedReason, photoUrl } in rows" :key="visit.id" tabindex="0" @keydown.enter.self="selectedVisit = visit" @keydown.space.self.prevent="selectedVisit = visit" @click="selectedVisit = visit" class="panel-tech p-5 rounded-xl border border-[color:var(--border-1)] bg-[color:var(--surface-1)] flex flex-col relative overflow-hidden group hover:border-[color:var(--status-warning)] transition-colors cursor-pointer hover:shadow-md">
          <div class="absolute top-0 right-0 w-16 h-16 bg-gradient-to-bl from-[color:var(--status-warning)]/20 to-transparent -z-10" />
          <div class="flex justify-between items-start mb-4">
            <div class="flex gap-3">
              <template v-if="photoUrl">
                <AuthenticatedImage :src="photoUrl" alt="Foto" class="w-12 h-12 rounded-lg object-cover border border-[color:var(--border-1)]" @error="(e) => { (e.target as HTMLImageElement).style.display = 'none'; }" />
              </template>
              <template v-else>
                <div class="w-12 h-12 rounded-lg bg-[color:var(--surface-2)] border border-[color:var(--border-1)] flex items-center justify-center">
                  <Clock class="text-[color:var(--text-3)]" :size="20" />
                </div>
              </template>
              <div>
                <h3 class="font-bold text-[color:var(--text-1)] line-clamp-1">{{ sanitizedName }}</h3>
                <p class="text-xs text-[color:var(--text-2)] font-mono">{{ visit.visitor_cedula }}</p>
                <p class="text-xs text-[color:var(--text-2)] flex items-center mt-1">
                  <Building2 :size="12" class="mr-1" />{{ sanitizedCompany }}
                </p>
                <p class="text-xs text-[color:var(--status-warning)] flex items-center mt-1.5 font-semibold">
                  <Timer :size="12" class="mr-1 animate-pulse" /> Esperando: {{ formatElapsed(now - new Date(visit.check_in_time || visit.check_in || now).getTime()) }}
                </p>
              </div>
            </div>
          </div>
          <div class="mt-auto space-y-3">
            <div class="text-sm bg-[color:var(--surface-0)] p-2 rounded border border-[color:var(--border-1)]">
              <span class="text-[color:var(--text-3)] text-xs uppercase tracking-wider block mb-1">Motivo / Visita a:</span>
              <span class="text-[color:var(--text-1)] font-medium block truncate">{{ sanitizedReason }}</span>
            </div>
            <template v-if="canOperate">
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <Button @click.stop="void handleAdmit(visit.id);" :disabled="admittingId === visit.id || cancellingId === visit.id" class="w-full btn-tech !bg-[color:var(--status-success)]/10 !text-[color:var(--status-success)] !border-[color:var(--status-success)]/50 hover:!bg-[color:var(--status-success)]/20 flex justify-center items-center gap-2 z-10 relative">
                  <template v-if="admittingId === visit.id">
                    <div class="animate-spin w-4 h-4 border-2 border-[color:var(--status-success)] border-t-transparent rounded-full" />
                  </template>
                  <template v-else>
                    <CheckCircle :size="18" />ADMITIR ENTRADA
                  </template>
                </Button>
                <Button @click.stop="cancelVisit = visit; cancelReason = '';" :disabled="admittingId === visit.id || cancellingId === visit.id" class="w-full border border-red-400/50 text-red-300 hover:bg-red-400/10 flex justify-center items-center gap-2 z-10 relative">
                  <X :size="16" /> CANCELAR VISITA
                </Button>
              </div>
            </template>
          </div>
        </div>
      </div>
      <VisitorDetailsModal :visit="selectedVisit" :isOpen="!!selectedVisit" @close="selectedVisit = null" @visitor-updated="invalidateVisitQueries" />
      <Dialog :open="!!cancelVisit" @update:open="open => { if (!open) { cancelVisit = null; cancelReason = ''; } }">
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Cancelar visita en espera</DialogTitle>
            <DialogDescription>Indica el motivo. La operación se registrará en la auditoría y no contará como admisión.</DialogDescription>
          </DialogHeader>
          <form class="mt-5 space-y-4" @submit.prevent="handleCancel">
            <label for="waiting-visit-cancel-reason" class="block text-sm font-medium">Motivo de cancelación</label>
            <Textarea id="waiting-visit-cancel-reason" aria-label="Motivo de cancelación" v-model="cancelReason" :maxlength="1000" required :rows="4" />
            <DialogFooter>
              <Button type="button" variant="ghost" @click="cancelVisit = null" :disabled="cancellingId !== null">Volver</Button>
              <Button type="submit" :disabled="!cancelReason.trim() || cancellingId !== null" class="border border-red-400 bg-red-500/10 text-red-200">{{ cancellingId !== null ? 'Cancelando…' : 'Confirmar cancelación' }}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  </template>
</template>
