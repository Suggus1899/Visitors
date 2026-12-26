<script setup lang="ts">
import AuthenticatedImage from './AuthenticatedImage.vue';
import Button from './ui/Button.vue';
import Dialog from './ui/Dialog.vue';
import DialogContent from './ui/DialogContent.vue';
import DialogDescription from './ui/DialogDescription.vue';
import DialogTitle from './ui/DialogTitle.vue';
import { X, Building2, UserCircle2, Briefcase, FileText, Clock, UserCheck, LogOut } from 'lucide-vue-next';
import type { Visit } from '../types';
import { format } from 'date-fns';
import { es } from 'date-fns/locale';
import { computed } from 'vue';
interface CalendarEventModalProps {
  visit: Visit | null;
  isOpen: boolean;
  onClose: () => void;
  onCheckout?: (id: number) => void;
}

const { visit, onClose, onCheckout } = defineProps<CalendarEventModalProps>();
const visitorName = computed(
  () => `${visit?.Visitor?.first_name || ''} ${visit?.Visitor?.last_name || ''}`.trim() || 'Visitante',
);
const isActive = computed(() => visit?.status === 'active');

// Calculate duration
const getDuration = () => {
  const checkInDate = visit?.check_in || visit?.check_in_time || '';
  const checkOutDate = visit?.check_out || visit?.check_out_time || '';

  if (!checkInDate) return '0 minutos';

  const start = new Date(checkInDate);
  const end = checkOutDate ? new Date(checkOutDate) : new Date();
  const diff = end.getTime() - start.getTime();
  const hours = Math.floor(diff / 3600000);
  const minutes = Math.floor((diff % 3600000) / 60000);
  if (hours > 0) return `${hours}h ${minutes}m`;
  return `${minutes} minutos`;
};

const displayCheckIn = computed(() => visit?.check_in || visit?.check_in_time || '');
const displayCheckOut = computed(() => visit?.check_out || visit?.check_out_time || '');

function checkout() {
  if (visit && onCheckout && window.confirm('¿Confirmar salida de ' + visitorName.value + '?')) {
    onCheckout(visit.id);
    onClose();
  }
}
</script>

