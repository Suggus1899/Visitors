<script setup lang="ts">
import Button from '../components/ui/Button.vue';
import Input from '../components/ui/Input.vue';
import { useRouter } from 'vue-router';
import { useAuth } from '../composables/useAuth';
import VisitForm from '../components/VisitForm.vue';
import ActiveVisits from '../components/ActiveVisits.vue';
import WaitingVisits from '../components/WaitingVisits.vue';
import IntermittentVisits from '../components/IntermittentVisits.vue';
import VisitorAdmin from '../components/VisitorAdmin.vue';
import { startGuidedTour } from '../utils/guidedTour';
import { useKeyboardShortcuts } from '../composables/useKeyboardShortcuts';
import KeyboardShortcutsHelp from '../components/KeyboardShortcutsHelp.vue';
import Header from '../components/Header.vue';
import { useActiveVisitsQuery, useIntermittentVisitsQuery, useWaitingVisitsQuery, useInvalidateVisitQueries } from '../composables/useVisitQueries';
import { useVisitEvents } from '../composables/useVisitEvents';
import ErrorBoundary from '../components/ErrorBoundary.vue';
import { LayoutDashboard, HelpCircle, Keyboard, Shield, Clock, Activity, ArrowRightLeft, Users } from 'lucide-vue-next';
import { computed, ref, watch } from 'vue';

const searchQuery = ref('');
const showShortcuts = ref(false);
const activeTab = ref<'active' | 'waiting' | 'intermittent' | 'visitor-admin'>('active');
const { logout, user } = useAuth();
const router = useRouter();
const canOperate = computed(() => ['operador', 'admin', 'root'].includes(user.value?.role || ''));
const searchInputRef = ref<InstanceType<typeof Input> | null>(null);
const { isUsingFallbackPolling } = useVisitEvents();
const invalidateVisitQueries = useInvalidateVisitQueries();
const refetchInterval = computed(() => isUsingFallbackPolling.value ? 15_000 : false);
const { data: visitsData, isError: activeError, isFetching: isVisitsLoading } = useActiveVisitsQuery({ refetchInterval });
const visits = computed(() => visitsData.value ?? []);
const { data: intermittentVisitsData, isError: intermittentError, isFetching: isIntermittentLoading } = useIntermittentVisitsQuery({ refetchInterval });
const intermittentVisits = computed(() => intermittentVisitsData.value ?? []);
const { data: waitingVisitsData, isError: waitingError } = useWaitingVisitsQuery({ refetchInterval });
const waitingVisits = computed(() => waitingVisitsData.value ?? []);
useKeyboardShortcuts({
    onNewVisit: () => {
        const cedulaInput = document.querySelector('[data-tour="visit-form"] input[type="text"]');
        if (cedulaInput instanceof HTMLInputElement) {
            cedulaInput.focus();
        }
    },
    onSearch: () => {
        searchInputRef.value?.focus();
    },
    onEscape: () => {
        searchQuery.value = '';
        showShortcuts.value = false;
        const activeElement = document.activeElement;
        if (activeElement instanceof HTMLElement) {
            activeElement.blur();
        }
    }
});
watch(() => user.value?.username, (username, _, onCleanup) => {
  if (username !== 'demo') return;
  const timer = setTimeout(() => startGuidedTour(),500);
  onCleanup(() => clearTimeout(timer));
}, {immediate:true});
const reloadPage = () => window.location.reload();
const filteredVisits = computed(() => visits.value.filter(visit => {
    if (!searchQuery.value) return true;
    const query = searchQuery.value.toLowerCase();
    const name = `${visit.Visitor?.first_name || ''} ${visit.Visitor?.last_name || ''}`.toLowerCase();
    const cedula = (visit.Visitor?.cedula || '').toLowerCase();
    const company = (visit.Visitor?.company || '').toLowerCase();
    return name.includes(query) || cedula.includes(query) || company.includes(query);
}));
</script>

