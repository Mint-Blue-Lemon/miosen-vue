<template>
  <div class="dict-page">
    <div class="dict-page__left">
      <TypeGrid @select="handleDictTypeSelect" />
    </div>
    <div class="dict-page__right">
      <DataGrid :dict-type="selectedDictType" />
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import TypeGrid from './TypeGrid.vue'
import DataGrid from './DataGrid.vue'

const selectedDictType = ref<string>('')

function handleDictTypeSelect(dictType: string) {
  selectedDictType.value = dictType
}
</script>

<style scoped>
.dict-page {
  display: flex;
  gap: 16px;
  height: calc(100vh - var(--header-height, 50px) - 34px - 30px);
  min-height: 400px;
}

.dict-page__left {
  width: 45%;
  min-width: 360px;
  flex-shrink: 0;
}

.dict-page__right {
  flex: 1;
  min-width: 0;
}

@media (max-width: 900px) {
  .dict-page {
    height: auto;
    min-height: 0;
    flex-direction: column;
  }

  .dict-page__left,
  .dict-page__right {
    width: 100%;
    min-width: 0;
  }

  .dict-page__left {
    height: 420px;
  }

  .dict-page__right {
    height: 520px;
  }
}
</style>
