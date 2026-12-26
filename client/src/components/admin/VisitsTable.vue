<script setup lang="ts">
import Input from '../ui/Input.vue';
import Button from '../ui/Button.vue';
import { Visit } from '../../types';
import { VisitService } from '../../services/api.v1';
import toast from '../../utils/toast';
import { visitReportRow, VISIT_STATUS_LABELS } from '../../utils/visitReport';
import { reportFileDate, formatReportDate } from '../../utils/reportFormatting';
import VisitorDetailsModal from '../visit/VisitorDetailsModal.vue';
import { computed, onBeforeUnmount, shallowRef, ref } from 'vue';
import {
  Download,
  FileSpreadsheet,
  Filter,
  Search,
  ChevronLeft,
  ChevronRight,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
} from 'lucide-vue-next';
import type { Filters, SortField, SortDirection } from './visitTable';
interface VisitsTableProps {
  visits: Visit[];
  totalVisitsCount: number;
  currentPage: number;
  totalPages: number;
  filters: Filters;
  sortField: SortField;
  sortDirection: SortDirection;
  username?: string;
  onFilterChange: (key: keyof Filters, value: string) => void;
  onSort: (field: SortField) => void;
  onPageChange: (page: number) => void;
}

const { filters, sortField, sortDirection, username, visits, totalPages, currentPage, totalVisitsCount } =
  defineProps<VisitsTableProps>();
const isExporting = ref(false);
const controller = shallowRef<AbortController | null>(null);
onBeforeUnmount(() => controller.value?.abort());
const selectedVisit = ref<Visit | null>(null);
const rows = computed(() => visits.map((vis) => ({ vis, row: visitReportRow(vis) })));
const pages = computed(() => {
  const start = Math.max(1, Math.min(currentPage - 2, totalPages - 4));
  return Array.from({ length: Math.min(5, totalPages) }, (_, i) => start + i);
});
const exportReport = async (kind: 'pdf' | 'excel') => {
  if (isExporting.value || controller.value) return;
  if (totalVisitsCount > (kind === 'pdf' ? 2000 : 20000)) {
    toast.error(
      kind === 'pdf'
        ? 'El PDF admite hasta 2.000 visitas; selecciona un rango menor.'
        : 'Excel admite hasta 20.000 visitas; selecciona un rango menor.',
    );
    return;
  }
  const exportFilters = { ...filters };
  isExporting.value = true;
  try {
    controller.value = new AbortController();
    const { visits: records, total } = await VisitService.getExportVisits(exportFilters, {
      format: kind === 'pdf' ? 'pdf' : 'xlsx',
      sortField,
      sortDirection,
      signal: controller.value.signal,
    });
    const { buildVisitsPDF, buildVisitsWorkbook } = await import('../../utils/visitExport');
    if (controller.value.signal.aborted) return;
    if (!records.length) {
      toast.error('No hay visitas que coincidan con los filtros.');
      return;
    }
    const generatedAt = new Date();
    if (kind === 'pdf') {
      buildVisitsPDF(records, exportFilters, username, generatedAt).save(
        'reporte-visitas-' + reportFileDate(generatedAt) + '.pdf',
      );
    } else {
      const workbook = await buildVisitsWorkbook(records, exportFilters, username, generatedAt);
      if (controller.value.signal.aborted) return;
      const buffer = await workbook.xlsx.writeBuffer();
      if (controller.value.signal.aborted) return;
      const url = URL.createObjectURL(
        new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }),
      );
      const link = document.createElement('a');
      link.href = url;
      link.download = 'reporte-visitas-' + reportFileDate(generatedAt) + '.xlsx';
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    }
    if (!controller.value.signal.aborted) toast.success('Reporte exportado: ' + total + ' visitas.');
  } catch (error) {
    if (controller.value?.signal.aborted) {
      toast('Exportación cancelada.');
      return;
    }
    toast.error(error instanceof Error ? error.message : 'No se pudo exportar el reporte. Inténtalo nuevamente.');
  } finally {
    controller.value = null;
    isExporting.value = false;
  }
};
</script>