<template>
  <Dialog
    v-if="isOpen && visit"
    :open="isOpen"
    @update:open="
      (open) => {
        if (!open) onClose();
      }
    "
  >
    <DialogContent
      :showCloseButton="false"
      class="bg-white text-gray-800 p-0 gap-0 rounded-xl shadow-xl w-[calc(100%-2rem)] max-w-4xl max-h-[90vh] overflow-y-auto"
    >
      <DialogDescription class="sr-only"
        >Fotografías, datos del visitante y fechas de la visita seleccionada en el calendario.</DialogDescription
      >

      <div class="flex items-center justify-between p-6 border-b border-gray-100 sticky top-0 bg-white z-10">
        <DialogTitle class="text-xl font-semibold text-gray-800 flex items-center">
          <UserCircle2 class="w-6 h-6 mr-2 text-blue-600" />
          Detalles de la Visita (Calendario)
        </DialogTitle>
        <Button
          @click="onClose"
          aria-label="Cerrar detalles del calendario"
          class="p-2 hover:bg-gray-100 rounded-full transition-colors text-gray-500 hover:text-gray-700"
        >
          <X class="w-5 h-5" />
        </Button>
      </div>

      <div class="p-6">
        <div class="grid grid-cols-1 md:grid-cols-2 gap-8">
          <div class="space-y-6">
            <div>
              <h3 class="text-sm font-medium text-gray-500 mb-3 uppercase tracking-wider">
                Fotografía del Visitante
              </h3>
              <template v-if="visit.Visitor?.photo_url"
                ><div
                  class="aspect-square w-full sm:w-64 max-w-full rounded-lg overflow-hidden border border-gray-200 shadow-sm bg-gray-50 flex items-center justify-center"
                >
                  <AuthenticatedImage
                    :src="visit.Visitor.photo_url"
                    :alt="`Foto de ${visitorName}`"
                    class="w-full h-full object-cover"
                  /></div></template
              ><template v-else
                ><div
                  class="aspect-square w-full sm:w-64 rounded-lg bg-gray-100 flex items-center justify-center border border-dashed border-gray-300"
                >
                  <span class="text-gray-400 text-sm">Sin foto</span>
                </div></template
              >
            </div>

            <div>
              <h3 class="text-sm font-medium text-gray-500 mb-3 uppercase tracking-wider">
                Identificación (Cédula/Carnet)
              </h3>
              <template v-if="visit.Visitor?.id_photo_url"
                ><div
                  class="aspect-video w-full rounded-lg overflow-hidden border border-gray-200 shadow-sm bg-gray-50 flex items-center justify-center"
                >
                  <AuthenticatedImage
                    :src="visit.Visitor.id_photo_url"
                    :alt="`ID de ${visitorName}`"
                    class="w-full h-full object-contain"
                  /></div></template
              ><template v-else
                ><div
                  class="aspect-video w-full rounded-lg bg-gray-100 flex items-center justify-center border border-dashed border-gray-300"
                >
                  <span class="text-gray-400 text-sm">Sin identificación</span>
                </div></template
              >
            </div>
          </div>

          <div class="space-y-6">
            <div>
              <h3 class="text-sm font-medium text-gray-500 mb-4 uppercase tracking-wider border-b pb-2">
                Datos del Visitante
              </h3>
              <div class="space-y-4">
                <div class="flex flex-col">
                  <span class="text-sm text-gray-500">Nombre Completo</span>
                  <span class="font-semibold text-gray-900 text-lg">
                    {{ visitorName }}
                  </span>
                </div>

                <div class="flex flex-col">
                  <span class="text-sm text-gray-500">Documento (Cédula)</span>
                  <span class="font-medium text-gray-900">{{ visit.visitor_cedula }}</span>
                </div>

                <div class="grid grid-cols-2 gap-4">
                  <div class="flex items-start space-x-2">
                    <Building2 class="w-4 h-4 text-gray-400 mt-1 flex-shrink-0" />
                    <div>
                      <span class="text-xs text-gray-500 block">Empresa</span>
                      <span class="text-sm font-medium text-gray-900">{{
                        visit.Visitor?.company || 'Independiente'
                      }}</span>
                    </div>
                  </div>
                  <div class="flex items-start space-x-2">
                    <Briefcase class="w-4 h-4 text-gray-400 mt-1 flex-shrink-0" />
                    <div>
                      <span class="text-xs text-gray-500 block">Cargo</span>
                      <span class="text-sm font-medium text-gray-900">{{
                        visit.Visitor?.job_title || 'N/A'
                      }}</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div>
              <h3 class="text-sm font-medium text-gray-500 mb-4 uppercase tracking-wider border-b pb-2 mt-8">
                Detalles de la Visita
              </h3>
              <div class="space-y-4">
                <div class="flex items-start space-x-2">
                  <UserCheck class="w-4 h-4 text-green-500 mt-1 flex-shrink-0" />
                  <div>
                    <span class="text-xs text-gray-500 block">Persona a Visitar</span>
                    <span class="text-sm font-medium text-gray-900">{{
                      visit.person_to_visit || visit.personToVisit
                    }}</span>
                  </div>
                </div>

                <div class="flex items-start space-x-2">
                  <Clock class="w-4 h-4 text-blue-500 mt-1 flex-shrink-0" />
                  <div>
                    <span class="text-xs text-gray-500 block">Entrada</span>
                    <span class="text-sm font-medium text-gray-900">
                      {{
                        displayCheckIn
                          ? format(new Date(displayCheckIn), "dd MMM yyyy 'a las' HH:mm", { locale: es })
                          : 'N/A'
                      }}
                    </span>
                  </div>
                </div>

                <template v-if="displayCheckOut"
                  ><div class="flex items-start space-x-2">
                    <Clock class="w-4 h-4 text-red-500 mt-1 flex-shrink-0" />
                    <div>
                      <span class="text-xs text-gray-500 block">Salida</span>
                      <span class="text-sm font-medium text-gray-900">
                        {{ format(new Date(displayCheckOut), "dd MMM yyyy 'a las' HH:mm", { locale: es }) }}
                      </span>
                    </div>
                  </div></template
                ><template v-else
                  ><div class="flex items-start space-x-2">
                    <div class="w-4 h-4 bg-green-500 rounded-full mt-1 flex-shrink-0 animate-pulse" />
                    <div>
                      <span class="text-xs text-gray-500 block">Estado</span>
                      <span class="text-sm font-medium text-gray-900"> Visita Activa ({{ getDuration() }}) </span>
                    </div>
                  </div></template
                >

                <div class="flex items-start space-x-2">
                  <FileText class="w-4 h-4 text-purple-500 mt-1 flex-shrink-0" />
                  <div>
                    <span class="text-xs text-gray-500 block">Motivo de Visita</span>
                    <span
                      class="text-sm font-medium text-gray-900 block mt-1 bg-gray-50 p-2 rounded border border-gray-100"
                    >
                      {{ visit.purpose || visit.reason }}
                    </span>
                  </div>
                </div>

                <template v-if="visit.notes"
                  ><div class="mt-3">
                    <span class="text-xs text-gray-500 block mb-1">Notas adicionales</span>
                    <p class="text-sm text-gray-700 bg-yellow-50 p-3 rounded-md border border-yellow-100 italic">
                      &quot;{{ visit.notes }}&quot;
                    </p>
                  </div></template
                >
              </div>
            </div>
          </div>
        </div>
      </div>

      <div class="px-6 py-4 border-t border-gray-100 bg-gray-50 flex justify-between items-center rounded-b-xl">
        <template v-if="isActive && onCheckout"
          ><Button
            @click="checkout"
            class="px-6 py-2 bg-red-50 text-red-600 hover:bg-red-100 border border-red-200 rounded-lg transition-colors font-medium flex items-center shadow-sm"
          >
            <LogOut class="w-4 h-4 mr-2" />
            Registrar Salida
          </Button></template
        ><template v-else><div /></template>

        <Button
          @click="onClose"
          class="px-6 py-2 bg-white border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors font-medium cursor-pointer"
        >
          Cerrar Detalles
        </Button>
      </div>
    </DialogContent>
  </Dialog>
</template>
