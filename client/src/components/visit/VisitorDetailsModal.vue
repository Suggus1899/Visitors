<script setup lang="ts">
import AuthenticatedImage from '../AuthenticatedImage.vue';
import Textarea from '../ui/Textarea.vue';
import Input from '../ui/Input.vue';
import Button from '../ui/Button.vue';
import { Dialog, DialogContent, DialogTitle, DialogDescription } from '../ui/dialog';
import { X, Building2, UserCircle2, Briefcase, FileText, Clock, UserCheck, Car, Users, Lock, Save, Pencil, History } from 'lucide-vue-next';
import type { Visit, Visitor } from '../../types';
import { sanitizeInput } from '../../utils/sanitizer';
import { VisitService, type EditHistoryEntry } from '../../services/api.v1';
import { useAuth } from '../../composables/useAuth';
import toast from '../../utils/toast';
import { computed, ref, watch } from 'vue';
import InfoRow from './VisitorInfoRow.vue';
import EditField from './VisitorEditField.vue';

const props = defineProps<{ visit: Visit | null; isOpen: boolean }>();
const emit = defineEmits<{ close: []; visitorUpdated: [] }>();
const { user } = useAuth();
const canEdit = computed(() => Boolean(props.visit?.visitor_cedula) && ['operador', 'admin', 'root'].includes(user.value?.role || ''));
const canBlock = computed(() => ['admin', 'root'].includes(user.value?.role || ''));
const visitorProfile = ref<Visitor | null>(null);
const photoError = ref(false);
const idPhotoError = ref(false);
const isEditMode = ref(false);
const showPasswordPrompt = ref(false);
const editPassword = ref('');
const verifyingPassword = ref(false);
const saving = ref(false);
const editHistory = ref<EditHistoryEntry[]>([]);
const editFormData = ref({
  cedula_prefix: 'V', cedula_digits: '', first_name: '', last_name: '', company: '',
  job_title: '', email: '', phone: '', observations: '', isBlocked: false,
});

let revision = 0;
async function loadHistory(visit: Visit, current: number) {
  try {
    const history = visit.id > 0
      ? await VisitService.getEditHistory(visit.id)
      : visit.visitor_cedula ? await VisitService.getEditHistoryByCedula(visit.visitor_cedula) : [];
    if (current === revision) editHistory.value = history;
  } catch {
    if (current === revision) editHistory.value = [];
  }
}

// A background refetch can replace the visit object while the operator is editing.
watch([() => props.isOpen, () => props.visit?.id, () => props.visit?.visitor_cedula], ([open], _, onCleanup) => {
  const current = ++revision;
  onCleanup(() => { revision++; });
  visitorProfile.value = props.visit?.Visitor ?? null;
  photoError.value = idPhotoError.value = isEditMode.value = showPasswordPrompt.value = false;
  saving.value = verifyingPassword.value = false;
  editPassword.value = '';
  editHistory.value = [];
  if (open && props.visit) void loadHistory(props.visit, current);
}, { immediate: true });

const sanitizedFirstName = computed(() => sanitizeInput(visitorProfile.value?.first_name || ''));
const sanitizedLastName = computed(() => sanitizeInput(visitorProfile.value?.last_name || ''));
const sanitizedCompany = computed(() => sanitizeInput(visitorProfile.value?.company || 'Independiente'));
const sanitizedJobTitle = computed(() => sanitizeInput(visitorProfile.value?.job_title || 'N/A'));
const sanitizedCedula = computed(() => sanitizeInput(props.visit?.visitor_cedula || '—'));
const sanitizedPersonToVisit = computed(() => sanitizeInput(props.visit?.person_to_visit || ''));
const sanitizedPurpose = computed(() => sanitizeInput(props.visit?.purpose || ''));
const visitorPhotoUrl = computed(() => props.visit?.visitor_cedula
  ? props.visit.Visitor?.photo_url || VisitService.getVisitorPhotoUrl(props.visit.visitor_cedula) : null);
const visitorIdPhotoUrl = computed(() => props.visit?.visitor_cedula
  ? props.visit.Visitor?.id_photo_url || VisitService.getVisitorIdPhotoUrl(props.visit.visitor_cedula) : null);

function handleEditClick() {
  editPassword.value = '';
  showPasswordPrompt.value = true;
}

function handleCancelEdit() {
  editPassword.value = '';
  isEditMode.value = false;
}

