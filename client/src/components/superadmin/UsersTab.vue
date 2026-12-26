<script setup lang="ts">
import { Edit, Key, Plus, Trash2 } from 'lucide-vue-next';
import Button from '../ui/Button.vue';
import type { User } from './types';

defineProps<{ users: User[] }>();
const emit = defineEmits<{
  create: [];
  edit: [user: User];
  reset: [user: User];
  delete: [id: number];
}>();

const roleClass = (role: User['role']) =>
  ({
    root: 'bg-purple-100 text-purple-700',
    admin: 'bg-blue-100 text-blue-700',
    auditor: 'bg-yellow-100 text-yellow-700',
    operador: 'bg-gray-100 text-gray-700',
    demo: 'bg-green-100 text-green-700',
  })[role];
</script>

<template>
  <div class="bg-[color:var(--surface-1)] rounded-lg border border-[color:var(--border-1)]">
    <div class="p-4 border-b border-[color:var(--border-1)] flex justify-between items-center">
      <h2 class="text-lg font-semibold text-[color:var(--text-1)]">Gestión de Usuarios</h2>
      <Button class="btn-tech flex items-center gap-2" @click="emit('create')">
        <Plus class="w-4 h-4" />
        Nuevo Usuario
      </Button>
    </div>

    <div class="overflow-x-auto">
      <table class="w-full">
        <thead class="bg-[color:var(--surface-2)]">
          <tr>
            <th class="px-4 py-3 text-left text-sm font-medium text-[color:var(--text-2)]">ID</th>
            <th class="px-4 py-3 text-left text-sm font-medium text-[color:var(--text-2)]">Usuario</th>
            <th class="px-4 py-3 text-left text-sm font-medium text-[color:var(--text-2)]">Rol</th>
            <th class="px-4 py-3 text-left text-sm font-medium text-[color:var(--text-2)]">Estado</th>
            <th class="px-4 py-3 text-right text-sm font-medium text-[color:var(--text-2)]">Acciones</th>
          </tr>
        </thead>
        <tbody class="divide-y divide-[color:var(--border-1)]">
          <tr v-for="u in users" :key="u.id" class="hover:bg-[color:var(--surface-2)]">
            <td class="px-4 py-3 text-sm text-[color:var(--text-2)]">{{ u.id }}</td>
            <td class="px-4 py-3 text-sm font-medium text-[color:var(--text-1)]">{{ u.username }}</td>
            <td class="px-4 py-3"><span :class="['inline-flex px-2 py-1 text-xs font-medium rounded-full', roleClass(u.role)]">{{ u.role }}</span></td>
            <td class="px-4 py-3">
              <span v-if="u.lockedUntil" class="text-red-500 text-sm">Bloqueado</span>
              <span v-else-if="u.mustChangePassword" class="text-amber-500 text-sm">Cambio requerido</span>
              <span v-else class="text-green-500 text-sm">Activo</span>
            </td>
            <td class="px-4 py-3 text-right">
              <div class="flex justify-end gap-2">
                <Button class="p-1.5 text-[color:var(--text-3)] hover:text-[color:var(--accent-0)] transition-colors" title="Editar" @click="emit('edit', u)"><Edit class="w-4 h-4" /></Button>
                <Button class="p-1.5 text-[color:var(--text-3)] hover:text-[color:var(--accent-0)] transition-colors" title="Restablecer contraseña" @click="emit('reset', u)"><Key class="w-4 h-4" /></Button>
                <Button v-if="u.role !== 'root'" class="p-1.5 text-[color:var(--text-3)] hover:text-red-500 transition-colors" title="Eliminar" @click="emit('delete', u.id)"><Trash2 class="w-4 h-4" /></Button>
              </div>
            </td>
          </tr>
        </tbody>
      </table>
      <div v-if="users.length === 0" class="text-center py-8 text-[color:var(--text-3)]">No hay usuarios registrados</div>
    </div>
  </div>
</template>
