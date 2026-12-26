<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue';
import { UserPlus } from 'lucide-vue-next';
import type { AxiosError } from 'axios';
import type { Visitor, VisitorWithHistory } from '../types';
import { VisitService } from '../services/api.v1';
import { API_URL } from '../config/env';
import toast from '../utils/toast';
import { useSoundFeedback } from '../composables/useSoundFeedback';
import { useVisitorQuery, useUpdateVisitorMutation } from '../composables/useVisitQueries';
import Input from './ui/Input.vue';
import VisitorHistoryModal from './VisitorHistoryModal.vue';
import BlockVisitorAlert from './BlockVisitorAlert.vue';
import WizardProgress from './visit/WizardProgress.vue';
import VisitorLookupStep from './visit/VisitorLookupStep.vue';
import VisitorInfoStep, { COUNTRY_CODES } from './visit/VisitorInfoStep.vue';
import VehicleInfoStep from './visit/VehicleInfoStep.vue';
import VisitDetailsStep from './visit/VisitDetailsStep.vue';

const emit = defineEmits<{ visitAdded: [] }>();
const { playSuccess, playError } = useSoundFeedback();
const updateVisitor = useUpdateVisitorMutation();

const INITIAL_FORM_DATA = {
  first_name: '',
  last_name: '',
  company: '',
  job_title: '',
  phone: '',
  photo_url: '',
  id_photo_url: '',
  reason: '',

  target_department: '',
  host_person: '',

  has_vehicle: false,
  vehicle_brand: '',
  vehicle_model: '',
  vehicle_plate: '',
  department: '',
  consent_accepted: false
};


const formData = reactive({ ...INITIAL_FORM_DATA });
const currentStep = ref(1);
const cedula = ref('');
const nationality = ref<'V' | 'E'>('V');
const editPassword = ref('');
const showHistory = ref(false);
const phoneCode = ref('+58');
const visitAction = ref<'Carga' | 'Descarga' | 'Ninguna'>('Ninguna');
const loading = ref(false);
const companySuggestions = ref<string[]>([]);
const showSuggestions = ref(false);
const showBlockedAlert = ref(false);
const originalVisitor = ref<Visitor | null>(null);
const prefixedCedula = computed(() => nationality.value + '-' + cedula.value);
const fullCedula = computed(() => /^\d{7,8}$/.test(cedula.value) ? prefixedCedula.value : null);
const { data: visitorData, isLoading: isLoadingVisitor, refetch } = useVisitorQuery(fullCedula, true);
const history = computed(() => visitorData.value && 'history' in visitorData.value ? visitorData.value.history : []);
const cedulaError = computed(() => cedula.value && !fullCedula.value ? 'La cédula debe tener 7-8 dígitos' : '');
let lookupVersion = 0;
let blurTimer: number | undefined;
onBeforeUnmount(() => {
  lookupVersion++;
  window.clearTimeout(blurTimer);
});

onMounted(async () => {
  try {
    companySuggestions.value = await VisitService.getCompanies() || [];
  } catch {
    // El registro funciona también sin sugerencias.
  }
});

watch(visitorData, visitor => {
  showBlockedAlert.value = !!visitor?.isBlocked;
  if (showBlockedAlert.value) playError();
}, { immediate: true });

function changeCedula(value: string, prefix = nationality.value) {
  lookupVersion++;
  loading.value = false;
  cedula.value = value.replace(/\D/g, '');
  nationality.value = prefix;
  originalVisitor.value = null;
  Object.assign(formData, INITIAL_FORM_DATA);
  visitAction.value = 'Ninguna';
  editPassword.value = '';
  phoneCode.value = '+58';
  showHistory.value = false;
  showSuggestions.value = false;
  showBlockedAlert.value = false;
}

function fillProfile(visitor: Visitor) {
  const path = API_URL + '/visitors/' + encodeURIComponent(visitor.cedula ?? '');
  const photo_url = visitor.cedula ? path + '/photo?t=' + Date.now() : '';
  const id_photo_url = visitor.cedula ? path + '/id-photo?t=' + Date.now() : '';
  const code = COUNTRY_CODES.find(country => visitor.phone?.startsWith(country.code))?.code;
  phoneCode.value = code || '+58';
  originalVisitor.value = { ...visitor, photo_url, id_photo_url };
  Object.assign(formData, {
    first_name: visitor.first_name || '',
    last_name: visitor.last_name || '',
    company: visitor.company || '',
    job_title: visitor.job_title || '',
    phone: visitor.phone?.slice(code?.length ?? 0) || '',
    photo_url,
    id_photo_url,
  });
}

