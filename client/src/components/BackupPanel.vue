<script setup lang="ts">
import Dialog from './ui/Dialog.vue';
import DialogContent from './ui/DialogContent.vue';
import DialogTitle from './ui/DialogTitle.vue';
import DialogDescription from './ui/DialogDescription.vue';
import Input from './ui/Input.vue';
import Button from './ui/Button.vue';
import api from '../services/api.v1';
import {
  Database,
  Clock,
  FolderOpen,
  Play,
  RefreshCw,
  RotateCcw,
  CheckCircle,
  XCircle,
  AlertTriangle,
  Lock,
} from 'lucide-vue-next';
import { ref, onMounted } from 'vue';
interface Backup {
  name: string;
  date: string;
}

interface SchedulerStatus {
  running: boolean;
  nextRun: string;
}

const backups = ref<Backup[]>([]);
const scheduler = ref<SchedulerStatus | null>(null);
const loading = ref(true);
const running = ref(false);
const message = ref<{ type: 'success' | 'error'; text: string } | null>(null);

// Restore modal state
const restoreModal = ref<{ open: boolean; backupName: string; password: string }>({
  open: false,
  backupName: '',
  password: '',
});
const restoring = ref(false);

const fetchBackups = async () => {
  try {
    loading.value = true;
    const response = await api.get('/backups');
    backups.value = response.data.data || [];
    scheduler.value = null;
  } catch {
    message.value = {
      type: 'error',
      text: 'No se pudieron cargar los respaldos. Pulsa Actualizar para volver a intentarlo.',
    };
  } finally {
    loading.value = false;
  }
};

onMounted(fetchBackups);

const runBackup = async () => {
  try {
    running.value = true;
    message.value = null;
    const response = await api.post('/backups', {});

    if (response.data?.success) {
      message.value = {
        type: 'success',
        text: 'Backup completado exitosamente.',
      };
      fetchBackups();
    }
  } catch (err: unknown) {
    let errorMsg = 'Error al crear el backup';
    if (err && typeof err === 'object' && 'response' in err) {
      const axiosErr = err as { response?: { data?: { error?: { message?: string } } } };
      if (axiosErr.response?.data?.error?.message) errorMsg = axiosErr.response.data.error.message;
    }
    message.value = { type: 'error', text: errorMsg };
  } finally {
    running.value = false;
  }
};

const openRestoreModal = (backupName: string) => {
  restoreModal.value = { open: true, backupName, password: '' };
};

const closeRestoreModal = () => {
  restoreModal.value = { open: false, backupName: '', password: '' };
};

const handleRestore = async () => {
  if (restoring.value) return;
  if (!restoreModal.value.password.trim()) {
    message.value = { type: 'error', text: 'Ingrese la contraseña de restauración' };
    return;
  }

  try {
    restoring.value = true;
    message.value = null;

    const response = await api.post(`/backups/${encodeURIComponent(restoreModal.value.backupName)}/restore`, {
      restorePassword: restoreModal.value.password,
    });

    if (response.data?.success) {
      message.value = { type: 'success', text: 'Backup restaurado exitosamente. La página se recargará...' };
      closeRestoreModal();
      setTimeout(() => window.location.reload(), 2000);
    }
  } catch (err: unknown) {
    let errorMsg = 'Error al restaurar el backup';
    if (err && typeof err === 'object' && 'response' in err) {
      const axiosErr = err as { response?: { status?: number; data?: { error?: { message?: string } } } };
      if (axiosErr.response?.data?.error?.message) errorMsg = axiosErr.response.data.error.message;
      if (axiosErr.response?.status === 401) errorMsg = 'Contraseña de restauración incorrecta';
    }
    message.value = { type: 'error', text: errorMsg };
  } finally {
    restoring.value = false;
  }
};

