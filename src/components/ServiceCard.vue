<template>
  <div
    class="service-card"
    :class="{ selected, running: status === ServiceStatus.RUNNING, error: status === ServiceStatus.EXITED_ABNORMALLY }"
    @click="$emit('select')"
  >
    <div class="card-header">
      <span class="status-dot" :class="statusClass"></span>
      <span class="service-name">{{ service.name }}</span>
      <span v-if="statusInfo.pid" class="pid-tag">PID: {{ statusInfo.pid }}</span>
    </div>
    <div class="card-info">
      <span v-if="status === ServiceStatus.EXITED_ABNORMALLY && statusInfo.exitCode" class="exit-code">
        退出码: {{ statusInfo.exitCode }}
      </span>
      <span v-if="statusInfo.uptime" class="uptime">{{ statusInfo.uptime }}</span>
      <span v-if="service.dependencies?.length" class="dep-tag">依赖: {{ service.dependencies.length }}个服务</span>
    </div>
    <div class="card-actions" @click.stop>
      <el-button
        v-if="status !== ServiceStatus.RUNNING"
        size="small"
        type="success"
        :icon="CaretRight"
        :loading="startLoading"
        @click="handleStart"
      >启动</el-button>
      <el-button
        v-if="status === ServiceStatus.RUNNING"
        size="small"
        type="warning"
        :icon="RefreshRight"
        :loading="restartLoading"
        @click="handleRestart"
      >重启</el-button>
      <el-button
        v-if="status === ServiceStatus.RUNNING"
        size="small"
        type="danger"
        :icon="SwitchButton"
        :loading="stopLoading"
        @click="handleStop"
      >停止</el-button>
      <el-button size="small" :icon="Edit" @click="showEditDialog = true" :disabled="status === ServiceStatus.RUNNING">编辑</el-button>
      <el-button size="small" :icon="Delete" type="danger" @click="handleDelete" :disabled="status === ServiceStatus.RUNNING">删除</el-button>
    </div>
    <ServiceConfigForm
      v-model:visible="showEditDialog"
      :service="service"
      @saved="handleSaved"
    />
    <StopConfirmDialog
      v-model:visible="showStopConfirm"
      :service-name="service.name"
      :dependents="stopDependents"
      @confirm="doStopWithDependents"
    />
  </div>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { CaretRight, RefreshRight, SwitchButton, Edit, Delete } from '@element-plus/icons-vue'
import { useServiceStore } from '../stores/serviceStore'
import { ServiceStatus } from '../types/service'
import type { ServiceConfig } from '../types/service'
import ServiceConfigForm from './ServiceConfigForm.vue'
import StopConfirmDialog from './StopConfirmDialog.vue'

const props = defineProps<{
  service: ServiceConfig
  selected: boolean
}>()

const emit = defineEmits(['select', 'refresh'])
const serviceStore = useServiceStore()

const startLoading = ref(false)
const stopLoading = ref(false)
const restartLoading = ref(false)
const showEditDialog = ref(false)
const showStopConfirm = ref(false)
const stopDependents = ref<Array<{ serviceId: string; serviceName: string; isRunning: boolean }>>([])

const statusInfo = computed(() => serviceStore.statuses[props.service.id] || {})
const status = computed(() => statusInfo.value.status || ServiceStatus.STOPPED)

const statusClass = computed(() => {
  switch (status.value) {
    case ServiceStatus.RUNNING: return 'dot-running'
    case ServiceStatus.EXITED_ABNORMALLY: return 'dot-error'
    default: return 'dot-stopped'
  }
})

async function handleStart() {
  startLoading.value = true
  try {
    const result = await window.api.process.start(props.service.id)
    if (result.error) {
      ElMessage.error(result.error.message)
    } else {
      ElMessage.success(`${props.service.name} 启动成功`)
    }
    emit('refresh')
  } catch (e: any) {
    ElMessage.error('启动失败：' + e.message)
  } finally {
    startLoading.value = false
  }
}

async function handleStop() {
  stopLoading.value = true
  try {
    const result = await window.api.process.stop(props.service.id)
    if (result.error) {
      if (result.error.code === 'DEPENDENT_SERVICE_RUNNING' && result.dependentServices) {
        const depResult = await window.api.dependency.checkDependents(props.service.id)
        stopDependents.value = depResult.dependents || []
        showStopConfirm.value = true
      } else {
        ElMessage.error(result.error.message)
      }
    } else {
      ElMessage.success(`${props.service.name} 已停止${result.forced ? '（强制终止）' : ''}`)
    }
    emit('refresh')
  } catch (e: any) {
    ElMessage.error('停止失败：' + e.message)
  } finally {
    stopLoading.value = false
  }
}

async function doStopWithDependents() {
  showStopConfirm.value = false
  stopLoading.value = true
  try {
    const result = await window.api.process.stop(props.service.id, true)
    if (result.error) {
      ElMessage.error(result.error.message)
    } else {
      ElMessage.success(`${props.service.name} 及依赖服务已停止`)
    }
    emit('refresh')
  } catch (e: any) {
    ElMessage.error('停止失败：' + e.message)
  } finally {
    stopLoading.value = false
  }
}

async function handleRestart() {
  restartLoading.value = true
  try {
    const result = await window.api.process.restart(props.service.id)
    if (result.error) {
      ElMessage.error(result.error.message)
    } else {
      ElMessage.success(`${props.service.name} 重启成功`)
    }
    emit('refresh')
  } catch (e: any) {
    ElMessage.error('重启失败：' + e.message)
  } finally {
    restartLoading.value = false
  }
}

async function handleDelete() {
  try {
    await ElMessageBox.confirm(`确定删除服务"${props.service.name}"吗？`, '确认删除', {
      type: 'warning'
    })
    const result = await window.api.service.delete(props.service.id)
    if (result.error) {
      ElMessage.error(result.error.message)
    } else {
      ElMessage.success('删除成功')
      emit('refresh')
    }
  } catch {}
}

async function handleSaved() {
  await serviceStore.fetchServices()
  await serviceStore.fetchStatuses()
  emit('refresh')
}
</script>

<style scoped>
.service-card {
  padding: 10px 12px;
  margin-bottom: 4px;
  border-radius: 6px;
  border: 1px solid #e4e7ed;
  cursor: pointer;
  transition: all 0.2s;
  background: #fff;
}

.service-card:hover {
  border-color: #409eff;
}

.service-card.selected {
  border-color: #409eff;
  background: #ecf5ff;
}

.service-card.running {
  border-left: 3px solid #67c23a;
}

.service-card.error {
  border-left: 3px solid #f56c6c;
}

.card-header {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-bottom: 4px;
}

.status-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  flex-shrink: 0;
}

.dot-running { background: #67c23a; }
.dot-error { background: #f56c6c; }
.dot-stopped { background: #909399; }

.service-name {
  font-weight: 600;
  font-size: 14px;
  color: #303133;
  flex: 1;
}

.pid-tag {
  font-size: 11px;
  color: #909399;
  background: #f4f4f5;
  padding: 1px 6px;
  border-radius: 3px;
}

.card-info {
  display: flex;
  gap: 12px;
  margin-bottom: 6px;
  font-size: 12px;
  color: #909399;
}

.exit-code { color: #f56c6c; }

.dep-tag {
  color: #e6a23c;
  font-size: 11px;
  background: #fdf6ec;
  padding: 1px 6px;
  border-radius: 3px;
}

.card-actions {
  display: flex;
  gap: 4px;
  flex-wrap: wrap;
}
</style>