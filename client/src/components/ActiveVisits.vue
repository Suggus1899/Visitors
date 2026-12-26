<script setup lang="ts">
import VisitorPhoto from './VisitorPhoto.vue';
import Button from './ui/Button.vue';
import { useAuth } from '../composables/useAuth';
import type { Visit } from '../types';
import SkeletonVisitCard from './ui/SkeletonVisitCard.vue';
import { useSoundFeedback } from '../composables/useSoundFeedback';
import toast from '../utils/toast';
import VisitorDetailsModal from './visit/VisitorDetailsModal.vue';
import { sanitizeInput } from '../utils/sanitizer';
import { useCheckOutMutation, useGoIntermittentMutation } from '../composables/useVisitQueries';
import { VisitService } from '../services/api.v1';
import ConfirmDialog from './ui/ConfirmDialog.vue';
import { Clock, Briefcase, User, LogOutIcon, ArrowRightLeft, Car } from 'lucide-vue-next';
import { computed, ref } from 'vue';

import { useVisitClock, formatElapsed } from '../composables/useVisitClock';

const now = useVisitClock();
const { user } = useAuth();
const canOperate = computed(() => ['operador', 'admin', 'root'].includes(user.value?.role || ''));
const { visits, loading = false } = defineProps<{visits: Visit[]; loading?: boolean}>();
const emit = defineEmits<{ checkout: [] }>();
const selectedVisit = ref<Visit | null>(null);
const checkingOut = ref<number | null>(null);
const markingIntermittent = ref<number | null>(null);
const { playCheckout, playError } = useSoundFeedback();
const checkOutMutation = useCheckOutMutation();
const goIntermittentMutation = useGoIntermittentMutation();

// Custom confirmation dialog state
const confirmDialog = ref<{
    isOpen: boolean;
    title: string;
    message: string;
    onConfirm: (notes?: string) => void;
    variant: 'danger' | 'warning' | 'info';
    notesLabel?: string;
}>({ isOpen: false, title: '', message: '', onConfirm: () => {}, variant: 'warning' });

const handleGoIntermittent = async (id: number, visitorName: string) => {
    confirmDialog.value = {
        isOpen: true,
        title: 'Salida Temporal',
        message: `¿Registrar salida temporal de ${visitorName}? La visita quedará en estado intermitente.`,
        variant: 'warning',
        notesLabel: 'Observación (opcional)',
        onConfirm: async (notes?: string) => {
            confirmDialog.value.isOpen = false;
            markingIntermittent.value = id;
            try {
                await goIntermittentMutation.mutateAsync({ id, notes });
                toast.success(`Salida temporal de ${visitorName} registrada`);
                emit('checkout');
            } catch {
                playError();
                toast.error('Error al registrar salida temporal');
            } finally {
                markingIntermittent.value = null;
            }
        }
    };
};

const handleCheckout = async (id: number, visitorName: string) => {
    confirmDialog.value = {
        isOpen: true,
        title: 'Confirmar Salida',
        message: `¿Confirmar salida de ${visitorName}?`,
        variant: 'danger',
        onConfirm: async () => {
            confirmDialog.value.isOpen = false;
            checkingOut.value = id;
            try {
                await checkOutMutation.mutateAsync({ id });
                playCheckout();
                toast.success(`¡Hasta luego, ${visitorName}!`);
                emit('checkout');
            } catch {
                playError();
                toast.error('Error al registrar salida');
            } finally {
                checkingOut.value = null;
            }
        }
    };
};
const getTimeInSite = (checkIn: string) => formatElapsed(now.value - new Date(checkIn).getTime());
const rows = computed(() => visits.map((visit) => {
    const visitorName = visit.Visitor ? `${visit.Visitor.first_name || ''} ${visit.Visitor.last_name || ''}`.trim() : 'Unknown';
    const visitorCompany = visit.Visitor ? visit.Visitor.company : 'Unknown';
    const cedula = visit.Visitor ? visit.Visitor.cedula : '';
    const visitorPhoto = cedula
        ? VisitService.getVisitorPhotoUrl(cedula)
        : (visit.Visitor?.photo_url || null);
    const isMarkingIntermittent = markingIntermittent.value === visit.id;
    const isCheckingOut = checkingOut.value === visit.id;
    const entryTime = visit.entry_time || visit.check_in || visit.check_in_time || '';
    const arrivalTime = visit.arrival_time || '';
    const showBothTimes = arrivalTime && entryTime && arrivalTime !== entryTime;

    const sanitizedName = sanitizeInput(visitorName);
    const sanitizedCompany = sanitizeInput(visitorCompany);
    const sanitizedReason = sanitizeInput(visit.reason || visit.purpose || 'Visita General');
    return { visit, visitorName, cedula, visitorPhoto, isMarkingIntermittent, isCheckingOut, entryTime, arrivalTime, showBothTimes, sanitizedName, sanitizedCompany, sanitizedReason };
}));
</script>

