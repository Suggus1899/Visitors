<script setup lang="ts">
import { computed, onMounted, reactive, ref, unref, watch } from 'vue';
import { useRouter } from 'vue-router';
import api from '../services/api.v1';
import { useAuth } from '../composables/useAuth';
import Button from './ui/Button.vue';

type ArcoRequest = {
  id: number;
  requestType: string;
  subjectCedula?: string | null;
  requestedByName: string;
  contactEmail?: string | null;
  reason?: string | null;
  status: 'pending' | 'in_progress' | 'completed' | 'rejected';
  createdAt: string;
  resolutionNotes?: string | null;
};

type SubjectAccess = {
  visitor: { cedula?: string; firstName?: string; lastName?: string; company?: string; email?: string | null; phone?: string | null };
  visits: { id: number; status: string; purpose: string; personToVisit: string; checkInTime?: string | null; checkOutTime?: string | null }[];
};

const statusLabels: Record<ArcoRequest['status'], string> = {
  pending: 'Pendiente', in_progress: 'En proceso', completed: 'Completada', rejected: 'Rechazada',
};
const correctionFields = [
  ['firstName', 'Nombres'], ['lastName', 'Apellidos'], ['company', 'Empresa'],
  ['jobTitle', 'Cargo'], ['email', 'Correo'], ['phone', 'Teléfono'],
] as const;

const { user } = useAuth();
const router = useRouter();
const role = computed(() => unref(user)?.role);
const canCreate = computed(() => ['operador', 'admin', 'root'].includes(role.value || ''));
const canRead = computed(() => ['admin', 'root', 'auditor'].includes(role.value || ''));
const canRectify = canCreate;
const canManage = computed(() => ['admin', 'root'].includes(role.value || ''));

const requests = ref<ArcoRequest[]>([]);
const requestPage = ref(1);
const requestPages = ref(1);
const cedula = ref('');
const requestedByName = ref('');
const contactEmail = ref('');
const requestType = ref<'access' | 'rectification' | 'cancellation' | 'opposition'>('access');
const reason = ref('');
const profile = ref<SubjectAccess | null>(null);
const verificationConfirmed = ref(false);
const verificationMethod = ref('');
const editPassword = ref('');
const correction = reactive({ firstName: '', lastName: '', company: '', jobTitle: '', email: '', phone: '' });
const busy = ref(false);
const message = ref('');
const error = ref('');

const apiMessage = (cause: unknown, fallback: string) =>
  (cause as { response?: { data?: { error?: { message?: string } } } }).response?.data?.error?.message || fallback;

function onCedulaInput() {
  profile.value = null;
  verificationConfirmed.value = false;
  verificationMethod.value = '';
  editPassword.value = '';
  for (const [key] of correctionFields) correction[key] = '';
}

async function loadRequests() {
  if (!canRead.value) return;
  try {
    const response = await api.get(`/privacy/arco-requests?page=${requestPage.value}&limit=20`);
    requests.value = response.data.data.requests || [];
    requestPages.value = Math.max(1, response.data.data.pagination?.pages || 1);
    error.value = '';
  } catch {
    error.value = 'No se pudieron cargar las solicitudes de privacidad.';
  }
}

onMounted(loadRequests);
watch(requestPage, loadRequests);

async function submitRequest() {
  busy.value = true; error.value = ''; message.value = '';
  try {
    await api.post('/privacy/arco-requests', {
      requestType: requestType.value, cedula: cedula.value,
      requestedByName: requestedByName.value, contactEmail: contactEmail.value, reason: reason.value,
    });
    message.value = 'Solicitud registrada.';
    reason.value = '';
    if (canRead.value) await loadRequests();
  } catch (cause) {
    error.value = apiMessage(cause, 'No se pudo registrar la solicitud.');
  } finally { busy.value = false; }
}