<template>
  <div class="panel-tech rounded-lg overflow-hidden">
    <template v-if="isExporting"><Button @click="controller?.abort()">Cancelar exportación</Button></template>

    <div class="p-5 border-b border-[color:var(--border-1)]">
      <h3
        class="text-lg font-display uppercase tracking-[0.2em] text-[color:var(--text-1)] flex items-center gap-2 mb-4"
      >
        <Filter :size="20" class="text-[color:var(--accent-0)]" /> Filtros y Búsqueda
      </h3>
      <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
        <Input
          type="text"
          placeholder="Nombre o cédula (ej. 5 dígitos)"
          aria-label="Buscar visitas por nombre o cédula, completa o parcial"
          title="Mínimo 3 caracteres; basta con parte de la cédula"
          class="input-tech text-sm"
          :value="filters.search"
          @update:model-value="(e) => onFilterChange('search', e)"
        />
        <Input
          type="text"
          placeholder="Empresa"
          class="input-tech text-sm"
          :value="filters.company"
          @update:model-value="(e) => onFilterChange('company', e)"
        />
        <select
          aria-label="Estado de las visitas"
          class="input-tech text-sm"
          :value="filters.status"
          @change="(e) => onFilterChange('status', (e.target as HTMLSelectElement).value)"
        >
          <option value="">Todos los estados</option>
          <option value="waiting">En espera</option>
          <option value="active">Activos</option>
          <option value="intermittent">Salida temporal</option>
          <option value="completed">Completados</option>
          <option value="cancelled">Cancelados</option>
        </select>
        <Input
          aria-label="Fecha inicial de visitas"
          type="date"
          class="input-tech text-sm"
          :value="filters.startDate"
          @update:model-value="(e) => onFilterChange('startDate', e)"
        />
        <Input
          aria-label="Fecha final de visitas"
          type="date"
          class="input-tech text-sm"
          :value="filters.endDate"
          @update:model-value="(e) => onFilterChange('endDate', e)"
        />
      </div>
    </div>

    <div
      class="bg-[color:var(--surface-2)] p-4 border-b border-[color:var(--border-1)] flex flex-wrap gap-3 justify-between items-center"
    >
      <span class="text-sm text-[color:var(--text-3)]"
        >Mostrando {{ visits.length }} de {{ totalVisitsCount }} visitas · Se exportan todos los resultados</span
      >
      <div class="flex gap-2">
        <Button
          @click="exportReport('pdf')"
          :disabled="isExporting || totalVisitsCount === 0"
          class="border border-red-400 text-red-300 hover:text-red-200 hover:border-red-300 px-4 py-2 rounded flex items-center text-sm font-semibold transition-colors"
        >
          <Download class="mr-2" :size="16" /> {{ isExporting ? 'Preparando…' : 'Exportar PDF' }}
        </Button>
        <Button
          @click="exportReport('excel')"
          :disabled="isExporting || totalVisitsCount === 0"
          class="border border-emerald-400 text-emerald-300 hover:text-emerald-200 hover:border-emerald-300 px-4 py-2 rounded flex items-center text-sm font-semibold transition-colors"
        >
          <FileSpreadsheet class="mr-2" :size="16" /> {{ isExporting ? 'Preparando…' : 'Exportar Excel' }}
        </Button>
      </div>
    </div>

    <div class="overflow-x-auto">
      <table class="w-full text-left border-collapse">
        <thead>
          <tr class="bg-[color:var(--surface-2)] text-[color:var(--text-3)] uppercase text-xs">
            <th
              v-for="{ field, label } in [
                { field: undefined, label: 'Visitante' },
                { field: 'company' as const, label: 'Empresa' },
                { field: 'arrival_time' as const, label: 'Llegada' },
                { field: 'entry_time' as const, label: 'Entrada' },
                { field: 'exit_time' as const, label: 'Salida' },
                { field: undefined, label: 'Motivo' },
                { field: 'status' as const, label: 'Estado' },
              ]"
              :key="label"
              scope="col"
              :aria-sort="
                field
                  ? sortField === field
                    ? sortDirection === 'asc'
                      ? 'ascending'
                      : 'descending'
                    : 'none'
                  : undefined
              "
              class="p-4 border-b border-[color:var(--border-1)]"
            >
              <template v-if="field"
                ><Button
                  type="button"
                  :aria-label="`Ordenar por ${label}${sortField === field ? (sortDirection === 'asc' ? ', ascendente' : ', descendente') : ''}`"
                  @click="onSort(field)"
                  class="flex items-center gap-2 p-0 text-inherit font-inherit uppercase hover:bg-[color:var(--surface-1)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--accent-0)]"
                >
                  {{ label
                  }}<component
                    :is="field !== sortField ? ArrowUpDown : sortDirection === 'asc' ? ArrowUp : ArrowDown"
                    :class="{ 'opacity-40': field !== sortField }"
                    :size="14"
                    aria-hidden="true"
                  /> </Button></template
              ><template v-else>{{ label }}</template>
            </th>
          </tr>
        </thead>
        <tbody class="text-sm">
          <template v-if="visits.length > 0"
            ><tr
              v-for="{ vis, row } in rows"
              :key="vis.id"
              class="hover:bg-[color:var(--surface-2)] border-b border-[color:var(--border-1)] last:border-0 transition-colors"
            >
              <td class="p-4">
                <Button
                  type="button"
                  @click="selectedVisit = vis"
                  :aria-label="`Ver detalles de ${row.name}`"
                  class="block p-0 text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--accent-0)]"
                >
                  <span class="block font-semibold text-[color:var(--text-1)]">{{ row.name }}</span>
                  <span class="block text-xs text-[color:var(--text-3)]">{{ row.cedula }}</span>
                </Button>
              </td>
              <td class="p-4 text-[color:var(--text-2)]">{{ row.company }}</td>
              <td class="p-4 text-[color:var(--text-2)] font-mono text-xs">{{ formatReportDate(row.arrival) }}</td>
              <td class="p-4 text-[color:var(--text-2)] font-mono text-xs">{{ formatReportDate(row.entry) }}</td>
              <td class="p-4 text-[color:var(--text-2)] font-mono text-xs">{{ formatReportDate(row.exit) }}</td>
              <td class="p-4 text-[color:var(--text-2)] text-sm max-w-[12rem] truncate">{{ row.reason }}</td>
              <td class="p-4">
                <span
                  :class="`px-2 py-1 rounded-full text-xs font-semibold border ${vis.status === 'active' ? 'border-[color:var(--accent-0)] text-[color:var(--accent-0)]' : 'border-[color:var(--border-1)] text-[color:var(--text-3)]'}`"
                >
                  {{ VISIT_STATUS_LABELS[vis.status] }}
                </span>
              </td>
            </tr></template
          ><template v-else
            ><tr>
              <td :colspan="7" class="p-8 text-center text-[color:var(--text-3)]">
                <Search :size="32" class="mx-auto mb-2 opacity-30" />
                No se encontraron visitas con los filtros seleccionados
              </td>
            </tr></template
          >
        </tbody>
      </table>
    </div>

    <template v-if="totalPages > 1"
      ><div
        class="border-t border-[color:var(--border-1)] px-4 py-3 flex items-center justify-between bg-[color:var(--surface-2)]"
      >
        <div class="text-sm text-[color:var(--text-3)]">Página {{ currentPage }} de {{ totalPages }}</div>
        <div class="flex gap-2">
          <Button
            @click="onPageChange(Math.max(1, currentPage - 1))"
            :disabled="currentPage === 1"
            class="btn-ghost px-3 py-1 text-sm disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-1"
          >
            <ChevronLeft :size="16" /> Anterior
          </Button>
          <div class="hidden sm:flex gap-1">
            <Button
              v-for="page in pages"
              :key="page"
              @click="onPageChange(page)"
              :class="`w-8 h-8 rounded text-sm ${currentPage === page ? 'bg-[color:var(--accent-0)] text-[#081116]' : 'hover:bg-[color:var(--surface-1)] text-[color:var(--text-2)]'}`"
            >
              {{ page }}
            </Button>
          </div>
          <Button
            @click="onPageChange(Math.min(totalPages, currentPage + 1))"
            :disabled="currentPage === totalPages"
            class="btn-ghost px-3 py-1 text-sm disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-1"
          >
            Siguiente <ChevronRight :size="16" />
          </Button>
        </div></div
    ></template>

    <VisitorDetailsModal :visit="selectedVisit" :isOpen="!!selectedVisit" @close="selectedVisit = null" />
  </div>
</template>
