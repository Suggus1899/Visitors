<script setup lang="ts">
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '../ui/dialog';
import Button from '../ui/Button.vue';
import Input from '../ui/Input.vue';
import type { User, UserFormData } from './types';

defineProps<{ selectedUser: User | null }>();
const showCreate = defineModel<boolean>('showCreate', { required: true });
const showEdit = defineModel<boolean>('showEdit', { required: true });
const showReset = defineModel<boolean>('showReset', { required: true });
const newUser = defineModel<UserFormData>('newUser', { required: true });
const editUser = defineModel<Partial<UserFormData> & { id?: number }>('editUser', { required: true });
const newPassword = defineModel<string>('newPassword', { required: true });
const emit = defineEmits<{ create: []; update: []; reset: [] }>();

const field = 'w-full px-3 py-2 bg-[color:var(--surface-2)] border border-[color:var(--border-1)] rounded-lg text-[color:var(--text-1)] focus:outline-none focus:border-[color:var(--accent-0)]';
const dialog = 'bg-[color:var(--surface-1)] rounded-lg p-6 max-w-md w-full mx-4 border border-[color:var(--border-1)]';
</script>

<template>
  <Dialog v-model:open="showCreate">
    <DialogContent :class="dialog">
      <DialogTitle class="text-lg font-semibold text-[color:var(--text-1)] mb-4">Crear Nuevo Usuario</DialogTitle>
      <DialogDescription class="sr-only">Administración de la cuenta de usuario</DialogDescription>
      <div class="space-y-4">
        <div>
          <label for="account-newUser-username" class="block text-sm text-[color:var(--text-2)] mb-1">Nombre de usuario</label>
          <Input id="account-newUser-username" v-model="newUser.username" type="text" aria-label="Nombre de usuario" :class="field" />
        </div>
        <div>
          <label for="account-newUser-password" class="block text-sm text-[color:var(--text-2)] mb-1">Contraseña</label>
          <Input id="account-newUser-password" v-model="newUser.password" type="password" aria-label="Contraseña" :class="field" />
        </div>
        <div>
          <label for="account-newUser-email" class="block text-sm mb-1">Correo electrónico</label>
          <Input id="account-newUser-email" v-model="newUser.email" type="email" aria-label="Correo electrónico" :required="newUser.role !== 'demo'" class="input-tech mb-4" />
          <label for="account-newUser-role" class="block text-sm text-[color:var(--text-2)] mb-1">Rol</label>
          <select id="account-newUser-role" v-model="newUser.role" aria-label="Rol" :class="field">
            <option value="operador">Operador</option>
            <option value="admin">Administrador</option>
            <option value="auditor">Auditor</option>
            <option value="demo">Demo</option>
          </select>
        </div>
      </div>
      <div class="flex gap-2 justify-end mt-6">
        <Button class="btn-ghost px-4 py-2" @click="showCreate = false">Cancelar</Button>
        <Button class="btn-tech px-4 py-2" @click="emit('create')">Crear Usuario</Button>
      </div>
    </DialogContent>
  </Dialog>

  <Dialog v-if="selectedUser" v-model:open="showEdit">
    <DialogContent :class="dialog">
      <DialogTitle class="text-lg font-semibold text-[color:var(--text-1)] mb-4">Editar Usuario</DialogTitle>
      <DialogDescription class="sr-only">Administración de la cuenta de usuario</DialogDescription>
      <div class="space-y-4">
        <div>
          <label for="account-editUser-username" class="block text-sm text-[color:var(--text-2)] mb-1">Nombre de usuario</label>
          <Input id="account-editUser-username" v-model="editUser.username" type="text" aria-label="Nombre de usuario" :class="field" />
        </div>
        <div>
          <label for="account-editUser-email" class="block text-sm mb-1">Correo electrónico</label>
          <Input id="account-editUser-email" v-model="editUser.email" type="email" aria-label="Correo electrónico" class="input-tech mb-4" />
          <label for="account-editUser-role" class="block text-sm text-[color:var(--text-2)] mb-1">Rol</label>
          <select id="account-editUser-role" v-model="editUser.role" aria-label="Rol" :disabled="selectedUser.role === 'root'" :class="field">
            <option v-if="selectedUser.role === 'root'" value="root">Root</option>
            <option value="operador">Operador</option>
            <option value="admin">Administrador</option>
            <option value="auditor">Auditor</option>
            <option value="demo">Demo</option>
          </select>
        </div>
      </div>
      <div class="flex gap-2 justify-end mt-6">
        <Button class="btn-ghost px-4 py-2" @click="showEdit = false">Cancelar</Button>
        <Button class="btn-tech px-4 py-2" @click="emit('update')">Guardar Cambios</Button>
      </div>
    </DialogContent>
  </Dialog>

  <Dialog v-if="selectedUser" v-model:open="showReset">
    <DialogContent :class="dialog">
      <DialogTitle class="text-lg font-semibold text-[color:var(--text-1)] mb-2">Restablecer Contraseña</DialogTitle>
      <DialogDescription class="sr-only">Administración de la cuenta de usuario</DialogDescription>
      <p class="text-sm text-[color:var(--text-2)] mb-4">Usuario: <strong>{{ selectedUser.username }}</strong></p>
      <div>
        <label for="account-newPassword" class="block text-sm text-[color:var(--text-2)] mb-1">Nueva contraseña</label>
        <Input id="account-newPassword" v-model="newPassword" type="password" aria-label="Nueva contraseña" :class="field" />
      </div>
      <div class="flex gap-2 justify-end mt-6">
        <Button class="btn-ghost px-4 py-2" @click="showReset = false">Cancelar</Button>
        <Button class="btn-tech px-4 py-2" @click="emit('reset')">Restablecer</Button>
      </div>
    </DialogContent>
  </Dialog>
</template>
