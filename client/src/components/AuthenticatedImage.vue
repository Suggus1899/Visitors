<script setup lang="ts">
import { computed, onBeforeUnmount, ref, useAttrs, watch } from 'vue';
import api from '../services/api.v1';
import { API_URL } from '../config/env';

defineOptions({ inheritAttrs: false });

const props = withDefaults(
  defineProps<{
    src?: string;
    alt?: string;
  }>(),
  {
    src: undefined,
    alt: '',
  },
);

const emit = defineEmits<{
  error: [event: Event];
}>();

const attrs = useAttrs();
const element = ref<HTMLImageElement | null>(null);
const loaded = ref<{ source: string; url: string } | null>(null);

let activeController: AbortController | null = null;
let activeObjectUrl: string | undefined;

function cleanupCurrentFetch() {
  activeController?.abort();
  activeController = null;
  if (activeObjectUrl) {
    URL.revokeObjectURL(activeObjectUrl);
    activeObjectUrl = undefined;
  }
}

const isLocalImage = computed(() => Boolean(props.src?.startsWith('data:image/') || props.src?.startsWith('blob:')));

watch(
  () => props.src,
  source => {
    cleanupCurrentFetch();
    if (!source || isLocalImage.value || !source.startsWith(API_URL + '/visitors/')) {
      loaded.value = null;
      return;
    }
    const controller = new AbortController();
    activeController = controller;
    api
      .get<Blob>(source.slice(API_URL.length), { responseType: 'blob', signal: controller.signal })
      .then(response => {
        if (controller.signal.aborted) return;
        const url = URL.createObjectURL(response.data);
        activeObjectUrl = url;
        loaded.value = { source, url };
      })
      .catch(() => {
        if (controller.signal.aborted) return;
        loaded.value = null;
        const errEvent = new Event('error');
        element.value?.dispatchEvent(errEvent);
      });
  },
  { immediate: true },
);

onBeforeUnmount(() => {
  cleanupCurrentFetch();
});

const resolvedSrc = computed(() => {
  if (isLocalImage.value) return props.src;
  if (loaded.value && loaded.value.source === props.src) return loaded.value.url;
  return undefined;
});
</script>

<template>
  <img
    ref="element"
    v-bind="attrs"
    :alt="props.alt"
    :src="resolvedSrc"
    @error="e => emit('error', e)"
  />
</template>
