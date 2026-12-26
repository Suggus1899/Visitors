<script setup lang="ts">
import Button from '../ui/Button.vue';
import Dialog from '../ui/Dialog.vue';
import DialogContent from '../ui/DialogContent.vue';
import DialogDescription from '../ui/DialogDescription.vue';
import DialogTitle from '../ui/DialogTitle.vue';
import {
  format,
  eachDayOfInterval,
  addMonths,
  addDays,
  addWeeks,
  isToday,
  startOfWeek,
  endOfWeek,
  startOfMonth,
  endOfMonth,
} from 'date-fns';
import { es } from 'date-fns/locale';
import toast from '../../utils/toast';
import { formatReportDate, reportFileDate, REPORT_MARGINS, REPORT_COLOR } from '../../utils/reportFormatting';
import { visitReportRow } from '../../utils/visitReport';
import { Download } from 'lucide-vue-next';
import CalendarEventModal from '../CalendarEventModal.vue';
import CustomCalendarToolbar from '../CustomCalendarToolbar.vue';
import CalendarLegend from '../CalendarLegend.vue';
import { VisitService } from '../../services/api.v1';
import { CalendarEvent, Visit } from '../../types';
import { ref, computed, watch } from 'vue';
const { fetchVisits } = defineProps<{ fetchVisits: () => void }>();
type View = 'month' | 'week' | 'day' | 'agenda';
const view = ref<View>('month');
const date = ref(new Date());
const range = computed(() => {
  const current = date.value;
  switch (view.value) {
    case 'day':
      return { start: current, end: current };
    case 'week':
      return { start: startOfWeek(current, { locale: es }), end: endOfWeek(current, { locale: es }) };
    case 'agenda':
      return { start: current, end: addDays(current, 29) };
    default:
      return {
        start: startOfWeek(startOfMonth(current), { locale: es }),
        end: endOfWeek(endOfMonth(current), { locale: es }),
      };
  }
});
const label = computed(() => {
  if (view.value === 'month') return format(date.value, 'MMMM yyyy', { locale: es });
  if (view.value === 'day') return format(date.value, 'PPP', { locale: es });
  return (
    format(range.value.start, 'dd MMM', { locale: es }) +
    ' – ' +
    format(range.value.end, 'dd MMM yyyy', { locale: es })
  );
});
function navigate(action: 'PREV' | 'NEXT' | 'TODAY') {
  const step = action === 'PREV' ? -1 : 1;
  if (action === 'TODAY') date.value = new Date();
  else if (view.value === 'month') date.value = addMonths(date.value, step);
  else if (view.value === 'week') date.value = addWeeks(date.value, step);
  else date.value = addDays(date.value, step * (view.value === 'day' ? 1 : 30));
}
const calendarFilter = ref<'all' | 'active' | 'completed' | 'cancelled'>('all');
const selectedEvent = ref<Visit | null>(null);
const calendarEvents = ref<CalendarEvent[]>([]);
const loading = ref(false);
const dense = ref(false);
const selectedDay = ref<string | null>(null);
const dayPage = ref(1);
const dayVisits = ref<Visit[]>([]);
const dayTotal = ref(0);
const dayLoading = ref(false);
const reload = ref(0);

watch(
  [calendarFilter, range, reload],
  (_, __, onCleanup) => {
    let current = true;
    const controller = new AbortController();
    loading.value = true;
    calendarEvents.value = [];
    dense.value = false;
    const filters = {
      startDate: format(range.value.start, 'yyyy-MM-dd'),
      endDate: format(range.value.end, 'yyyy-MM-dd'),
      status: calendarFilter.value === 'all' ? undefined : calendarFilter.value,
    };
    (async () => {
      const days = await VisitService.getCalendar(filters, controller.signal);
      if (!current) return;
      const total = days.reduce((sum, day) => sum + day.count, 0);
      if (total > 2000) {
        if (current) {
          dense.value = true;
          calendarEvents.value = days.map((day) => ({
            id: -Number(day.date.replace(/-/g, '')),
            title: day.count + ' visitas · Ver detalle',
            start: new Date(day.date + 'T12:00:00'),
            end: new Date(day.date + 'T13:00:00'),
          }));
        }
        return;
      }
      const visits = await VisitService.getAllVisits(filters, { maxRecords: 2000, signal: controller.signal });
      if (current)
        calendarEvents.value = visits.map((visit) => ({
          id: visit.id,
          title: visitReportRow(visit).name + ' - ' + visitReportRow(visit).reason,
          start: new Date(visit.arrival_time || visit.check_in || visit.check_in_time || ''),
          end: new Date(
            visit.exit_time ||
              visit.check_out ||
              visit.check_out_time ||
              visit.arrival_time ||
              visit.check_in ||
              visit.check_in_time ||
              '',
          ),
          resource: visit,
        }));
    })()
      .catch((error) => {
        if (current) toast.error(error instanceof Error ? error.message : 'No se pudo cargar el calendario.');
      })
      .finally(() => {
        if (current) loading.value = false;
      });
    onCleanup(() => {
      current = false;
      controller.abort();
    });
  },
  { immediate: true },
);

