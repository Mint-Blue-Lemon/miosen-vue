<template>
  <div></div>
</template>

<script setup lang="ts">
import { onBeforeMount } from 'vue'
import { useRoute, useRouter } from 'vue-router'

const route = useRoute()
const router = useRouter()

onBeforeMount(() => {
  const { params, query } = route
  const redirectPath = (params.path as string) || '/'
  router.replace({ path: '/' + redirectPath, query })
})
</script>
