<script setup lang="ts">
import { computed, onMounted, ref, unref, watch } from 'vue';
import api from '../services/api.v1';
import toast from '../utils/toast';
import { useAuth } from '../composables/useAuth';
import SuperAdminHeader from './superadmin/SuperAdminHeader.vue';
import SuperAdminTabs from './superadmin/SuperAdminTabs.vue';
import UsersTab from './superadmin/UsersTab.vue';
import AuditLogsTab from './superadmin/AuditLogsTab.vue';
import UserModals from './superadmin/UserModals.vue';
import type { AuditLog, User, UserFormData } from './superadmin/types';

interface ApiError { response?: { data?: { error?: { message?: string } } } }
const apiMessage = (err: unknown, fallback: string) => (err as ApiError).response?.data?.error?.message || fallback;

const { user, logout } = useAuth();
const currentUser = computed(() => unref(user) ?? null);

const activeTab = ref<'users' | 'audit'>('users');
const users = ref<User[]>([]);
const auditLogs = ref<AuditLog[]>([]);
const loading = ref(true);

const showCreate = ref(false);
const showEdit = ref(false);
const showReset = ref(false);
const selectedUser = ref<User | null>(null);

const newUser = ref<UserFormData>({ username: '', email: '', password: '', role: 'operador' });
const editUser = ref<Partial<UserFormData> & { id?: number }>({ username: '', role: 'operador' });
const newPassword = ref('');

async function fetchUsers() {
  try {
    const response = await api.get('/superadmin/users');
    users.value = response.data.data || [];
  } catch {
    toast.error('Error al cargar usuarios');
  }
}

async function fetchAuditLogs() {
  try {
    const response = await api.get('/superadmin/audit-logs');
    auditLogs.value = response.data.data?.logs || [];
  } catch {
    toast.error('Error al cargar logs de auditoría');
  }
}

async function loadData() {
  loading.value = true;
  if (activeTab.value === 'users') await fetchUsers();
  else await fetchAuditLogs();
  loading.value = false;
}

onMounted(loadData);
watch(activeTab, loadData);

async function handleCreateUser() {
  try {
    await api.post('/superadmin/users', newUser.value);
    toast.success('Usuario creado exitosamente');
    showCreate.value = false;
    newUser.value = { username: '', email: '', password: '', role: 'operador' };
    fetchUsers();
  } catch (err) {
    toast.error(apiMessage(err, 'Error al crear usuario'));
  }
}

async function handleUpdateUser() {
  if (!selectedUser.value) return;
  try {
    await api.put(`/superadmin/users/${selectedUser.value.id}`, {
      username: editUser.value.username,
      role: selectedUser.value.role === 'root' ? undefined : editUser.value.role,
      email: editUser.value.email || null,
    });
    toast.success('Usuario actualizado exitosamente');
    showEdit.value = false;
    selectedUser.value = null;
    fetchUsers();
  } catch (err) {
    toast.error(apiMessage(err, 'Error al actualizar usuario'));
  }
}

// Native confirm on purpose: the browser journeys drive it with page.once('dialog').
async function handleDeleteUser(userId: number) {
  if (!window.confirm('¿Estás seguro de que deseas eliminar este usuario?')) return;
  try {
    await api.delete(`/superadmin/users/${userId}`);
    toast.success('Usuario eliminado exitosamente');
    fetchUsers();
  } catch (err) {
    toast.error(apiMessage(err, 'Error al eliminar usuario'));
  }
}

async function handleResetPassword() {
  if (!selectedUser.value) return;
  try {
    await api.post(`/superadmin/users/${selectedUser.value.id}/reset-password`, { newPassword: newPassword.value });
    toast.success('Contraseña restablecida exitosamente');
    showReset.value = false;
    newPassword.value = '';
    selectedUser.value = null;
    await fetchUsers();
  } catch (err) {
    toast.error(apiMessage(err, 'Error al restablecer contraseña'));
  }
}

function openEditModal(target: User) {
  selectedUser.value = target;
  editUser.value = { username: target.username, email: target.email || '', role: target.role };
  showEdit.value = true;
}

function openResetModal(target: User) {
  selectedUser.value = target;
  newPassword.value = '';
  showReset.value = true;
}
</script>

<template>
  <div class="min-h-screen bg-[color:var(--surface-0)]">
    <SuperAdminHeader :user="currentUser" @logout="logout" />

    <div class="max-w-7xl mx-auto px-4 py-4">
      <SuperAdminTabs v-model:active-tab="activeTab" :loading="loading" @reload="loadData" />

      <UsersTab
        v-if="activeTab === 'users'"
        :users="users"
        @create="showCreate = true"
        @edit="openEditModal"
        @reset="openResetModal"
        @delete="handleDeleteUser"
      />
      <AuditLogsTab v-if="activeTab === 'audit'" :audit-logs="auditLogs" />
    </div>

    <UserModals
      v-model:show-create="showCreate"
      v-model:show-edit="showEdit"
      v-model:show-reset="showReset"
      v-model:new-user="newUser"
      v-model:edit-user="editUser"
      v-model:new-password="newPassword"
      :selected-user="selectedUser"
      @create="handleCreateUser"
      @update="handleUpdateUser"
      @reset="handleResetPassword"
    />
  </div>
</template>
