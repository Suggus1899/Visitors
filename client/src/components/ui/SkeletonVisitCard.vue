<script setup lang="ts">
import Skeleton from './Skeleton.vue';
</script>

<template>
  <div class="panel-tech rounded-lg p-4 flex items-center gap-4">
    <Skeleton variant="circular" :width="56" :height="56" />
    <div class="flex-1 space-y-2">
      <Skeleton variant="text" width="70%" :height="18" />
      <Skeleton variant="text" width="50%" :height="14" />
      <Skeleton variant="text" width="30%" :height="12" />
    </div>
    <Skeleton variant="rectangular" :width="80" :height="32" class="rounded-full" />
  </div>
</template>