watch(
  [selectedDay, dayPage, calendarFilter, reload],
  (_, __, onCleanup) => {
    if (!selectedDay.value) return;
    let current = true;
    const controller = new AbortController();
    dayLoading.value = true;
    dayVisits.value = [];
    VisitService.getVisits(
      {
        startDate: selectedDay.value,
        endDate: selectedDay.value,
        status: calendarFilter.value === 'all' ? undefined : calendarFilter.value,
        page: dayPage.value,
        limit: 20,
      },
      controller.signal,
    )
      .then((result) => {
        if (current) {
          dayVisits.value = result.visits;
          dayTotal.value = result.total;
        }
      })
      .catch(() => {
        if (current) toast.error('No se pudo cargar el detalle del día.');
      })
      .finally(() => {
        if (current) dayLoading.value = false;
      });
    onCleanup(() => {
      current = false;
      controller.abort();
    });
  },
  { immediate: true },
);

const handleExport = async () => {
  if (loading.value || !calendarEvents.value.length) return;
  try {
    if (dense.value || calendarEvents.value.length > 2000)
      throw new Error('El PDF admite hasta 2.000 visitas; selecciona un rango menor.');
    const { createReportPDF, finishReportPDF } = await import('../../utils/reportExport');
    const { default: autoTable } = await import('jspdf-autotable');
    const title = 'Calendario de visitas';
    const generatedAt = new Date();
    const doc = createReportPDF(title, [
      ['Período', `${format(range.value.start, 'dd/MM/yyyy')} al ${format(range.value.end, 'dd/MM/yyyy')}`],
      [
        'Estado',
        calendarFilter.value === 'all'
          ? 'Todos'
          : calendarFilter.value === 'active'
            ? 'Activas'
            : calendarFilter.value === 'cancelled'
              ? 'Canceladas'
              : 'Completadas',
      ],
      ['Registros', String(calendarEvents.value.length)],
    ]);
    const rows = [...calendarEvents.value]
      .sort((a, b) => a.start.getTime() - b.start.getTime())
      .map((event) => {
        const row = visitReportRow(event.resource!);
        return [
          row.name,
          row.cedula || '—',
          row.reason,
          formatReportDate(row.arrival),
          formatReportDate(row.entry),
          formatReportDate(row.exit),
          row.status,
        ];
      });
    autoTable(doc, {
      head: [['Visitante', 'Cédula', 'Motivo', 'Llegada', 'Entrada', 'Salida', 'Estado']],
      body: rows,
      startY: (doc.lastAutoTable?.finalY || 40) + 8,
      margin: REPORT_MARGINS,
      styles: { fontSize: 9, overflow: 'linebreak', cellPadding: 3 },
      headStyles: { fillColor: REPORT_COLOR },
      alternateRowStyles: { fillColor: [243, 247, 249] },
      rowPageBreak: 'avoid',
    });
    finishReportPDF(doc, title, generatedAt);
    doc.save(`calendario-visitas-${reportFileDate(generatedAt)}.pdf`);
  } catch (error) {
    toast.error(error instanceof Error ? error.message : 'No se pudo exportar el calendario.');
  }
};

const days = computed(() => {
  const byDay = new Map<string, CalendarEvent[]>();
  for (const event of calendarEvents.value) {
    const key = format(event.start, 'yyyy-MM-dd');
    if (!byDay.has(key)) byDay.set(key, []);
    byDay.get(key)!.push(event);
  }
  return eachDayOfInterval(range.value)
    .map((day) => {
      const key = format(day, 'yyyy-MM-dd');
      const events = byDay.get(key) ?? [];
      events.sort((a, b) => a.start.getTime() - b.start.getTime());
      return { key, day, events };
    })
    .filter((day) => view.value !== 'agenda' || day.events.length);
});
function selectEvent(event: CalendarEvent) {
  if (event.resource) selectedEvent.value = event.resource;
  else {
    dayPage.value = 1;
    dayTotal.value = 0;
    selectedDay.value = format(event.start, 'yyyy-MM-dd');
  }
}
async function checkout(id: number) {
  try {
    await VisitService.checkOut(id);
    fetchVisits();
    reload.value++;
  } catch {
    toast.error('No se pudo cerrar la visita.');
  }
}
function eventStyle(event: CalendarEvent) {
  const reason = event.resource?.reason?.toLowerCase() || '';
  const isActive = event.resource?.status === 'active';
  let bgColor = '#1b232a',
    borderColor = '#4dd7ff',
    textColor = '#e5edf5';
  if (!isActive) {
    bgColor = '#151b20';
    borderColor = '#2e3842';
    textColor = '#7c8a97';
  } else if (reason.includes('reunión') || reason.includes('meeting')) borderColor = '#60a5fa';
  else if (reason.includes('entrega') || reason.includes('delivery')) borderColor = '#34d399';
  else if (reason.includes('mantenimiento') || reason.includes('técnico')) borderColor = '#fbbf24';
  else if (reason.includes('emergencia') || reason.includes('urgente')) borderColor = '#f87171';
  return {
    backgroundColor: bgColor,
    borderLeft: `3px solid ${borderColor}`,
    color: textColor,
    borderRadius: '4px',
    fontSize: '11px',
    fontWeight: '600',
    padding: '2px 5px',
    boxShadow: '0 1px 2px 0 rgba(0,0,0,0.05)',
  };
}
</script>

