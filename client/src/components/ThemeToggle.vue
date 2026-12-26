<script setup lang="ts">
import { Moon, Sun } from 'lucide-vue-next';
import Button from './ui/Button.vue';
import { useTheme } from '../composables/useTheme';

const { theme, toggleTheme } = useTheme();
</script>

<template>
  <Button
    class="p-2 text-[color:var(--text-3)] hover:text-[color:var(--text-1)] rounded-full hover:bg-[color:var(--surface-2)] transition-colors relative"
    :title="theme === 'dark' ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'"
    aria-label="Toggle theme"
    @click="toggleTheme"
  >
    <div class="relative w-[18px] h-[18px]">
      <Sun
        :size="18"
        :class="[
          'absolute inset-0 transition-all duration-300 transform',
          theme === 'dark' ? 'rotate-90 opacity-0 scale-75' : 'rotate-0 opacity-100 scale-100',
        ]"
      />
      <Moon
        :size="18"
        :class="[
          'absolute inset-0 transition-all duration-300 transform',
          theme === 'dark' ? 'rotate-0 opacity-100 scale-100' : '-rotate-90 opacity-0 scale-75',
        ]"
      />
    </div>
  </Button>
</template>
