<script setup lang="ts">
import { LogOut } from 'lucide-vue-next';
import Button from './ui/Button.vue';
import ThemeToggle from './ThemeToggle.vue';

withDefaults(
  defineProps<{
    user?: { username: string } | null;
    logout?: () => void;
    title?: string;
    class?: string;
  }>(),
  {
    user: null,
    logout: undefined,
    title: 'Control de Acceso',
    class: '',
  },
);
</script>

<template>
  <header
    :class="[
      'bg-[color:var(--surface-1)] text-[color:var(--text-1)] border-b border-[color:var(--border-1)] shadow-[0_12px_28px_-22px_rgba(0,0,0,0.9)] sticky top-0 z-20 transition-all',
      $props.class,
    ]"
  >
    <div class="container mx-auto px-4 py-3 flex flex-wrap gap-3 items-center justify-between relative z-10">
      <div class="flex flex-wrap items-center gap-2 min-w-0">
        <img
          :src="'/logo.png'"
          alt="Logo"
          class="h-10 w-auto bg-[color:var(--surface-2)] rounded-md p-1.5 border border-[color:var(--border-1)]"
        />
        <h1 class="text-xl font-display tracking-[0.18em] uppercase hidden md:block">{{ title }}</h1>
      </div>

      <div class="flex flex-wrap items-center gap-2 min-w-0">
        <ThemeToggle />

        <span v-if="user" class="text-sm text-[color:var(--text-3)] capitalize hidden sm:block mr-2">
          Hola, <span class="font-semibold text-[color:var(--text-1)]">{{ user.username }}</span>
        </span>

        <slot />

        <Button
          v-if="logout"
          data-tour="logout-btn"
          class="p-2 text-[color:var(--text-3)] hover:text-[color:var(--text-1)] rounded-full hover:bg-[color:var(--surface-2)] transition-colors ml-1"
          title="Cerrar sesión"
          aria-label="Cerrar sesión"
          @click="logout"
        >
          <LogOut :size="18" />
        </Button>
      </div>
    </div>
  </header>
</template>