async function lookupSubject() {
  if (!cedula.value.trim()) return;
  busy.value = true; error.value = ''; message.value = ''; profile.value = null;
  try {
    const subject = cedula.value.trim();
    const response = await api.get(`/privacy/subjects/${encodeURIComponent(subject)}`);
    if (subject === cedula.value.trim()) profile.value = response.data.data;
  } catch (cause) {
    error.value = apiMessage(cause, 'No se pudo consultar la información.');
  } finally { busy.value = false; }
}

async function rectifySubject() {
  const fields = Object.fromEntries(
    Object.entries(correction).filter(([, value]) => value.trim()).map(([key, value]) => [key, value.trim()]),
  );
  if (!Object.keys(fields).length) { error.value = 'Indica al menos un dato que deba rectificarse.'; return; }
  busy.value = true; error.value = ''; message.value = '';
  try {
    await api.patch(`/privacy/subjects/${encodeURIComponent(cedula.value.trim())}`, { editPassword: editPassword.value, ...fields });
    Object.assign(correction, { firstName: '', lastName: '', company: '', jobTitle: '', email: '', phone: '' });
    // lookupSubject clears messages, so refresh first and announce success afterwards.
    if (canRead.value) await lookupSubject();
    message.value = 'Datos rectificados y cambio auditado.';
  } catch (cause) {
    error.value = apiMessage(cause, 'No se pudieron rectificar los datos.');
  } finally { editPassword.value = ''; busy.value = false; }
}

async function cancelSubject() {
  if (!verificationConfirmed.value || !verificationMethod.value.trim()) return;
  busy.value = true; error.value = ''; message.value = '';
  try {
    await api.delete(`/privacy/subjects/${encodeURIComponent(cedula.value.trim())}`, {
      data: { identityVerified: true, verificationMethod: verificationMethod.value.trim() },
    });
    message.value = 'Datos personales cancelados; los eventos se conservaron anonimizados.';
    profile.value = null; verificationConfirmed.value = false; verificationMethod.value = '';
    await loadRequests();
  } catch (cause) {
    const response = (cause as { response?: { status: number; data?: { error?: { code?: string } } } }).response;
    error.value = response?.status === 409 && response.data?.error?.code === 'OPEN_VISIT_EXISTS'
      ? 'Cierre las visitas abiertas antes de cancelar los datos'
      : apiMessage(cause, 'No se pudieron cancelar los datos personales.');
  } finally { busy.value = false; }
}

async function updateStatus(item: ArcoRequest, status: ArcoRequest['status']) {
  busy.value = true; error.value = ''; message.value = '';
  try {
    await api.patch(`/privacy/arco-requests/${item.id}/status`, { status });
    await loadRequests();
    message.value = `Solicitud #${item.id}: ${statusLabels[status].toLowerCase()}.`;
  } catch {
    error.value = 'No se pudo actualizar el estado de la solicitud.';
  } finally { busy.value = false; }
}
</script>