async function search(openHistory = false) {
  if (!fullCedula.value) {
    toast.error(openHistory ? 'Ingrese una cédula válida primero' : 'Ingrese una cédula válida (7-8 dígitos)');
    return;
  }
  const version = ++lookupVersion;
  loading.value = true;
  try {
    const result = await refetch();
    if (version !== lookupVersion) return;
    if (result.error) throw result.error;
    const visitor = result.data as VisitorWithHistory | null;
    if (visitor && !openHistory) fillProfile(visitor);
    const previous = visitor?.history?.[0];
    if (previous) {
      formData.reason = previous.purpose || formData.reason;
      formData.target_department = previous.targetDepartment || formData.target_department;
      formData.host_person = previous.hostPerson || formData.host_person;
      formData.department = previous.targetDepartment || formData.department;
      formData.has_vehicle = !!previous.vehiclePlate || formData.has_vehicle;
      formData.vehicle_brand = previous.vehicleBrand || formData.vehicle_brand;
      formData.vehicle_model = previous.vehicleModel || formData.vehicle_model;
      formData.vehicle_plate = previous.vehiclePlate || formData.vehicle_plate;
      formData.photo_url = previous.photo_url || formData.photo_url;
      formData.id_photo_url = previous.id_photo_url || formData.id_photo_url;
      visitAction.value = previous.action || 'Ninguna';
      toast.success(openHistory ? 'Datos de visita previa cargados' : 'Visitante encontrado con datos de visita previa');
    } else if (!openHistory) {
      if (visitor) toast.success('Visitante encontrado');
      else toast.error('Visitante no encontrado');
    }
    showHistory.value = openHistory;
  } catch {
    if (version === lookupVersion) toast.error(openHistory ? 'Error al cargar datos' : 'Error al buscar visitante. Comprueba la conexión y vuelve a intentarlo.');
  } finally {
    if (version === lookupVersion) loading.value = false;
  }
}

function updateField(field: string, value: string | boolean) {
  Object.assign(formData, { [field]: value });
}

function focusCompany() {
  window.clearTimeout(blurTimer);
  showSuggestions.value = !!formData.company;
}

function blurCompany() {
  blurTimer = window.setTimeout(() => { showSuggestions.value = false; }, 200);
}

const getInputClass = (valid: boolean | null) =>
  `input-tech ${valid === null ? 'border-[color:var(--border-1)]' : (valid ? 'border-[color:var(--accent-0)] ring-2 ring-[color:var(--accent-0)]/20' : 'border-red-400 ring-2 ring-red-500/20')}`;

function validText(value: string) {
  return value ? value.trim().length >= 2 : null;
}

const validation = computed(() => ({
  cedula: cedula.value ? !!fullCedula.value : null,
  first_name: validText(formData.first_name),
  last_name: validText(formData.last_name),
  company: validText(formData.company),
  phone: formData.phone ? formData.phone.length >= 7 : null,
}));
const canProceedStep1 = computed(() => !!(validation.value.cedula && validation.value.first_name && validation.value.last_name));
const canProceedStep2 = computed(() => !!validation.value.company);
const canProceedStep3 = computed(() => !formData.has_vehicle || (formData.vehicle_plate.length > 2 && formData.vehicle_brand.length > 2));
const canSubmit = computed(() => canProceedStep1.value && canProceedStep2.value && canProceedStep3.value
  && !!formData.target_department.trim() && !!formData.host_person.trim() && !!formData.reason.trim() && formData.consent_accepted);

function withPrefix(phone?: string | null, prefix = '+58') {
  return !phone || phone.startsWith('+') ? phone || '' : prefix + phone;
}
const fullPhone = computed(() => withPrefix(formData.phone, phoneCode.value));
const profileChanged = computed(() => {
  const original = originalVisitor.value;
  if (!original) return false;
  const fields = ['first_name', 'last_name', 'company', 'job_title', 'photo_url', 'id_photo_url'] as const;
  return fields.some(field => formData[field] !== (original[field] || '')) || fullPhone.value !== withPrefix(original.phone);
});

async function submit(status: 'active' | 'waiting') {
  if (loading.value || !canSubmit.value) return;
  loading.value = true;
  try {
    const { first_name, last_name, company, job_title, photo_url, id_photo_url } = formData;
    const photoBase64 = photo_url.startsWith('data:') ? photo_url : undefined;
    const idPhotoBase64 = id_photo_url.startsWith('data:') ? id_photo_url : undefined;
    const phone = fullPhone.value;
    if (profileChanged.value) {
      if (!editPassword.value) throw new Error('Ingrese la contraseña de edición para guardar los cambios');
      await updateVisitor.mutateAsync({
        cedula: prefixedCedula.value,
        data: { editPassword: editPassword.value, first_name, last_name, company, job_title, phone: phone || null, photoBase64, idPhotoBase64 },
      });
      toast.success('Datos del visitante actualizados');
    }

    await VisitService.checkIn({
      visitorCedula: prefixedCedula.value,
      consent: { accepted: formData.consent_accepted, policyVersion: '1.0', acceptedAt: new Date().toISOString() },
      visitorData: { firstName: first_name, lastName: last_name, company, jobTitle: job_title, phone, photoBase64, idPhotoBase64 },
      purpose: formData.reason.trim(),
      personToVisit: formData.host_person,
      targetDepartment: formData.target_department,
      hostPerson: formData.host_person,
      notes: '',
      status,
      action: visitAction.value,
      vehicleBrand: formData.has_vehicle ? formData.vehicle_brand : undefined,
      vehicleModel: formData.has_vehicle ? formData.vehicle_model : undefined,
      vehiclePlate: formData.has_vehicle ? formData.vehicle_plate : undefined,
      department: formData.target_department,
    });
    playSuccess();
    toast.success(status === 'waiting'
      ? '¡Visita puesta en espera! Se mantendrá en la lista de pendientes.'
      : '¡Entrada registrada correctamente!');
    changeCedula('', 'V');
    currentStep.value = 1;
    emit('visitAdded');
  } catch (err) {
    playError();
    const data = (err as AxiosError<{ message?: string; error?: { message: string } }>).response?.data;
    toast.error(data?.error?.message || data?.message || (err instanceof Error && err.message) || 'Error al registrar la visita. Intente nuevamente.');
  } finally {
    editPassword.value = '';
    loading.value = false;
  }
}
</script>

