<template>
  <div class="dependency-config">
    <div v-for="(dep, index) in deps" :key="index" class="dep-row">
      <el-select v-model="dep.serviceName" placeholder="选择依赖服务" style="width: 45%" @change="onDepChange">
        <el-option
          v-for="s in availableServices(index)"
          :key="s.id"
          :label="s.name"
          :value="s.name"
        />
      </el-select>
      <el-input-number v-model="dep.readyWaitSeconds" :min="0" :max="300" :step="1" style="width: 30%" controls-position="right" />
      <span class="dep-unit">秒</span>
      <el-button :icon="Delete" type="danger" link @click="removeDep(index)" />
    </div>
    <div v-if="validationErrors.length" class="dep-errors">
      <div v-for="(err, i) in validationErrors" :key="i" class="dep-error">{{ err.message }}</div>
    </div>
    <el-button :icon="Plus" type="primary" link @click="addDependency">添加依赖服务</el-button>
  </div>
</template>

<script setup lang="ts">
import { ref, watch } from 'vue'
import { Delete, Plus } from '@element-plus/icons-vue'
import { useServiceStore } from '../stores/serviceStore'
import type { DependencyConfig } from '../types/service'

const props = defineProps<{
  modelValue: DependencyConfig[]
  excludeServiceId?: string
}>()

const emit = defineEmits(['update:modelValue'])

const serviceStore = useServiceStore()
const deps = ref<DependencyConfig[]>([...props.modelValue])
const validationErrors = ref<Array<{ type: string; message: string }>>([])

watch(() => props.modelValue, (val) => {
  deps.value = [...val]
}, { deep: true })

function availableServices(index: number) {
  const selected = deps.value.filter((_, i) => i !== index).map(d => d.serviceName)
  return serviceStore.services.filter(s => {
    if (props.excludeServiceId && s.id === props.excludeServiceId) return false
    if (selected.includes(s.name)) return false
    return true
  })
}

function addDependency() {
  deps.value.push({ serviceName: '', readyWaitSeconds: 5 })
}

function removeDep(index: number) {
  deps.value.splice(index, 1)
  emitValidDeps()
}

async function onDepChange() {
  emitValidDeps()
}

function emitValidDeps() {
  const validDeps = deps.value.filter(d => d.serviceName)
  emit('update:modelValue', validDeps)
  validateDeps(validDeps)
}

async function validateDeps(validDeps: DependencyConfig[]) {
  if (validDeps.length > 0) {
    try {
      const result = await window.api.dependency.validate(validDeps, props.excludeServiceId)
      validationErrors.value = result.errors || []
    } catch {
      validationErrors.value = []
    }
  } else {
    validationErrors.value = []
  }
}
</script>

<style scoped>
.dependency-config {
  width: 100%;
}

.dep-row {
  display: flex;
  gap: 8px;
  align-items: center;
  margin-bottom: 6px;
}

.dep-unit {
  font-size: 12px;
  color: #909399;
}

.dep-errors {
  margin-bottom: 8px;
}

.dep-error {
  color: #f56c6c;
  font-size: 12px;
  margin-bottom: 2px;
}
</style>