<template>
  <div class="min-h-screen bg-[color:var(--bg-0)] text-[color:var(--text-1)] font-sans relative overflow-hidden transition-colors duration-300">
    <div class="absolute inset-0 bg-blueprint opacity-30 pointer-events-none" />
    <div class="absolute inset-0 bg-noise opacity-20 mix-blend-soft-light pointer-events-none" />
    <div class="absolute -top-40 -left-40 h-96 w-96 rounded-full bg-[color:var(--accent-2)] opacity-15 blur-3xl pointer-events-none" />
    <div class="absolute -bottom-48 -right-40 h-[28rem] w-[28rem] rounded-full bg-[color:var(--accent-0)] opacity-12 blur-3xl pointer-events-none" />
    <KeyboardShortcutsHelp :show="showShortcuts" @close="showShortcuts = false" />
    <Header :user="user" :logout="logout">
      <Button @click="showShortcuts = true" class="p-2 text-[color:var(--text-3)] hover:text-[color:var(--text-1)] rounded-full hover:bg-[color:var(--surface-2)] transition-colors" title="Atajos de teclado">
        <Keyboard :size="18" />
      </Button>
      <Button @click="startGuidedTour" class="p-2 text-[color:var(--text-3)] hover:text-[color:var(--text-1)] rounded-full hover:bg-[color:var(--surface-2)] transition-colors" title="Ver tutorial">
        <HelpCircle :size="18" />
      </Button>
      <div class="flex items-center gap-2">
        <template v-if="canOperate">
          <Button @click="router.push('/privacy')" class="bg-transparent border border-[color:var(--border-1)] text-[color:var(--text-2)] hover:text-[color:var(--text-1)] px-3 py-2 rounded-md text-xs font-semibold tracking-wider uppercase transition-colors h-9"> Privacidad </Button>
        </template>
        <template v-if="(user?.role === 'admin' || user?.role === 'root')">
          <Button data-tour="admin-btn" @click="router.push('/admin')" class="bg-[color:var(--accent-1)] hover:bg-[color:var(--accent-0)] text-[#081116] px-3 py-2 rounded-md text-xs font-semibold tracking-wider uppercase flex items-center gap-1.5 transition-colors h-9">
            <LayoutDashboard :size="16" /> Admin
          </Button>
        </template>
        <template v-if="(user?.role === 'admin' || user?.role === 'auditor' || user?.role === 'root')">
          <Button @click="router.push('/audit')" class="bg-transparent border border-[color:var(--accent-2)] text-[color:var(--accent-0)] hover:text-[color:var(--text-1)] hover:border-[color:var(--accent-0)] hover:bg-[color:var(--surface-2)] px-3 py-2 rounded-md text-xs font-semibold tracking-wider uppercase flex items-center gap-1.5 transition-colors h-9">
            <Shield :size="16" /> Auditoría
          </Button>
        </template>
      </div>
    </Header>
    <main class="container mx-auto px-4 py-8 relative z-10">
      <div class="flex flex-col xl:flex-row gap-8">
        <template v-if="canOperate">
          <div class="w-full xl:w-1/3" data-tour="visit-form">
            <ErrorBoundary>
              <template #fallback>
                <div class="panel-tech rounded-2xl p-6 text-center">
                  <div class="text-3xl mb-2">⚠️</div>
                  <p class="text-sm text-[color:var(--text-2)] mb-3">Error en el formulario. Recarga la página.</p>
                  <Button @click="reloadPage()" class="btn-tech text-sm">Recargar</Button>
                </div>
              </template>
              <VisitForm @visit-added="invalidateVisitQueries" />
            </ErrorBoundary>
          </div>
        </template>
        <div :class="canOperate ? &quot;w-full xl:w-2/3&quot; : &quot;w-full&quot;" data-tour="active-visits">
          <template v-if="(activeError || intermittentError || waitingError)">
            <p role="alert" class="mb-4 text-red-400">No se pudieron actualizar las listas de visitas. Comprueba la conexión y vuelve a intentarlo.</p>
          </template>
          <div class="flex flex-wrap gap-4 mb-6 border-b border-[color:var(--border-1)]">
            <Button @click="activeTab = 'active'" :class="`pb-2 px-1 flex items-center gap-2 font-display uppercase tracking-wider text-sm transition-colors relative ${activeTab === 'active' ? 'text-[color:var(--accent-0)]' : 'text-[color:var(--text-3)] hover:text-[color:var(--text-2)]'}`">
              <Activity :size="16" /> Activas
              <template v-if="visits.length > 0">
                <span class="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-[color:var(--accent-2)] text-[color:var(--accent-0)]">{{ visits.length }}</span>
              </template>
              <template v-if="activeTab === 'active'">
                <div class="absolute bottom-0 left-0 w-full h-0.5 bg-[color:var(--accent-0)]" />
              </template>
            </Button>
            <Button @click="activeTab = 'waiting'" :class="`pb-2 px-1 flex items-center gap-2 font-display uppercase tracking-wider text-sm transition-colors relative ${activeTab === 'waiting' ? 'text-[color:var(--status-warning)]' : 'text-[color:var(--text-3)] hover:text-[color:var(--text-2)]'}`">
              <Clock :size="16" /> En Espera
              <template v-if="waitingVisits.length > 0">
                <span class="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-[color:var(--status-warning)]/20 text-[color:var(--status-warning)]">{{ waitingVisits.length }}</span>
              </template>
              <template v-if="activeTab === 'waiting'">
                <div class="absolute bottom-0 left-0 w-full h-0.5 bg-[color:var(--status-warning)]" />
              </template>
            </Button>
            <Button @click="activeTab = 'intermittent'" :class="`pb-2 px-1 flex items-center gap-2 font-display uppercase tracking-wider text-sm transition-colors relative ${activeTab === 'intermittent' ? 'text-blue-500' : 'text-[color:var(--text-3)] hover:text-[color:var(--text-2)]'}`">
              <ArrowRightLeft :size="16" /> Intermitencia
              <template v-if="intermittentVisits.length > 0">
                <span class="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-blue-600/20 text-blue-400">{{ intermittentVisits.length }}</span>
              </template>
              <template v-if="activeTab === 'intermittent'">
                <div class="absolute bottom-0 left-0 w-full h-0.5 bg-blue-500" />
              </template>
            </Button>
            <template v-if="(user?.role === 'admin' || user?.role === 'root')">
              <Button @click="activeTab = 'visitor-admin'" :class="`pb-2 px-1 flex items-center gap-2 font-display uppercase tracking-wider text-sm transition-colors relative ${activeTab === 'visitor-admin' ? 'text-[color:var(--accent-0)]' : 'text-[color:var(--text-3)] hover:text-[color:var(--text-2)]'}`">
                <Users :size="16" /> Admin Visitantes
                <template v-if="activeTab === 'visitor-admin'">
                  <div class="absolute bottom-0 left-0 w-full h-0.5 bg-[color:var(--accent-0)]" />
                </template>
              </Button>
            </template>
          </div>
          <template v-if="activeTab === 'visitor-admin'">
            <VisitorAdmin />
          </template>
          <template v-else>
            <template v-if="activeTab === 'intermittent'">
              <h2 class="text-lg font-display uppercase tracking-[0.18em] text-blue-500 border-l-2 border-blue-500 pl-3 mb-4"> Visitas Intermitentes
                <span class="ml-2 text-xs font-semibold text-[color:var(--text-3)]"> ({{ intermittentVisits.length }}) </span>
              </h2>
              <IntermittentVisits :visits="intermittentVisits" @reactivated="invalidateVisitQueries" :loading="isIntermittentLoading && intermittentVisits.length === 0" />
            </template>
            <template v-else>
              <template v-if="activeTab === 'active'">
                <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
                  <h2 class="text-lg font-display uppercase tracking-[0.18em] text-[color:var(--text-1)] border-l-2 border-[color:var(--accent-0)] pl-3"> Visitas Activas
                    <span class="ml-2 text-xs font-semibold text-[color:var(--text-3)]"> ({{ filteredVisits.length }}) </span>
                  </h2>
                  <div class="relative">
                    <Input ref="searchInputRef" type="search" autocomplete="off" name="visit-search" placeholder="Buscar... (Ctrl+K)" aria-label="Buscar visitas activas" v-model="searchQuery" class="input-tech text-sm pl-10 sm:w-72" />
                    <svg class="absolute left-3 top-2.5 h-4 w-4 text-[color:var(--text-3)]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path stroke-linecap="round" stroke-linejoin="round" :stroke-width="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                    </svg>
                    <template v-if="searchQuery">
                      <Button aria-label="Limpiar búsqueda" @click="searchQuery = ''" class="absolute right-3 top-2.5 text-[color:var(--text-3)] hover:text-[color:var(--text-1)]"> × </Button>
                    </template>
                  </div>
                </div>
                <ActiveVisits :visits="filteredVisits" @checkout="invalidateVisitQueries" :loading="isVisitsLoading && filteredVisits.length === 0" />
              </template>
              <template v-else>
                <template v-if="activeTab === 'waiting'">
                  <WaitingVisits :fallbackPollingMs="refetchInterval" @visit-admitted="activeTab = 'active'; invalidateVisitQueries()" />
                </template>
              </template>
            </template>
          </template>
        </div>
      </div>
    </main>
  </div>
</template>