<template>
  <div class="panel-tech p-6 rounded-2xl relative overflow-hidden">
    <div class="absolute inset-x-0 top-0 h-1 bg-[color:var(--accent-0)]" />
    <div v-if="showBlockedAlert" class="mb-4 animate-slideUp">
      <BlockVisitorAlert :observations="visitorData?.observations || ''" @dismiss="showBlockedAlert = false" />
    </div>
    <div v-else-if="history.length" class="mb-4 p-3 bg-[color:var(--surface-2)] rounded-lg border border-[color:var(--border-1)] animate-slideUp">
      <p class="text-xs text-[color:var(--text-2)] mb-2">
        Historial: <strong class="text-[color:var(--text-1)]">{{ history.length }}</strong> {{ history.length === 1 ? 'visita previa' : 'visitas previas' }}
      </p>
      <div class="flex flex-wrap gap-1">
        <span v-for="(visit, i) in history.slice(0, 3)" :key="i" class="text-[10px] px-2 py-0.5 rounded bg-[color:var(--surface-1)] text-[color:var(--text-3)]">
          {{ visit.purpose }} · {{ new Date(visit.checkInTime).toLocaleDateString() }}
        </span>
        <span v-if="history.length > 3" class="text-[10px] px-2 py-0.5 rounded bg-[color:var(--surface-1)] text-[color:var(--text-3)]">
          +{{ history.length - 3 }} más
        </span>
      </div>
    </div>
    <VisitorHistoryModal
      :cedula="prefixedCedula"
      :visitor-name="(formData.first_name + ' ' + formData.last_name).trim() || 'Visitante'"
      :is-open="showHistory"
      :company="formData.company"
      :photo-url="formData.photo_url || undefined"
      @close="showHistory = false"
    />
    <h2 class="text-lg font-display uppercase tracking-[0.2em] mb-4 flex items-center text-[color:var(--text-1)]">
      <UserPlus class="mr-2 text-[color:var(--accent-0)]" /> Registrar Entrada
    </h2>
    <WizardProgress :current-step="currentStep" />

    <form @submit.prevent>
      <VisitorLookupStep
        v-if="currentStep === 1"
        :cedula="cedula"
        :nationality="nationality"
        :cedula-error="cedulaError"
        :form-data="formData"
        :validation="validation"
        :loading="loading || isLoadingVisitor"
        :can-proceed="canProceedStep1 && !loading"
        :get-input-class="getInputClass"
        @cedula-change="changeCedula"
        @search="search()"
        @form-data-change="updateField"
        @show-history="search(true)"
        @next="currentStep = 2"
      />
      <VisitorInfoStep
        v-else-if="currentStep === 2"
        :form-data="formData"
        :phone-code="phoneCode"
        :company-suggestions="companySuggestions"
        :show-suggestions="showSuggestions"
        :validation="validation"
        :can-proceed="canProceedStep2"
        :get-input-class="getInputClass"
        @company-change="formData.company = $event; focusCompany()"
        @company-focus="focusCompany"
        @company-blur="blurCompany"
        @select-company="formData.company = $event; showSuggestions = false"
        @form-data-change="updateField"
        @phone-code-change="phoneCode = $event"
        @next="currentStep = 3"
        @prev="currentStep = 1"
      />
      <VehicleInfoStep
        v-else-if="currentStep === 3"
        :form-data="formData"
        :can-proceed="canProceedStep3"
        :get-input-class="getInputClass"
        @form-data-change="updateField"
        @next="currentStep = 4"
        @prev="currentStep = 2"
      />
      <fieldset v-else :disabled="loading" class="min-w-0">
        <label v-if="profileChanged" class="block text-sm mb-4">Contraseña de edición
          <Input v-model="editPassword" type="password" autocomplete="off" class="input-tech" />
        </label>
        <VisitDetailsStep
          :form-data="formData"
          :loading="loading"
          :can-submit="canSubmit"
          :get-input-class="getInputClass"
          :visit-action="visitAction"
          @form-data-change="updateField"
          @photo-capture="formData.photo_url = $event"
          @photo-retake="formData.photo_url = ''"
          @id-photo-capture="formData.id_photo_url = $event"
          @id-photo-retake="formData.id_photo_url = ''"
          @prev="currentStep = 3"
          @save-status="submit"
          @visit-action-change="visitAction = $event"
        />
      </fieldset>
    </form>
  </div>
</template>