async function handleVerifyPassword() {
  const cedula = props.visit?.visitor_cedula;
  if (!canEdit.value || !cedula || verifyingPassword.value) return;
  if (!editPassword.value) {
    toast.error('Ingrese la contraseña de edición');
    return;
  }
  const current = revision;
  verifyingPassword.value = true;
  try {
    const valid = await VisitService.verifyEditPassword(editPassword.value);
    if (current !== revision || !showPasswordPrompt.value) return;
    if (!valid) {
      toast.error('Contraseña incorrecta');
      return;
    }
    const visitor = await VisitService.getVisitorByCedula(cedula);
    if (current !== revision || !showPasswordPrompt.value) return;
    visitorProfile.value = visitor;
    const [, prefix = 'V', digits = ''] = /^([A-Z])-?(\d+)$/.exec(cedula) || [];
    editFormData.value = {
      cedula_prefix: prefix, cedula_digits: digits,
      first_name: visitor.first_name || '', last_name: visitor.last_name || '',
      company: visitor.company || '', job_title: visitor.job_title || '',
      email: visitor.email || '', phone: visitor.phone || '',
      observations: visitor.observations || '', isBlocked: visitor.isBlocked || false,
    };
    isEditMode.value = true;
    showPasswordPrompt.value = false;
    toast.success('Contraseña validada — modo edición activado');
  } catch {
    if (current === revision) toast.error('Error al validar la contraseña');
  } finally {
    if (current === revision) verifyingPassword.value = false;
  }
}

async function handleSaveEdit() {
  const visit = props.visit;
  if (!canEdit.value || !visit?.visitor_cedula || saving.value) return;
  const form = { ...editFormData.value };
  const password = editPassword.value;
  const newCedula = `${form.cedula_prefix}-${form.cedula_digits}`;
  const cedulaChanged = newCedula !== visit.visitor_cedula;
  if (cedulaChanged && !/^\d{7,8}$/.test(form.cedula_digits)) {
    toast.error('La cédula debe tener 7-8 dígitos');
    return;
  }
  saving.value = true;
  const current = revision;
  let moved = false;
  try {
    if (cedulaChanged) {
      await VisitService.changeVisitorCedula(visit.visitor_cedula, newCedula, password);
      moved = true;
    }
    const saved = await VisitService.updateVisitor(newCedula, {
      editPassword: password,
      firstName: form.first_name, lastName: form.last_name, company: form.company,
      jobTitle: form.job_title, email: form.email || null, phone: form.phone,
      observations: form.observations,
      ...(canBlock.value && { isBlocked: form.isBlocked }),
      visitId: visit.id,
    });
    emit('visitorUpdated');
    if (current !== revision) return;
    visitorProfile.value = saved;
    toast.success(moved ? `Cédula corregida a ${newCedula}` : 'Cambios guardados correctamente');
    handleCancelEdit();
    if (moved) emit('close');
    else void loadHistory(visit, current);
  } catch (err) {
    const error = err as import('axios').AxiosError<{ error?: { message?: string } }>;
    const msg = error.response?.data?.error?.message || error.message || 'Error al guardar los cambios';
    toast.error(moved ? `Cédula corregida, pero no se guardaron los demás cambios: ${msg}` : msg);
    if (moved) {
      emit('visitorUpdated');
      if (current === revision) emit('close');
    }
  } finally {
    if (current === revision) saving.value = false;
  }
}
const FIELD_LABELS: Record<string, string> = {
  cedula: 'Cédula',
  first_name: 'Nombre',
  last_name: 'Apellido',
  company: 'Empresa',
  job_title: 'Cargo',
  email: 'Email',
  phone: 'Teléfono',
  observations: 'Observaciones',
  isBlocked: 'Bloqueado',
};
const statusLabel = computed(() => props.visit?.status === 'active' ? 'Activa' : props.visit?.status === 'waiting' ? 'En Espera' : props.visit?.status === 'intermittent' ? 'Salida temporal' : props.visit?.status === 'cancelled' ? 'Cancelada' : 'Completada');
  const statusColor = computed(() => props.visit?.status === 'active'
    ? 'text-[color:var(--status-success)] bg-[color:var(--status-success)]/10 border-[color:var(--status-success)]/30'
    : props.visit?.status === 'waiting'
    ? 'text-[color:var(--status-warning)] bg-[color:var(--status-warning)]/10 border-[color:var(--status-warning)]/30'
    : props.visit?.status === 'cancelled'
    ? 'text-red-400 bg-red-400/10 border-red-400/30'
    : 'text-[color:var(--text-3)] bg-[color:var(--surface-3)] border-[color:var(--border-1)]');
