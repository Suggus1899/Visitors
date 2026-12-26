<script setup lang="ts">
import Textarea from './ui/Textarea.vue';
import Dialog from './ui/Dialog.vue';
import DialogContent from './ui/DialogContent.vue';
import DialogTitle from './ui/DialogTitle.vue';
import DialogDescription from './ui/DialogDescription.vue';
import Input from './ui/Input.vue';
import Button from './ui/Button.vue';
import {
  useAllVisitorsQuery,
  useUpdateVisitorMutation,
  useRecentVisitsQuery,
} from '../composables/useVisitQueries';
import { Ban, CheckCircle, Search, ChevronLeft, ChevronRight, Shield } from 'lucide-vue-next';
import { useAuth } from '../composables/useAuth';
import toast from '../utils/toast';
import VisitorDetailsModal from './visit/VisitorDetailsModal.vue';
import { API_URL } from '../config/env';
import { Visit, Visitor } from '../types';
import RecentVisits from './RecentVisits.vue';
import { ref, computed, watch } from 'vue';
const expanded = ref(false);
const { data: recent, isFetching } = useRecentVisitsQuery();
const recentVisits = computed(() => recent.value ?? []);
const shown = computed(() => (expanded.value ? recentVisits.value : recentVisits.value.slice(0, 3)));
const { user } = useAuth();
const canBlock = computed(() => ['admin', 'root'].includes(user.value?.role || ''));
const editPassword = ref('');
const page = ref(1);
const companyFilter = ref('');
const cedulaFilter = ref('');
const debouncedSearch = ref('');
// The API rejects searches under three characters; a partial cédula (e.g. 5 of 8 digits) is enough.

const editingVisitor = ref<{ cedula: string; observations: string; isBlocked: boolean } | null>(null);
const selectedVisitor = ref<Visitor | null>(null);
// Stable while the same visitor is open: the modal resets edit mode whenever `visit` changes,
// and live visit events re-render this list at any moment.
const selectedVisit = computed(() =>
  selectedVisitor.value
    ? ({
        id: 0,
        visitor_cedula: selectedVisitor.value.cedula,
        reason: 'Perfil de Visitante (Histórico)',
        status: selectedVisitor.value.isBlocked ? 'completed' : 'active',
        Visitor: {
          ...selectedVisitor.value,
          photo_url: selectedVisitor.value.cedula
            ? `${API_URL}/visitors/${encodeURIComponent(selectedVisitor.value.cedula)}/photo?t=${Date.now()}`
            : undefined,
          id_photo_url: selectedVisitor.value.cedula
            ? `${API_URL}/visitors/${encodeURIComponent(selectedVisitor.value.cedula)}/id-photo?t=${Date.now()}`
            : undefined,
        },
      } as Visit)
    : null,
);
const limit = 20;

watch(cedulaFilter, (value, _, onCleanup) => {
  const timer = setTimeout(() => {
    debouncedSearch.value = value.length >= 3 ? value : '';
  }, 300);
  onCleanup(() => clearTimeout(timer));
});
const { data, isLoading, isError, refetch } = useAllVisitorsQuery(
  page,
  limit,
  () => companyFilter.value || undefined,
  () => debouncedSearch.value || undefined,
);
const { mutateAsync, isPending } = useUpdateVisitorMutation();
const visitors = computed(() => data.value?.visitors || []);
const total = computed(() => data.value?.total || 0);
const totalPages = computed(() => Math.ceil(total.value / limit));
function handleToggleBlock(cedula: string, currentStatus: boolean) {
  editPassword.value = '';
  editingVisitor.value = { cedula, observations: '', isBlocked: !currentStatus };
}
function cancelBlock() {
  editingVisitor.value = null;
  editPassword.value = '';
}
async function handleBlockWithReason() {
  if (!editingVisitor.value || isPending.value) return;
  const { cedula, observations, isBlocked } = editingVisitor.value;
  try {
    await mutateAsync({ cedula, data: { editPassword: editPassword.value, isBlocked, observations } });
    toast.success(isBlocked ? 'Visitante bloqueado' : 'Visitante desbloqueado');
    editPassword.value = '';
    editingVisitor.value = null;
    refetch();
  } catch {
    toast.error('Error al bloquear visitante');
  }
}
async function visitorUpdated() {
  const { data } = await refetch();
  const updated = data?.visitors.find((v) => v.id === selectedVisitor.value?.id);
  if (updated) selectedVisitor.value = updated;
}
</script>