<template>
  <main class="min-h-screen bg-[color:var(--bg-0)] px-4 py-8 text-[color:var(--text-1)]">
    <div class="mx-auto max-w-6xl space-y-6">
      <header class="flex flex-wrap items-center justify-between gap-3 panel-tech rounded-xl p-5">
        <div>
          <h1 class="text-2xl font-display uppercase tracking-[0.16em]">Privacidad y solicitudes ARCO</h1>
          <p class="text-sm text-[color:var(--text-3)]">Acceso, rectificación, cancelación y oposición de datos personales.</p>
        </div>
        <Button class="btn-ghost border border-[color:var(--border-1)] px-4 py-2" @click="router.back()">Volver</Button>
      </header>
      <p v-if="message" role="status" class="rounded-lg border border-emerald-500/40 bg-emerald-500/10 p-3 text-emerald-200">{{ message }}</p>
      <p v-if="error" role="alert" class="rounded-lg border border-red-500/40 bg-red-500/10 p-3 text-red-200">{{ error }}</p>

      <section v-if="canCreate" class="panel-tech rounded-xl p-5" aria-labelledby="arco-create-title">
        <h2 id="arco-create-title" class="mb-4 text-lg font-semibold">Registrar solicitud</h2>
        <form class="grid gap-4 md:grid-cols-2" @submit.prevent="submitRequest">
          <label class="space-y-1 text-sm">Cédula de la persona<input v-model="cedula" class="input-tech w-full" required @input="onCedulaInput" /></label>
          <label class="space-y-1 text-sm">Tipo de solicitud
            <select v-model="requestType" class="input-tech w-full">
              <option value="access">Acceso</option><option value="rectification">Rectificación</option>
              <option value="cancellation">Cancelación</option><option value="opposition">Oposición</option>
            </select>
          </label>
          <label class="space-y-1 text-sm">Nombre de quien solicita<input v-model="requestedByName" class="input-tech w-full" maxlength="120" required /></label>
          <label class="space-y-1 text-sm">Correo de contacto<input v-model="contactEmail" class="input-tech w-full" type="email" maxlength="200" /></label>
          <label class="space-y-1 text-sm md:col-span-2">Detalle de la solicitud<textarea v-model="reason" class="input-tech w-full" maxlength="1000" rows="3" /></label>
          <div class="md:col-span-2">
            <Button type="submit" :disabled="busy || !requestedByName.trim()" class="btn-tech px-4 py-2">Registrar solicitud</Button>
          </div>
        </form>
      </section>

      <section v-if="canRead || canRectify || canManage" class="panel-tech space-y-4 rounded-xl p-5" aria-labelledby="subject-actions-title">
        <div>
          <h2 id="subject-actions-title" class="text-lg font-semibold">Gestión de información personal</h2>
          <p class="text-sm text-[color:var(--text-3)]">Las acciones dependen del rol y se validan también en el servidor.</p>
        </div>
        <label v-if="!canCreate" class="block max-w-sm space-y-1 text-sm">Cédula de la persona<input v-model="cedula" class="input-tech w-full" required @input="onCedulaInput" /></label>
        <div v-if="canRead || canManage" class="flex flex-wrap gap-3">
          <Button :disabled="busy || !cedula.trim()" class="btn-ghost border border-[color:var(--border-1)] px-4 py-2" @click="lookupSubject">Consultar información e historial</Button>
        </div>
        <div v-if="profile" class="space-y-3 rounded-lg border border-[color:var(--border-1)] bg-[color:var(--surface-1)] p-4">
          <h3 class="font-semibold">{{ profile.visitor.firstName }} {{ profile.visitor.lastName }} · {{ profile.visitor.company }}</h3>
          <p class="text-sm text-[color:var(--text-3)]">{{ profile.visitor.cedula }} · {{ profile.visitor.email || 'Sin correo' }} · {{ profile.visitor.phone || 'Sin teléfono' }}</p>
          <h4 class="font-medium">Historial de visitas</h4>
          <ul v-if="profile.visits.length" class="space-y-2">
            <li v-for="visit in profile.visits" :key="visit.id" class="rounded border border-[color:var(--border-1)] p-2 text-sm">{{ visit.status }} · {{ visit.purpose }} · {{ visit.personToVisit }}</li>
          </ul>
          <p v-else class="text-sm text-[color:var(--text-3)]">No hay visitas registradas.</p>
        </div>

        <details v-if="canRectify" class="rounded-lg border border-[color:var(--border-1)] p-4">
          <summary class="cursor-pointer font-medium">Rectificar datos del visitante</summary>
          <form class="mt-4 grid gap-3 md:grid-cols-2" @submit.prevent="rectifySubject">
            <label v-for="[field, label] in correctionFields" :key="field" class="space-y-1 text-sm">{{ label }}
              <input v-model="correction[field]" class="input-tech w-full" :type="field === 'email' ? 'email' : 'text'" />
            </label>
            <label class="space-y-1 text-sm md:col-span-2">Contraseña de edición<input v-model="editPassword" class="input-tech w-full" type="password" autocomplete="off" required /></label>
            <div class="md:col-span-2">
              <Button type="submit" :disabled="busy || !cedula.trim() || !editPassword" class="btn-tech px-4 py-2">Guardar rectificación</Button>
            </div>
          </form>
        </details>

        <details v-if="canManage" class="rounded-lg border border-red-500/30 p-4">
          <summary class="cursor-pointer font-medium text-red-200">Cancelar datos personales</summary>
          <form class="mt-4 space-y-3" @submit.prevent="cancelSubject">
            <label class="flex items-start gap-2 text-sm"><input v-model="verificationConfirmed" type="checkbox" required /><span>Confirmo que completé el procedimiento de verificación de identidad de la persona.</span></label>
            <label class="block space-y-1 text-sm">Procedimiento aplicado<input v-model="verificationMethod" class="input-tech w-full" maxlength="100" required placeholder="Describe la evidencia consultada sin copiar datos personales" /></label>
            <Button type="submit" :disabled="busy || !cedula.trim() || !verificationConfirmed || !verificationMethod.trim()" class="border border-red-400 bg-red-500/10 px-4 py-2 text-red-200">Confirmar cancelación de datos</Button>
          </form>
        </details>
      </section>

      <section v-if="canRead" class="panel-tech rounded-xl p-5" aria-labelledby="arco-list-title">
        <div class="mb-4 flex items-center justify-between gap-3">
          <h2 id="arco-list-title" class="text-lg font-semibold">Solicitudes recibidas</h2>
          <Button :disabled="busy" class="btn-ghost border border-[color:var(--border-1)] px-3 py-1.5" @click="loadRequests">Actualizar</Button>
        </div>
        <p v-if="requests.length === 0" class="text-sm text-[color:var(--text-3)]">No hay solicitudes para mostrar.</p>
        <div v-else class="overflow-x-auto">
          <table class="w-full text-left text-sm">
            <thead><tr><th class="p-2">Tipo</th><th class="p-2">Persona</th><th class="p-2">Solicitante</th><th class="p-2">Fecha</th><th class="p-2">Estado</th></tr></thead>
            <tbody>
              <tr v-for="item in requests" :key="item.id" class="border-t border-[color:var(--border-1)]">
                <td class="p-2">{{ item.requestType }}</td>
                <td class="p-2">{{ item.subjectCedula || 'Anonimizado' }}</td>
                <td class="p-2">{{ item.requestedByName }}</td>
                <td class="p-2">{{ new Date(item.createdAt).toLocaleDateString('es-VE') }}</td>
                <td class="p-2">
                  <select v-if="canManage" :aria-label="`Estado de solicitud ${item.id}`" class="input-tech" :value="item.status" :disabled="busy" @change="updateStatus(item, ($event.target as HTMLSelectElement).value as ArcoRequest['status'])">
                    <option v-for="(label, value) in statusLabels" :key="value" :value="value">{{ label }}</option>
                  </select>
                  <template v-else>{{ statusLabels[item.status] }}</template>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <nav v-if="requestPages > 1" aria-label="Páginas de solicitudes ARCO" class="flex items-center justify-center gap-4 pt-3">
          <Button :disabled="requestPage === 1 || busy" class="btn-ghost border border-[color:var(--border-1)] px-3 py-1.5" @click="requestPage = Math.max(1, requestPage - 1)">Anterior</Button>
          <span aria-live="polite" class="text-sm text-[color:var(--text-3)]">Página {{ requestPage }} de {{ requestPages }}</span>
          <Button :disabled="requestPage === requestPages || busy" class="btn-ghost border border-[color:var(--border-1)] px-3 py-1.5" @click="requestPage = Math.min(requestPages, requestPage + 1)">Siguiente</Button>
        </nav>
      </section>
    </div>
  </main>
</template>