<template>
  <div class="panel-tech rounded-lg p-6">
    <template v-if="dense"
      ><p class="mb-4 text-sm">
        Este rango muestra totales diarios. Selecciona un día para ver sus visitas. Para exportar PDF, elige un
        intervalo de hasta 2.000 visitas.
      </p></template
    >
    <Dialog :open="!!selectedDay" @update:open="selectedDay = null">
      <DialogContent>
        <DialogTitle>Visitas del {{ selectedDay }}</DialogTitle>
        <template v-if="dayLoading"><p role="status">Cargando visitas…</p></template
        ><template v-else
          ><ul>
            <li v-for="visit in dayVisits" :key="visit.id">
              <Button
                variant="ghost"
                @click="
                  () => {
                    selectedEvent = visit;
                    selectedDay = null;
                  }
                "
                >{{ visitReportRow(visit).name }} · {{ visitReportRow(visit).status }}</Button
              >
            </li>
          </ul></template
        >
        <DialogDescription>{{ dayTotal }} visitas · Página {{ dayPage }}</DialogDescription>
        <div class="flex gap-2">
          <Button :disabled="dayLoading || dayPage === 1" @click="dayPage--">Anterior</Button
          ><Button :disabled="dayLoading || dayPage * 20 >= dayTotal" @click="dayPage++">Siguiente</Button>
        </div>
      </DialogContent>
    </Dialog>
    <CalendarEventModal
      :visit="selectedEvent"
      :is-open="!!selectedEvent"
      @close="selectedEvent = null"
      @checkout="checkout"
    />

    <div
      class="flex flex-col lg:flex-row lg:items-center justify-between gap-4 mb-4 bg-[color:var(--surface-2)] p-4 rounded-xl border border-[color:var(--border-1)]"
    >
      <div class="flex flex-wrap items-center gap-3">
        <span class="text-sm font-medium text-[color:var(--text-3)]">Filtrar visitas:</span>
        <div class="flex bg-[color:var(--surface-1)] rounded-lg p-1 border border-[color:var(--border-1)]">
          <Button
            v-for="opt in [
              { value: 'all', label: 'Todas' },
              { value: 'active', label: 'Activas' },
              { value: 'completed', label: 'Finalizadas' },
              { value: 'cancelled', label: 'Canceladas' },
            ]"
            :key="opt.value"
            @click="calendarFilter = opt.value as typeof calendarFilter"
            :class="`px-3 py-1.5 text-sm font-medium rounded-md transition-all ${calendarFilter === opt.value ? 'bg-[color:var(--surface-2)] text-[color:var(--accent-0)] shadow-sm border border-[color:var(--border-1)]' : 'text-[color:var(--text-3)] hover:text-[color:var(--text-1)]'}`"
          >
            {{ opt.label }}
          </Button>
        </div>
      </div>
      <Button
        @click="handleExport"
        :disabled="loading || !calendarEvents.length"
        class="btn-tech px-4 py-2 text-sm w-auto flex items-center justify-center gap-2"
      >
        <Download :size="16" /> {{ loading ? 'Cargando…' : 'Exportar Calendario' }}
      </Button>
    </div>

    <div
      class="bg-[color:var(--surface-1)] rounded-xl border border-[color:var(--border-1)] p-2"
      :style="{ height: '650px' }"
    >
      <div class="overflow-auto h-full">
        <CustomCalendarToolbar :label="label" :view="view" @navigate="navigate" @view="view = $event" />
        <p v-if="!loading && !calendarEvents.length" role="status">No hay visitas en este rango</p>
        <div
          class="grid"
          :class="view === 'month' || view === 'week' ? 'grid-cols-7 min-w-[700px]' : 'grid-cols-1'"
        >
          <section
            v-for="{ key, day, events } in days"
            :key="key"
            class="p-1 border border-[color:var(--border-1)] min-w-0"
            :class="{ 'bg-[#1b232a]': events.length >= 5, 'min-h-24 max-h-32 overflow-auto': view === 'month' }"
          >
            <h3 class="px-1 text-sm capitalize" :class="{ 'text-[color:var(--accent-0)]': isToday(day) }">
              {{ format(day, 'EEE dd MMM', { locale: es }) }}
            </h3>
            <button
              v-for="event in events"
              :key="event.id"
              type="button"
              class="block text-left w-full mt-1 truncate"
              :style="eventStyle(event)"
              @click="selectEvent(event)"
              :title="
                event.title +
                '\n' +
                (event.resource?.Visitor?.company || '') +
                '\nEntrada: ' +
                format(event.start, 'HH:mm')
              "
            >
              <span v-if="event.resource">{{ format(event.start, 'HH:mm') }} </span>{{ event.title }}
            </button>
          </section>
        </div>
      </div>
    </div>
    <div class="mt-6"><CalendarLegend /></div>
  </div>
</template>