<template>
  <div v-if="isLoading" class="panel-tech p-6 rounded-2xl">
    <div class="flex items-center justify-center py-12">
      <div
        class="animate-spin w-8 h-8 border-4 border-[color:var(--accent-0)] border-t-transparent rounded-full"
      />
    </div>
  </div>
  <div v-else class="panel-tech p-6 rounded-2xl">
    <div class="absolute inset-x-0 top-0 h-1 bg-[color:var(--accent-0)]" />

    <div class="flex items-center gap-3 mb-6">
      <Shield class="w-6 h-6 text-[color:var(--accent-0)]" />
      <h2 class="text-lg font-display uppercase tracking-[0.2em] text-[color:var(--text-1)]">
        Administración de Visitantes
      </h2>
    </div>

    <template v-if="isError"
      ><p role="alert" class="mb-4 text-red-400">
        No se pudieron cargar los visitantes. Pulsa Actualizar para volver a intentarlo.
      </p></template
    >
    <div
      v-if="recentVisits.length || isFetching"
      class="mb-6 bg-[color:var(--surface-1)] border border-[color:var(--border-1)] rounded-xl overflow-hidden"
    >
      <div
        class="flex items-center justify-between px-4 py-2.5 border-b border-[color:var(--border-1)] bg-[color:var(--surface-2)]"
      >
        <span class="text-xs font-semibold uppercase tracking-widest text-rose-400 flex items-center gap-2">
          <span class="w-1.5 h-1.5 rounded-full bg-rose-400 inline-block" />
          Últimas Salidas
          <template v-if="recentVisits.length > 0"
            ><span
              class="text-[10px] bg-rose-500/20 text-rose-300 border border-rose-400/20 px-1.5 py-0.5 rounded-full"
            >
              {{ recentVisits.length }}
            </span></template
          >
        </span>
        <template v-if="recentVisits.length > 3"
          ><Button
            @click="expanded = !expanded"
            class="text-[11px] text-[color:var(--text-3)] hover:text-[color:var(--text-1)] transition"
          >
            {{ expanded ? 'Ver menos ↑' : `Ver todos (${recentVisits.length}) ↓` }}
          </Button></template
        >
      </div>
      <div class="p-3">
        <RecentVisits :visits="shown" :loading="isFetching && recentVisits.length === 0" />
      </div>
    </div>

    <div class="mb-4 flex gap-2 flex-wrap">
      <div class="relative flex-1 min-w-[160px]">
        <Search class="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[color:var(--text-3)]" />
        <Input
          type="text"
          placeholder="Filtrar por empresa..."
          aria-label="Filtrar visitantes por empresa"
          :value="companyFilter"
          @update:model-value="
            (e) => {
              companyFilter = e;
              page = 1;
            }
          "
          class="input-tech w-full pl-10"
        />
      </div>
      <div class="relative min-w-[160px]">
        <Search class="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[color:var(--text-3)]" />
        <Input
          type="text"
          inputMode="numeric"
          :maxLength="9"
          placeholder="Cédula (parcial, mín. 3 dígitos)"
          aria-label="Buscar visitantes por cédula, completa o parcial"
          :value="cedulaFilter"
          @update:model-value="
            (e) => {
              cedulaFilter = e.replace(/\D/g, '');
              page = 1;
            }
          "
          class="input-tech w-full pl-10"
        />
      </div>
      <Button @click="refetch()" class="btn-ghost px-4 py-2 text-sm"> Actualizar </Button>
    </div>

    <div class="flex gap-4 mb-4 text-sm">
      <span class="text-[color:var(--text-2)]">
        Total: <strong class="text-[color:var(--text-1)]">{{ total }}</strong>
      </span>
      <span class="text-[color:var(--text-2)]">
        Bloqueados: <strong class="text-red-400">{{ visitors.filter((v) => v.isBlocked).length }}</strong>
      </span>
    </div>

    <div class="overflow-x-auto">
      <table class="w-full text-sm">
        <thead>
          <tr class="border-b border-[color:var(--border-1)]">
            <th class="text-left py-3 px-2 text-[color:var(--text-2)] font-semibold">Cédula</th>
            <th class="text-left py-3 px-2 text-[color:var(--text-2)] font-semibold">Nombre</th>
            <th class="text-left py-3 px-2 text-[color:var(--text-2)] font-semibold">Empresa</th>
            <th class="text-left py-3 px-2 text-[color:var(--text-2)] font-semibold">Estado</th>
            <th class="text-left py-3 px-2 text-[color:var(--text-2)] font-semibold">Acciones</th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="visitor in visitors"
            :key="visitor.id"
            @click="selectedVisitor = visitor"
            :class="`border-b border-[color:var(--border-1)] hover:bg-[color:var(--surface-2)] cursor-pointer transition-colors ${
              visitor.isBlocked ? 'bg-red-500/5' : ''
            }`"
          >
            <td class="py-3 px-2 font-mono text-[color:var(--text-2)]">
              {{ visitor.cedula }}
            </td>
            <td class="py-3 px-2 text-[color:var(--text-1)]">{{ visitor.first_name }} {{ visitor.last_name }}</td>
            <td class="py-3 px-2 text-[color:var(--text-2)]">
              {{ visitor.company }}
            </td>
            <td class="py-3 px-2">
              <template v-if="visitor.isBlocked"
                ><span
                  class="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-semibold bg-red-500/10 text-red-400 border border-red-500/30"
                >
                  <Ban :size="12" /> Bloqueado
                </span></template
              ><template v-else
                ><span
                  class="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-semibold bg-emerald-500/10 text-emerald-400 border border-emerald-500/30"
                >
                  <CheckCircle :size="12" /> Activo
                </span></template
              >
            </td>
            <td class="py-3 px-2">
              <div class="flex gap-2">
                <template v-if="canBlock"
                  ><Button
                    @click.stop="
                      () => {
                        if (visitor.cedula) handleToggleBlock(visitor.cedula, !!visitor.isBlocked);
                      }
                    "
                    :disabled="!canBlock || isPending"
                    :class="`p-1.5 rounded transition-colors ${
                      visitor.isBlocked
                        ? 'text-emerald-400 hover:bg-emerald-500/10'
                        : 'text-red-400 hover:bg-red-500/10'
                    }`"
                    :title="visitor.isBlocked ? 'Desbloquear' : 'Bloquear'"
                  >
                    <template v-if="visitor.isBlocked"><CheckCircle :size="18" /></template
                    ><template v-else><Ban :size="18" /></template> </Button
                ></template>
                <template v-if="visitor.isBlocked && visitor.observations"
                  ><span class="text-xs text-[color:var(--text-3)] self-center max-w-[150px] truncate">
                    {{ visitor.observations }}
                  </span></template
                >
              </div>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <template v-if="totalPages > 1"
      ><div class="flex items-center justify-between mt-4 pt-4 border-t border-[color:var(--border-1)]">
        <span class="text-sm text-[color:var(--text-3)]"> Página {{ page }} de {{ totalPages }} </span>
        <div class="flex gap-2">
          <Button
            aria-label="Página anterior"
            @click="page = Math.max(1, page - 1)"
            :disabled="page === 1"
            class="btn-ghost p-2 disabled:opacity-50"
          >
            <ChevronLeft :size="18" />
          </Button>
          <Button
            aria-label="Página siguiente"
            @click="page = Math.min(totalPages, page + 1)"
            :disabled="page === totalPages"
            class="btn-ghost p-2 disabled:opacity-50"
          >
            <ChevronRight :size="18" />
          </Button>
        </div></div
    ></template>

    <Dialog
      v-if="editingVisitor"
      :open="true"
      @update:open="
        (open) => {
          if (!open && !isPending) cancelBlock();
        }
      "
    >
      <DialogContent
        class="panel-tech rounded-2xl max-w-md w-full p-6"
        :show-close-button="false"
        :prevent-dismiss="isPending"
      >
        <DialogTitle class="text-lg font-display uppercase tracking-[0.2em] mb-4 text-[color:var(--text-1)]">
          {{ editingVisitor.isBlocked ? 'Bloquear Visitante' : 'Desbloquear Visitante' }} </DialogTitle
        ><DialogDescription class="text-sm text-[color:var(--text-2)] mb-4">
          C.I. {{ editingVisitor.cedula }} </DialogDescription
        ><label
          for="block-reason"
          class="block text-[11px] font-semibold text-[color:var(--text-2)] mb-2 uppercase tracking-[0.2em]"
        >
          Motivo del bloqueo
        </label>
        <Textarea
          id="block-reason"
          v-model="editingVisitor.observations"
          placeholder="Indique el motivo del bloqueo..."
          class="input-tech w-full mb-4"
          :rows="3"
        />
        <label class="block text-sm mb-4"
          >Contraseña de edición
          <Input type="password" v-model="editPassword" class="input-tech" autoComplete="off" />
        </label>
        <div class="flex gap-3">
          <Button @click="cancelBlock" :disabled="isPending" class="flex-1 btn-ghost"> Cancelar </Button>
          <Button
            @click="handleBlockWithReason"
            :disabled="
              !editPassword || (editingVisitor.isBlocked && !editingVisitor.observations.trim()) || isPending
            "
            class="flex-1 btn-danger"
          >
            {{ isPending ? 'Guardando...' : 'Confirmar' }}
          </Button>
        </div>
      </DialogContent></Dialog
    >
    <VisitorDetailsModal
      :visit="selectedVisit"
      :isOpen="!!selectedVisitor"
      @close="selectedVisitor = null"
      @visitor-updated="visitorUpdated"
    />
  </div>
</template>
