<script setup lang="ts">
import AuthenticatedImage from './AuthenticatedImage.vue';
import type { Visit } from '../types';
import SkeletonVisitCard from './ui/SkeletonVisitCard.vue';
import { VisitService } from '../services/api.v1';
import { sanitizeInput } from '../utils/sanitizer';
import { Clock, User, LogOut, Timer, FileText, ArrowRightLeft } from 'lucide-vue-next';
import { computed } from 'vue';

const { visits, loading = false } = defineProps<{visits: Visit[]; loading?: boolean}>();
const fmt = (d: string) =>
    new Date(d).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });

const getDuration = (visit: Visit): string | null => {
    const entry = visit.entry_time || visit.check_in_time || visit.check_in;
    const exit  = visit.exit_time  || visit.check_out_time || visit.check_out;
    if (!entry || !exit) return null;
    const mins = Math.round((new Date(exit).getTime() - new Date(entry).getTime()) / 60000);
    if (mins < 60) return `${mins} min`;
    return `${Math.floor(mins / 60)}h ${mins % 60}m`;
};
const rows = computed(() => visits.map((visit) => {
    const name = sanitizeInput(
    visit.Visitor
        ? `${visit.Visitor.first_name} ${visit.Visitor.last_name}`.trim()
        : visit.visitor_cedula || 'Anonimizado'
);
    const company  = sanitizeInput(visit.Visitor?.company || '');
    const reason   = sanitizeInput(visit.reason || visit.purpose || '');
    const person   = sanitizeInput(visit.personToVisit || visit.person_to_visit || visit.host_person || '');
    const dur      = getDuration(visit);
    const entry    = visit.entry_time || visit.check_in_time || visit.check_in;
    const exit     = visit.exit_time  || visit.check_out_time || visit.check_out;
    const iCount   = visit.intermittent_logs?.length ?? 0;
    const photoUrl = visit.visitor_cedula
    ? VisitService.getVisitorPhotoUrl(visit.visitor_cedula)
    : undefined;
    return { visit, name, company, reason, person, dur, entry, exit, iCount, photoUrl };
}));
</script>

<template>
  <template v-if="loading">
    <div class="space-y-3">
      <SkeletonVisitCard v-for="i in [1, 2, 3]" :key="i" />
    </div>
  </template>
  <template v-else-if="visits.length === 0">
    <div class="flex flex-col items-center justify-center py-16 text-[color:var(--text-3)]">
      <LogOut :size="40" class="mb-3 opacity-25" />
      <p class="font-medium text-sm">Sin salidas recientes</p>
      <p class="text-xs mt-1 opacity-60">Las visitas completadas aparecerán aquí</p>
    </div>
  </template>
  <template v-else>
    <div class="space-y-3">
      <div v-for="{ visit, name, company, reason, person, dur, entry, exit, iCount, photoUrl } in rows" :key="visit.id" class="bg-[color:var(--surface-2)] rounded-xl border border-[color:var(--border-1)] overflow-hidden hover:border-[color:var(--border-0)] transition-colors">
        <div class="h-0.5 w-full bg-rose-500/60" />
        <div class="p-3 flex gap-3">
          <div class="flex-shrink-0">
            <template v-if="photoUrl">
              <AuthenticatedImage :src="photoUrl" :alt="name" class="w-10 h-10 rounded-lg object-cover border border-[color:var(--border-1)]" @error="e => { (e.target as HTMLImageElement).style.display = 'none'; }" />
            </template>
            <template v-else>
              <div class="w-10 h-10 rounded-lg bg-[color:var(--surface-1)] border border-[color:var(--border-1)] flex items-center justify-center">
                <User :size="18" class="text-[color:var(--text-3)]" />
              </div>
            </template>
          </div>
          <div class="flex-1 min-w-0 space-y-1.5">
            <div class="flex items-center justify-between gap-2">
              <p class="text-sm font-semibold text-[color:var(--text-1)] truncate">{{ name }}</p>
              <template v-if="dur">
                <span class="flex items-center gap-1 text-[10px] text-[color:var(--text-3)] bg-[color:var(--surface-1)] px-2 py-0.5 rounded-full border border-[color:var(--border-1)] flex-shrink-0">
                  <Timer :size="10" />{{ dur }}
                </span>
              </template>
            </div>
            <template v-if="company">
              <p class="text-xs text-[color:var(--text-3)] truncate">{{ company }}</p>
            </template>
            <div class="flex flex-wrap gap-2">
              <template v-if="entry">
                <span class="flex items-center gap-1 text-[11px] text-emerald-400 bg-emerald-500/10 border border-emerald-400/20 px-1.5 py-0.5 rounded">
                  <Clock :size="10" /> Entrada:
                  <strong>{{ fmt(entry) }}</strong>
                </span>
              </template>
              <template v-if="exit">
                <span class="flex items-center gap-1 text-[11px] text-rose-400 bg-rose-500/10 border border-rose-400/20 px-1.5 py-0.5 rounded">
                  <LogOut :size="10" /> Salida:
                  <strong>{{ fmt(exit) }}</strong>
                </span>
              </template>
            </div>
            <div class="flex flex-wrap items-center gap-x-3 gap-y-1">
              <template v-if="reason">
                <span class="flex items-center gap-1 text-[11px] text-[color:var(--text-2)]">
                  <FileText :size="10" class="text-[color:var(--text-3)]" />{{ reason }}
                </span>
              </template>
              <template v-if="person">
                <span class="flex items-center gap-1 text-[11px] text-[color:var(--text-2)]">
                  <User :size="10" class="text-[color:var(--text-3)]" />{{ person }}
                </span>
              </template>
              <template v-if="iCount > 0">
                <span class="flex items-center gap-1 text-[10px] text-amber-400 bg-amber-500/10 border border-amber-400/20 px-1.5 py-0.5 rounded">
                  <ArrowRightLeft :size="10" />{{ iCount }} interm.
                </span>
              </template>
            </div>
          </div>
        </div>
      </div>
    </div>
  </template>
</template>
