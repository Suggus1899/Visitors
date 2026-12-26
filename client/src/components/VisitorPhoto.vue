<script setup lang="ts">
import { computed, ref } from 'vue';
import AuthenticatedImage from './AuthenticatedImage.vue';

const props = defineProps<{
  src?: string;
  alt?: string;
  class?: string;
  name: string;
}>();

const failedSource = ref<string | null>(null);
const initial = computed(() => props.name.trim().charAt(0).toLocaleUpperCase() || '?');
const showFallback = computed(() => !props.src || failedSource.value === props.src);

function onImageError() {
  if (props.src) failedSource.value = props.src;
}
</script>

<template>
  <div
    v-if="showFallback"
    role="img"
    :aria-label="`${props.alt || props.name}, sin fotografía`"
    :class="[props.class || '', 'flex items-center justify-center font-bold text-xl text-[color:var(--text-2)]']"
  >
    {{ initial }}
  </div>
  <AuthenticatedImage
    v-else
    :src="props.src"
    :alt="props.alt || props.name"
    :class="props.class"
    @error="onImageError"
  />
</template>