<template>
  <template v-if="loading && !selectedVisit">
    <div class="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
      <SkeletonVisitCard v-for="i in [1, 2, 3]" :key="i" />
    </div>
  </template>
  <template v-else-if="(!visits || visits.length === 0) && !selectedVisit">
    <div class="text-center p-12 panel-tech rounded-2xl border border-dashed border-[color:var(--border-1)]">
      <User class="mx-auto h-12 w-12 text-[color:var(--text-3)]" />
      <p class="mt-2 text-sm font-semibold text-[color:var(--text-1)]">No hay visitas activas</p>
      <p class="mt-1 text-sm text-[color:var(--text-3)]">Registra una entrada nueva para comenzar.</p>
    </div>
  </template>
  <template v-else>
    <div class="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
      <div v-for="{ visit, visitorName, cedula, visitorPhoto, isMarkingIntermittent, isCheckingOut, entryTime, arrivalTime, showBothTimes, sanitizedName, sanitizedCompany, sanitizedReason } in rows" :key="visit.id" tabindex="0" @keydown.enter.self="selectedVisit = visit" @keydown.space.self.prevent="selectedVisit = visit" @click="selectedVisit = visit" class="group panel-tech rounded-2xl transition-all duration-300 overflow-visible border border-[color:var(--border-1)] flex flex-col relative transform hover:-translate-y-1 cursor-pointer hover:shadow-md">
        <div class="p-5 flex items-start space-x-4 flex-grow">
          <div class="relative flex-shrink-0">
            <template v-if="visitorPhoto">
              <VisitorPhoto :src="visitorPhoto" :alt="visitorName" :name="visitorName" class="w-14 h-14 rounded-2xl object-cover shadow-sm bg-[color:var(--surface-0)] border border-[color:var(--border-1)] group-hover:scale-105 transition-transform duration-500" />
            </template>
            <template v-else>
              <div class="w-14 h-14 rounded-2xl bg-[color:var(--surface-2)] flex items-center justify-center text-[color:var(--text-2)] font-bold text-xl shadow-inner border border-[color:var(--border-1)]">{{ visitorName.charAt(0).toUpperCase() }}</div>
            </template>
          </div>
          <div class="flex-1 min-w-0 pt-0.5">
            <div class="flex justify-between items-start">
              <h3 class="text-base font-semibold text-[color:var(--text-1)] pr-2 group-hover:text-[color:var(--accent-0)] transition-colors leading-snug">{{ sanitizedName }}</h3>
              <span class="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-semibold bg-[color:var(--surface-2)] text-[color:var(--accent-0)] border border-[color:var(--border-1)] whitespace-nowrap ml-2">{{ entryTime ? getTimeInSite(entryTime) : '—' }}</span>
            </div>
            <div class="flex items-start text-xs text-[color:var(--text-2)] mt-1 mb-0.5">
              <Briefcase :size="12" class="mr-1.5 opacity-70 mt-0.5 flex-shrink-0" />
              <span class="font-medium leading-normal">{{ sanitizedCompany }}</span>
            </div>
            <div class="flex items-center text-xs text-[color:var(--text-3)] font-mono"> C.I. {{ cedula }}</div>
            <div class="mt-3 flex flex-wrap gap-2">
              <span class="inline-flex items-center px-2 py-1 rounded-md text-[10px] font-semibold bg-[color:var(--surface-2)] text-[color:var(--text-2)] border border-[color:var(--border-1)]">{{ sanitizedReason }}</span>
              <template v-if="visit.intermittent_logs && visit.intermittent_logs.length > 0">
                <span class="inline-flex items-center px-2 py-1 rounded-md text-[10px] font-semibold bg-blue-600/10 text-blue-400 border border-blue-500/30">
                  <ArrowRightLeft :size="10" class="mr-1" />{{ visit.intermittent_logs.length }} {{ visit.intermittent_logs.length === 1 ? 'Intermitencia' : 'Intermitencias' }}
                </span>
              </template>
              <template v-if="visit.vehiclePlate">
                <span class="inline-flex items-center px-2 py-1 rounded-md text-[10px] font-semibold bg-[color:var(--surface-2)] text-[color:var(--text-2)] border border-[color:var(--border-1)]">
                  <Car :size="10" class="mr-1" />{{ visit.vehiclePlate }}
                </span>
              </template>
            </div>
          </div>
        </div>
        <div class="px-4 py-3 border-t border-[color:var(--border-1)] bg-[color:var(--surface-2)]/60 mt-auto">
          <div class="flex items-center justify-between gap-3">
            <div class="flex flex-col gap-0.5">
              <template v-if="showBothTimes">
                <div class="flex items-center text-[color:var(--text-3)] text-xs font-medium whitespace-nowrap">
                  <Clock :size="11" class="mr-1" />
                  <span class="text-[9px] text-[color:var(--text-3)] mr-1 uppercase tracking-wide">Llegada</span>{{ new Date(arrivalTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) }}
                </div>
                <div class="flex items-center text-emerald-400 text-xs font-medium whitespace-nowrap">
                  <Clock :size="11" class="mr-1" />
                  <span class="text-[9px] mr-1 uppercase tracking-wide">Entrada</span>{{ new Date(entryTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) }}
                </div>
              </template>
              <template v-else>
                <div class="flex items-center text-[color:var(--text-3)] text-xs font-medium whitespace-nowrap">
                  <Clock :size="13" class="mr-1.5" />{{ entryTime ? new Date(entryTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '—' }}
                </div>
              </template>
            </div>
            <div class="flex items-center gap-2">
              <template v-if="canOperate">
                <Button @click.stop="handleGoIntermittent(visit.id, visitorName)" :disabled="isMarkingIntermittent || isCheckingOut" title="Salida temporal" class="group/ibtn relative px-2.5 py-2 rounded-lg border border-blue-500/30 text-blue-400 text-[11px] font-semibold hover:bg-blue-600/10 hover:border-blue-500 transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-1.5 whitespace-nowrap">
                  <template v-if="isMarkingIntermittent">
                    <div class="w-3 h-3 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
                  </template>
                  <template v-else>
                    <ArrowRightLeft :size="12" />
                  </template>
                  <span>Temp.</span>
                </Button>
              </template>
              <template v-if="canOperate">
                <Button @click.stop="handleCheckout(visit.id, visitorName)" :disabled="isCheckingOut || isMarkingIntermittent" class="group/btn relative px-3 py-2 rounded-lg bg-red-500/10 border border-red-400/40 text-red-400 text-[11px] font-semibold hover:bg-red-500/20 hover:border-red-400 transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-1.5 whitespace-nowrap">
                  <template v-if="isCheckingOut">
                    <div class="w-3 h-3 border-2 border-red-400 border-t-transparent rounded-full animate-spin" />
                  </template>
                  <template v-else>
                    <LogOutIcon :size="12" />
                  </template>
                  <span>Salir</span>
                </Button>
              </template>
            </div>
          </div>
        </div>
      </div>
    </div>
    <VisitorDetailsModal :visit="selectedVisit" :isOpen="!!selectedVisit" @close="selectedVisit = null" @visitor-updated="emit('checkout')" />
    <ConfirmDialog :isOpen="confirmDialog.isOpen" :title="confirmDialog.title" :message="confirmDialog.message" :variant="confirmDialog.variant" confirmText="Confirmar" cancelText="Cancelar" @confirm="confirmDialog.onConfirm" @cancel="confirmDialog.isOpen = false" :notesLabel="confirmDialog.notesLabel" />
  </template>
</template>