</script>

<template>
  <Dialog v-if="isOpen && visit" :open="isOpen" @update:open="open => { if (!open) emit('close'); }">
    <DialogContent :showCloseButton="false" class="panel-tech p-0 gap-0 rounded-2xl w-[calc(100%-2rem)] max-w-4xl max-h-[90vh] overflow-hidden flex flex-col">
      <DialogDescription class="sr-only">Datos del visitante, fotografías e historial de la visita.</DialogDescription>
      <div class="absolute inset-x-0 top-0 h-0.5 bg-[color:var(--accent-0)]" />
      <div class="flex items-center justify-between px-6 py-4 border-b border-[color:var(--border-1)] flex-shrink-0">
        <div class="flex items-center gap-3">
          <UserCircle2 class="text-[color:var(--accent-0)]" :size="22" />
          <div>
            <DialogTitle class="text-base font-display uppercase tracking-[0.18em] text-[color:var(--text-1)]">{{ isEditMode ? 'Editar Visitante' : 'Detalles de la Visita' }}</DialogTitle>
          </div>
        </div>
        <div class="flex items-center gap-3">
          <span :class="`text-[10px] font-bold uppercase tracking-[0.18em] border px-2 py-1 rounded-full ${statusColor}`">{{ statusLabel }}</span>
          <Button @click="emit('close')" aria-label="Cerrar detalles" class="p-1.5 rounded-full text-[color:var(--text-3)] hover:text-[color:var(--text-1)] hover:bg-[color:var(--surface-2)] transition-colors">
            <X :size="18" />
          </Button>
        </div>
      </div>
      <div class="overflow-y-auto flex-1 p-6 space-y-5">
        <div class="bg-[color:var(--surface-2)] rounded-xl p-4 border border-[color:var(--border-0)] grid grid-cols-1 sm:grid-cols-3 gap-4">
          <InfoRow label="Visitante" :value="`${sanitizedFirstName} ${sanitizedLastName}`.trim() || '—'" />
          <InfoRow label="Documento" :value="sanitizedCedula" />
          <InfoRow label="Estado" :value="statusLabel" />
          <template v-if="visit.status === 'cancelled'">
            <InfoRow label="Motivo de cancelación" :value="visit.cancellation_reason || '—'" />
          </template>
        </div>
        <div class="grid grid-cols-1 md:grid-cols-[minmax(250px,320px)_1fr] gap-6">
          <div class="space-y-5">
            <div>
              <p class="text-[10px] font-semibold text-[color:var(--text-3)] uppercase tracking-[0.18em] mb-2"> Fotografía del Visitante </p>
              <template v-if="visitorPhotoUrl && !photoError">
                <div class="aspect-square w-full sm:w-56 rounded-xl overflow-hidden border border-[color:var(--border-1)] bg-[color:var(--surface-2)] shadow-inner">
                  <AuthenticatedImage :src="visitorPhotoUrl" :alt="`Foto de ${sanitizedFirstName}`" class="w-full h-full object-cover" @error="photoError = true" />
                </div>
              </template>
              <template v-else>
                <div class="aspect-square w-full sm:w-56 rounded-xl bg-[color:var(--surface-2)] flex flex-col items-center justify-center border border-dashed border-[color:var(--border-1)]">
                  <UserCircle2 class="text-[color:var(--text-3)] mb-2" :size="32" />
                  <span class="text-[color:var(--text-3)] text-xs uppercase tracking-wider">Sin foto</span>
                </div>
              </template>
            </div>
            <div>
              <p class="text-[10px] font-semibold text-[color:var(--text-3)] uppercase tracking-[0.18em] mb-2"> Identificación (Cédula / Carnet) </p>
              <p class="text-xs font-mono text-[color:var(--text-2)] mb-2">C.I. {{ sanitizedCedula }}</p>
              <template v-if="visitorIdPhotoUrl && !idPhotoError">
                <div class="aspect-video w-full rounded-xl overflow-hidden border border-[color:var(--border-1)] bg-[color:var(--surface-2)] shadow-inner">
                  <AuthenticatedImage :src="visitorIdPhotoUrl" :alt="`ID de ${sanitizedFirstName}`" class="w-full h-full object-contain" @error="idPhotoError = true" />
                </div>
              </template>
              <template v-else>
                <div class="aspect-video w-full rounded-xl bg-[color:var(--surface-2)] flex flex-col items-center justify-center border border-dashed border-[color:var(--border-1)]">
                  <FileText class="text-[color:var(--text-3)] mb-2" :size="28" />
                  <span class="text-[color:var(--text-3)] text-xs uppercase tracking-wider">Sin identificación</span>
                </div>
              </template>
            </div>
          </div>
          <div class="space-y-6">
            <div class="bg-[color:var(--surface-2)] rounded-xl p-4 border border-[color:var(--border-0)] space-y-4">
              <h3 class="text-[10px] font-bold text-[color:var(--accent-0)] uppercase tracking-[0.2em] border-b border-[color:var(--border-1)] pb-2"> Datos del Visitante </h3>
              <template v-if="isEditMode">
                <div class="space-y-3">
                  <div class="flex flex-col gap-0.5">
                    <span class="text-[10px] font-semibold text-[color:var(--text-3)] uppercase tracking-[0.18em]">Cédula (corregir si hubo un error)</span>
                    <div class="flex gap-2">
                      <select aria-label="Nacionalidad de la cédula" v-model="editFormData.cedula_prefix" class="input-tech px-3 py-2 rounded-lg text-sm font-mono text-[color:var(--text-1)] border border-[color:var(--border-1)] bg-[color:var(--surface-0)]">
                        <option v-for="p in [...new Set(['V', 'E', editFormData.cedula_prefix])]" :key="p" :value="p">{{ p }}-</option>
                      </select>
                      <Input type="text" inputmode="numeric" :maxlength="8" aria-label="Número de cédula" :model-value="editFormData.cedula_digits" @update:model-value="value => editFormData.cedula_digits = value.replace(/\D/g, '')" class="input-tech flex-1 px-3 py-2 rounded-lg text-sm font-mono text-[color:var(--text-1)] border border-[color:var(--border-1)] bg-[color:var(--surface-0)]" />
                    </div>
                  </div>
                  <div class="grid grid-cols-2 gap-3">
                    <EditField label="Nombre" v-model="editFormData.first_name" />
                    <EditField label="Apellido" v-model="editFormData.last_name" />
                  </div>
                  <EditField label="Empresa" v-model="editFormData.company" />
                  <div class="grid grid-cols-2 gap-3">
                    <EditField label="Cargo" v-model="editFormData.job_title" />
                    <EditField label="Teléfono" v-model="editFormData.phone" />
                  </div>
                  <EditField label="Email" v-model="editFormData.email" type="email" />
                  <div class="flex flex-col gap-0.5">
                    <span class="text-[10px] font-semibold text-[color:var(--text-3)] uppercase tracking-[0.18em]">Observaciones</span>
                    <Textarea v-model="editFormData.observations" :rows="2" class="input-tech px-3 py-2 rounded-lg text-sm text-[color:var(--text-1)] border border-[color:var(--border-1)] bg-[color:var(--surface-0)] focus:outline-none focus:ring-2 focus:ring-[color:var(--accent-0)]/20" />
                  </div>
                  <template v-if="canBlock">
                    <label class="flex items-center gap-2 cursor-pointer">
                      <input type="checkbox" :disabled="!canBlock" v-model="editFormData.isBlocked" class="rounded" />
                      <span class="text-sm text-[color:var(--text-1)]">Bloquear visitante</span>
                    </label>
                  </template>
                </div>
              </template>
              <template v-else>
                <div class="flex flex-col gap-0.5">
                  <span class="text-[10px] font-semibold text-[color:var(--text-3)] uppercase tracking-[0.18em]">Nombre Completo</span>
                  <span class="text-lg font-semibold text-[color:var(--text-1)]">{{ sanitizedFirstName }} {{ sanitizedLastName }}</span>
                </div>
                <InfoRow label="Documento (Cédula)" :value="sanitizedCedula" />
                <div class="grid grid-cols-2 gap-4">
                  <InfoRow :icon="Building2" label="Empresa" :value="sanitizedCompany" />
                  <InfoRow :icon="Briefcase" label="Cargo" :value="sanitizedJobTitle" />
                </div>
              </template>
            </div>
            <div class="bg-[color:var(--surface-2)] rounded-xl p-4 border border-[color:var(--border-0)] space-y-4">
              <h3 class="text-[10px] font-bold text-[color:var(--accent-0)] uppercase tracking-[0.2em] border-b border-[color:var(--border-1)] pb-2"> Detalles de la Visita </h3>
              <InfoRow :icon="UserCheck" label="Persona / Departamento a Visitar" :value="sanitizedPersonToVisit || '—'" iconClass="text-[color:var(--status-success)]" />
              <InfoRow :icon="Clock" label="Hora de Llegada" :value="visit.arrival_time ? new Date(visit.arrival_time).toLocaleString('es-VE', { dateStyle: 'medium', timeStyle: 'short' }) : visit.check_in_time ? new Date(visit.check_in_time).toLocaleString('es-VE', { dateStyle: 'medium', timeStyle: 'short' }) : '—'" iconClass="text-blue-400" />
              <InfoRow :icon="Clock" label="Hora de Entrada" :value="visit.entry_time ? new Date(visit.entry_time).toLocaleString('es-VE', { dateStyle: 'medium', timeStyle: 'short' }) : 'Pendiente'" iconClass="text-emerald-400" />
              <InfoRow :icon="Clock" label="Hora de Salida" :value="(visit.exit_time || visit.check_out_time || visit.check_out) ? new Date(visit.exit_time || visit.check_out_time || visit.check_out!).toLocaleString('es-VE', { dateStyle: 'medium', timeStyle: 'short' }) : 'Pendiente'" iconClass="text-amber-400" />
              <InfoRow :icon="FileText" label="Motivo de Visita" :value="sanitizedPurpose || '—'" iconClass="text-[color:var(--text-3)]" />
              <template v-if="(visit.target_department || visit.action || visit.department)">
                <div class="grid grid-cols-3 gap-3 pt-1 border-t border-[color:var(--border-1)]">
                  <template v-if="visit.target_department">
                    <InfoRow label="Área" :value="visit.target_department" />
                  </template>
                  <template v-if="visit.action">
                    <InfoRow label="Acción" :value="visit.action" />
                  </template>
                  <template v-if="visit.department">
                    <InfoRow label="Dpto." :value="visit.department" />
                  </template>
                </div>
              </template>
            </div>
            <div class="bg-[color:var(--surface-2)] rounded-xl p-4 border border-[color:var(--border-0)] space-y-4">
              <h3 class="text-[10px] font-bold text-[color:var(--accent-0)] uppercase tracking-[0.2em] border-b border-[color:var(--border-1)] pb-2"> Acompañante </h3>
              <template v-if="visit.companionName">
                <div class="flex items-center gap-2">
                  <span class="text-sm font-medium text-[color:var(--text-1)]">{{ visit.companionName }}{{ visit.companionCedula ? ` · ${visit.companionCedula}` : '' }}</span>
                </div>
              </template>
              <template v-else>
                <div class="flex items-center gap-2 opacity-50">
                  <Users :size="15" class="text-[color:var(--text-3)]" />
                  <span class="text-xs font-medium text-[color:var(--text-3)]">Sin acompañante</span>
                </div>
              </template>
            </div>
            <div class="bg-[color:var(--surface-2)] rounded-xl p-4 border border-[color:var(--border-0)] space-y-4">
              <h3 class="text-[10px] font-bold text-[color:var(--accent-0)] uppercase tracking-[0.2em] border-b border-[color:var(--border-1)] pb-2"> Vehículo </h3>
              <template v-if="visit.vehiclePlate">
                <InfoRow :icon="Car" label="Vehículo" :value="`${visit.vehicleBrand || ''} ${visit.vehicleModel || ''} · ${visit.vehiclePlate}`.trim()" />
              </template>
              <template v-else>
                <div class="flex items-center gap-2 opacity-50">
                  <Car :size="15" class="text-[color:var(--text-3)]" />
                  <span class="text-xs font-medium text-[color:var(--text-3)]">Sin vehículo</span>
                </div>
              </template>
            </div>
            <div class="bg-[color:var(--surface-2)] rounded-xl p-4 border border-[color:var(--border-0)] space-y-4">
              <h3 class="text-[10px] font-bold text-[color:var(--accent-0)] uppercase tracking-[0.2em] border-b border-[color:var(--border-1)] pb-2 flex items-center gap-2">
                <History :size="14" /> Ediciones
              </h3>
              <template v-if="editHistory.length > 0">
                <div class="overflow-x-auto">
                  <table class="w-full text-xs">
                    <thead>
                      <tr class="text-[color:var(--text-3)] border-b border-[color:var(--border-1)]">
                        <th class="text-left py-2 px-2 font-semibold uppercase tracking-wider">Campo</th>
                        <th class="text-left py-2 px-2 font-semibold uppercase tracking-wider">Valor Viejo</th>
                        <th class="text-left py-2 px-2 font-semibold uppercase tracking-wider">Valor Nuevo</th>
                        <th class="text-left py-2 px-2 font-semibold uppercase tracking-wider">Editado por</th>
                        <th class="text-left py-2 px-2 font-semibold uppercase tracking-wider">Fecha</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr v-for="entry in editHistory" :key="entry.id" class="border-b border-[color:var(--border-0)] hover:bg-[color:var(--surface-1)]/50">
                        <td class="py-2 px-2 font-medium text-[color:var(--text-1)]">{{ FIELD_LABELS[entry.field] || entry.field }}</td>
                        <td class="py-2 px-2 text-[color:var(--text-3)]">{{ entry.oldValue || '—' }}</td>
                        <td class="py-2 px-2 text-[color:var(--text-1)]">{{ entry.newValue || '—' }}</td>
                        <td class="py-2 px-2 text-[color:var(--text-2)]">{{ entry.editedByUsername }}</td>
                        <td class="py-2 px-2 text-[color:var(--text-3)]">{{ new Date(entry.editedAt).toLocaleString('es-VE', { dateStyle: 'short', timeStyle: 'short' }) }}</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </template>
              <template v-else>
                <div class="flex items-center gap-2 opacity-50">
                  <History :size="15" class="text-[color:var(--text-3)]" />
                  <span class="text-xs font-medium text-[color:var(--text-3)]">Sin ediciones registradas</span>
                </div>
              </template>
            </div>
          </div>
        </div>
      </div>
      <div class="px-6 py-4 border-t border-[color:var(--border-1)] flex justify-between items-center flex-shrink-0">
        <template v-if="isEditMode">
          <Button @click="handleCancelEdit" class="btn-ghost px-6" :disabled="saving"> Cancelar </Button>
          <Button @click="handleSaveEdit" :disabled="saving" class="btn-primary px-6 flex items-center gap-2">
            <Save :size="16" />{{ saving ? 'Guardando...' : 'Guardar Cambios' }}
          </Button>
        </template>
        <template v-else>
          <template v-if="canEdit">
            <Button :disabled="!canEdit" @click="handleEditClick" class="btn-primary px-6 flex items-center gap-2">
              <Pencil :size="16" /> Editar
            </Button>
          </template>
          <Button @click="emit('close')" class="btn-ghost px-6"> Cerrar </Button>
        </template>
      </div>
      <Dialog :open="showPasswordPrompt" @update:open="open => { if (!open) { showPasswordPrompt = false; editPassword = ''; } }">
        <DialogContent class="panel-tech rounded-2xl max-w-md p-6">
          <div class="absolute inset-x-0 top-0 h-0.5 bg-[color:var(--accent-0)] rounded-t-2xl" />
          <div class="flex items-center gap-3 mb-4">
            <div class="p-2 rounded-full bg-[color:var(--accent-0)]/10">
              <Lock class="text-[color:var(--accent-0)]" :size="20" />
            </div>
            <div>
              <DialogTitle class="text-base font-display uppercase tracking-[0.18em] text-[color:var(--text-1)]"> Contraseña de Edición </DialogTitle>
              <DialogDescription class="text-xs text-[color:var(--text-3)] mt-0.5"> Ingrese la contraseña para editar los datos del visitante </DialogDescription>
            </div>
          </div>
          <form autocomplete="off" @submit.prevent="handleVerifyPassword">
            <Input aria-label="Usuario que edita" type="text" name="username" autocomplete="username" :value="user?.username || ''" readonly class="input-tech mb-3" />
            <Input type="password" aria-label="Contraseña de edición" autocomplete="off" name="visitor-edit-password" v-model="editPassword" placeholder="••••••••" autofocus class="input-tech w-full px-4 py-3 rounded-lg text-sm text-[color:var(--text-1)] border border-[color:var(--border-1)] bg-[color:var(--surface-0)] focus:outline-none focus:ring-2 focus:ring-[color:var(--accent-0)]/20" />
            <div class="flex justify-end gap-3 mt-4">
              <Button type="button" @click="showPasswordPrompt = false; editPassword = '';" class="btn-ghost px-5" :disabled="verifyingPassword"> Cancelar </Button>
              <Button type="submit" :disabled="verifyingPassword" class="btn-primary px-5 flex items-center gap-2">{{ verifyingPassword ? 'Validando...' : 'Validar' }}</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </DialogContent>
  </Dialog>
</template>
