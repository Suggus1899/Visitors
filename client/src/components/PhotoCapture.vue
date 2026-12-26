<script setup lang="ts">
import { nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { Camera, RefreshCcw, X, Upload, Image as ImageIcon, ChevronDown } from 'lucide-vue-next';
import AuthenticatedImage from './AuthenticatedImage.vue';
import Button from './ui/Button.vue';
import toast from '../utils/toast';
import { validateImage } from '../utils/photoValidator';

const props = defineProps<{ initialImage?: string | null }>();
const emit = defineEmits<{ capture: [image: string]; retake: [] }>();
const fileInputRef = ref<HTMLInputElement>();
const video = ref<HTMLVideoElement>();
const image = ref(props.initialImage);
const isActive = ref(false);
const countdown = ref<number | null>(null);
const showGuide = ref(true);
const cameras = ref<{ deviceId: string; label: string }[]>([]);
const selectedDeviceId = ref('');
let stream: MediaStream | undefined;
let timer: number | undefined;
let request = 0;

async function loadCameras() {
  try {
    const devices = await navigator.mediaDevices.enumerateDevices();
    cameras.value = devices.filter(d => d.kind === 'videoinput' && d.deviceId)
      .map(({ deviceId, label }, i) => ({ deviceId, label: label || 'Cámara ' + (i + 1) }));
    if (!selectedDeviceId.value) selectedDeviceId.value = cameras.value[0]?.deviceId ?? '';
  } catch {
    // La captura predeterminada y la subida de archivos siguen disponibles.
  }
}
onMounted(loadCameras);

function stopCamera() {
  request++;
  window.clearTimeout(timer);
  countdown.value = null;
  stream?.getTracks().forEach(track => track.stop());
  stream = undefined;
  if (video.value) video.value.srcObject = null;
  isActive.value = false;
}
onBeforeUnmount(stopCamera);

watch(() => props.initialImage, next => {
  if (next) stopCamera();
  image.value = next;
});

async function startCamera() {
  const version = ++request;
  isActive.value = true;
  showGuide.value = true;
  try {
    const capture = await navigator.mediaDevices.getUserMedia({
      video: selectedDeviceId.value ? { deviceId: { exact: selectedDeviceId.value } } : true,
    });
    await nextTick();
    if (version !== request || !video.value) {
      capture.getTracks().forEach(track => track.stop());
      return;
    }
    stream = capture;
    video.value.srcObject = capture;
    void loadCameras();
  } catch {
    if (version !== request) return;
    stopCamera();
    toast.error('No se pudo acceder a la cámara.');
  }
}

function saveImage(source: string) {
  const validation = validateImage(source);
  if (!validation.isValid) {
    toast.error(validation.error || 'Imagen inválida');
    return;
  }
  stopCamera();
  image.value = source;
  emit('capture', source);
}

function handleCapture() {
  const preview = video.value;
  if (!preview || preview.readyState < 2) {
    toast.error('La cámara aún no está lista.');
    return;
  }
  const canvas = document.createElement('canvas');
  canvas.width = preview.videoWidth;
  canvas.height = preview.videoHeight;
  const context = canvas.getContext('2d');
  if (!context) return;
  context.drawImage(preview, 0, 0);
  saveImage(canvas.toDataURL('image/jpeg'));
}

function startCountdown() {
  showGuide.value = false;
  function tick(seconds: number) {
    countdown.value = seconds || null;
    if (seconds) timer = window.setTimeout(() => tick(seconds - 1), 1000);
    else handleCapture();
  }
  tick(3);
}

function handleRetake() {
  image.value = null;
  emit('retake');
  void startCamera();
}

function handleFileUpload(event: Event) {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  input.value = '';
  if (!file) return;
  if (file.size > 5 * 1024 * 1024) {
    toast.error('La imagen excede el límite máximo de 5MB.');
    return;
  }
  const version = ++request;
  const reader = new FileReader();
  reader.onloadend = () => {
    if (request !== version) return;
    if (typeof reader.result === 'string') saveImage(reader.result);
    else toast.error('Imagen inválida');
  };
  reader.readAsDataURL(file);
}
</script>

<template>
  <div v-if="image" class="relative w-full max-w-sm mx-auto animate-fadeIn">
    <AuthenticatedImage :src="image" alt="Visitor" class="rounded-lg border border-[color:var(--border-1)] shadow-md w-full object-cover" />
    <Button
      type="button"
      @click="handleRetake"
      class="absolute bottom-4 right-4 bg-[color:var(--surface-2)] text-[color:var(--text-1)] p-2 rounded-full shadow-lg hover:bg-[color:var(--surface-1)] transition-colors"
      aria-label="Retomar foto"
    >
      <RefreshCcw :size="20" />
    </Button>
  </div>
  <div v-else-if="!isActive" class="w-full max-w-sm mx-auto space-y-3">

    <div v-if="cameras.length > 1" class="relative">
      <label class="block text-[10px] font-semibold text-[color:var(--text-3)] uppercase tracking-[0.15em] mb-1">
        Seleccionar cámara
      </label>
      <div class="relative">
        <Camera :size="14" class="absolute left-3 top-1/2 -translate-y-1/2 text-[color:var(--text-3)] pointer-events-none" />
        <select
          aria-label="Seleccionar cámara"
          v-model="selectedDeviceId"
          class="w-full pl-8 pr-8 py-2 text-sm bg-[color:var(--surface-1)] border border-[color:var(--border-1)] rounded-lg text-[color:var(--text-1)] focus:outline-none focus:border-[color:var(--accent-0)] appearance-none cursor-pointer"
        >
          <option v-for="(cam) in cameras" :key="cam.deviceId" :value="cam.deviceId">
            {{ cam.label }}
          </option>

        </select>
        <ChevronDown :size="14" class="absolute right-3 top-1/2 -translate-y-1/2 text-[color:var(--text-3)] pointer-events-none" />
      </div>
    </div>

    <Button
      type="button"
      aria-label="Usar cámara"
      class="w-full h-40 p-0 bg-[color:var(--surface-2)] border-2 border-dashed border-[color:var(--border-1)] rounded-lg flex flex-col items-center justify-center cursor-pointer hover:border-[color:var(--accent-0)] transition-all group"
      @click="startCamera"
    >
      <div class="bg-[color:var(--surface-1)] p-3 rounded-full shadow-sm mb-2 group-hover:shadow-md transition-shadow">
        <Camera :size="24" class="text-[color:var(--text-3)] group-hover:text-[color:var(--accent-0)] transition-colors" />
      </div>
      <span class="text-sm text-[color:var(--text-3)] font-medium group-hover:text-[color:var(--accent-0)]">Usar Cámara</span>
      <span v-if="cameras.length === 1" class="text-[10px] text-[color:var(--text-3)] mt-0.5 opacity-60 truncate max-w-[90%] text-center px-2">
        {{ cameras[0].label }}
      </span>

    </Button>

    <input
      ref="fileInputRef"
      type="file"
      accept="image/jpeg,image/jpg,image/png"
      @change="handleFileUpload"
      class="hidden"
    />
    <Button
      type="button"
      @click="fileInputRef?.click()"
      class="w-full py-2 px-4 border border-[color:var(--border-1)] rounded-lg text-sm text-[color:var(--text-2)] hover:bg-[color:var(--surface-2)] hover:border-[color:var(--accent-0)] transition-colors flex items-center justify-center gap-2"
    >
      <Upload :size="16" />
      Subir desde archivo
    </Button>
  </div>
  <div v-else class="flex flex-col items-center space-y-3 w-full max-w-sm mx-auto">
    <div class="relative w-full rounded-lg overflow-hidden shadow-md bg-black border border-[color:var(--border-1)]">
      <video ref="video" class="w-full" autoplay playsinline muted />

      <div v-if="showGuide && !countdown" class="face-guide-overlay">
        <div class="face-guide-silhouette" />
      </div>

      <div v-if="countdown !== null" class="countdown-overlay">
        <span
          :key="countdown"
          class="countdown-number animate-pulse-countdown"
        >
          {{ countdown }}
        </span>
      </div>

      <Button
        type="button"
        @click="stopCamera"
        class="absolute top-2 right-2 text-white bg-black bg-opacity-50 rounded-full p-1 hover:bg-opacity-75 z-20"
        aria-label="Cerrar cámara"
      >
        <X :size="20" />
      </Button>

      <Button v-if="!countdown"
              type="button"
              @click="showGuide = !showGuide"
              class="absolute top-2 left-2 text-white bg-black bg-opacity-50 rounded-full p-1 hover:bg-opacity-75 text-xs px-2 z-20"
      >
        {{ showGuide ? 'Ocultar guía' : 'Mostrar guía' }}
      </Button>

    </div>

    <div class="flex gap-2">
      <Button
        type="button"
        @click="startCountdown"
        :disabled="countdown !== null"
        class="flex items-center space-x-2 bg-[color:var(--accent-0)] text-[#081116] px-6 py-2 rounded-full hover:bg-[color:var(--accent-1)] transition-colors shadow-sm disabled:opacity-50 disabled:cursor-not-allowed"
      >
        <Camera :size="20" />
        <span>{{ countdown !== null ? 'Capturando...' : 'Capturar (3s)' }}</span>
      </Button>

      <Button
        type="button"
        @click="handleCapture"
        :disabled="countdown !== null"
        class="flex items-center px-4 py-2 border border-[color:var(--accent-0)] text-[color:var(--accent-0)] rounded-full hover:bg-[color:var(--surface-2)] transition-colors disabled:opacity-50"
        aria-label="Captura instantánea"
      >
        <ImageIcon :size="18" />
      </Button>
    </div>
  </div>
</template>