const formatDate = (dateStr: string) => {
  return new Date(dateStr).toLocaleDateString('es-ES', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
};
</script>

<template>
  <div class="panel-tech rounded-lg p-5">
    <div class="flex justify-between items-center mb-4">
      <h3 class="font-display uppercase tracking-[0.18em] text-[color:var(--text-1)] flex items-center gap-2">
        <Database :size="20" class="text-[color:var(--accent-0)]" />
        Panel de Respaldos
      </h3>
      <div class="flex items-center gap-2">
        <Button @click="fetchBackups" class="btn-ghost px-2.5 py-2" title="Actualizar">
          <RefreshCw :size="18" />
        </Button>
        <Button
          @click="runBackup"
          :disabled="running"
          class="btn-tech px-4 py-2 disabled:opacity-50 w-auto flex items-center justify-center gap-2"
        >
          <template v-if="running">
            <RefreshCw :size="16" class="animate-spin" />
            Creando... </template
          ><template v-else>
            <Play :size="16" />
            Ejecutar Backup
          </template>
        </Button>
      </div>
    </div>

    <template v-if="scheduler"
      ><div
        class="bg-[color:var(--surface-2)] rounded-lg p-3 mb-4 flex items-center justify-between border border-[color:var(--border-1)]"
      >
        <div class="flex items-center gap-2">
          <Clock :size="16" class="text-[color:var(--text-3)]" />
          <span class="text-sm text-[color:var(--text-2)]">Próximo backup automático:</span>
          <span class="text-sm font-medium text-[color:var(--text-1)]">{{ scheduler.nextRun }}</span>
        </div>
        <span
          :class="`px-2 py-1 rounded text-xs border ${scheduler.running ? 'border-[color:var(--accent-0)] text-[color:var(--accent-0)]' : 'border-[color:var(--border-1)] text-[color:var(--text-3)]'}`"
        >
          {{ scheduler.running ? 'Programado' : 'Detenido' }}
        </span>
      </div></template
    >

    <Dialog
      :open="restoreModal.open"
      @update:open="
        (open) => {
          if (!open && !restoring) closeRestoreModal();
        }
      "
    >
      <DialogContent
        :show-close-button="false"
        :prevent-dismiss="restoring"
        class="bg-[color:var(--surface-0)] rounded-lg p-6 max-w-md w-full mx-4 border border-[color:var(--border-1)]"
      >
        <div class="flex items-center gap-2 mb-4 text-amber-400">
          <AlertTriangle :size="24" />
          <DialogTitle class="text-lg font-semibold">Restaurar Backup</DialogTitle>
        </div>

        <DialogDescription class="text-[color:var(--text-2)] mb-4 text-sm">
          Está a punto de restaurar: <strong>{{ restoreModal.backupName }}</strong>
        </DialogDescription>

        <div class="bg-red-500/10 border border-red-400/30 rounded-lg p-3 mb-4">
          <p class="text-red-300 text-sm">
            <strong>Advertencia:</strong> Esto sobrescribirá toda la base de datos actual. Los datos actuales se
            perderán.
          </p>
        </div>

        <div class="mb-4">
          <label for="restore-password" class="block text-sm text-[color:var(--text-2)] mb-2">
            <Lock :size="14" class="inline mr-1" />
            Contraseña de restauración (formato: trebol-XXXX-XXXX)
          </label>
          <Input
            id="restore-password"
            type="password"
            autocomplete="off"
            v-model="restoreModal.password"
            placeholder="trebol-..."
            class="w-full px-3 py-2 bg-[color:var(--surface-2)] border border-[color:var(--border-1)] rounded-lg text-[color:var(--text-1)] focus:outline-none focus:border-[color:var(--accent-0)]"
          />
        </div>

        <div class="flex gap-2 justify-end">
          <Button @click="closeRestoreModal" class="btn-ghost px-4 py-2" :disabled="restoring"> Cancelar </Button>
          <Button
            @click="handleRestore"
            :disabled="restoring || !restoreModal.password.trim()"
            class="btn-tech px-4 py-2 bg-red-600 hover:bg-red-700 disabled:opacity-50"
          >
            <template v-if="restoring">
              <RefreshCw :size="16" class="animate-spin mr-1" />
              Restaurando... </template
            ><template v-else>
              <RotateCcw :size="16" class="mr-1" />
              Restaurar
            </template>
          </Button>
        </div>
      </DialogContent></Dialog
    >
    <template v-if="message"
      ><div
        :class="`p-3 rounded-lg mb-4 flex items-center gap-2 border ${message.type === 'success' ? 'border-[color:var(--accent-0)] text-[color:var(--accent-0)]' : 'border-red-400 text-red-300'} bg-[color:var(--surface-2)]`"
      >
        <template v-if="message.type === 'success'"><CheckCircle :size="16" /></template
        ><template v-else><XCircle :size="16" /></template>
        {{ message.text }}
      </div></template
    >

    <p class="text-sm text-[color:var(--text-3)] mb-4">
      La restauración operativa requiere detener el sistema y ejecutar el procedimiento de mantenimiento. La
      restauración desde este panel está habilitada únicamente en la base de ensayo.
    </p>
    <template v-if="loading"
      ><div class="text-center py-8 text-[color:var(--text-3)]">Cargando backups...</div></template
    ><template v-else
      ><template v-if="backups.length === 0"
        ><div class="text-center py-8 text-[color:var(--text-3)]">
          <FolderOpen :size="40" class="mx-auto mb-2 opacity-50" />
          No hay backups disponibles
        </div></template
      ><template v-else
        ><div class="space-y-2 max-h-64 overflow-y-auto">
          <div
            v-for="(backup, i) in backups"
            :key="i"
            class="flex items-center justify-between p-3 bg-[color:var(--surface-2)] rounded-lg border border-[color:var(--border-1)] hover:border-[color:var(--accent-2)] transition-colors"
          >
            <div class="flex items-center gap-3">
              <FolderOpen :size="18" class="text-[color:var(--accent-0)]" />
              <div>
                <div class="font-medium text-[color:var(--text-1)]">{{ backup.name }}</div>
                <div class="text-xs text-[color:var(--text-3)]">Creado: {{ formatDate(backup.date) }}</div>
              </div>
            </div>
            <Button
              @click="openRestoreModal(backup.name)"
              class="btn-ghost px-3 py-1.5 text-sm flex items-center gap-1.5 hover:text-[color:var(--accent-0)]"
              title="Restaurar este backup"
            >
              <RotateCcw :size="14" />
              Restaurar
            </Button>
          </div>
        </div></template
      ></template
    >
  </div>
</template>
