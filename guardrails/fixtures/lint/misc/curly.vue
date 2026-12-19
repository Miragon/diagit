<script setup lang="ts">
const props = defineProps<{ value: number }>()
let sign = 1
if (props.value < 0) sign = -1
</script>

<template>
  <span>{{ sign }}</span>
</template>
