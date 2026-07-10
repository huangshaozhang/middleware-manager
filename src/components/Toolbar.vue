<template>
  <div class="toolbar">
    <div class="toolbar-left">
      <el-button type="success" :icon="CaretRight" @click="startAll" :loading="batchLoading">全部启动</el-button>
      <el-button type="danger" :icon="SwitchButton" @click="stopAll" :loading="batchLoading">全部停止</el-button>
    </div>
    <div class="toolbar-right">
      <el-button :icon="Refresh" @click="$emit('refresh')">刷新</el-button>
      <el-button :icon="Download" @click="exportConfig">导出配置</el-button>
      <el-button :icon="Upload" @click="importConfig">导入配置</el-button>
      <el-button type="primary" :icon="Plus" @click="showAddDialog = true">新增服务</el-button>
    </div>
    <ServiceConfigForm
      v-model:visible="showAddDialog"
      @saved="handleSaved"
    />
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { ElMessage } from 'element-plus'
import { CaretRight, SwitchButton, Refresh, Download, Upload, Plus } from '@element-plus/icons-vue'
import ServiceConfigForm from './ServiceConfigForm.vue'

const emit = defineEmits(['refresh'])
const batchLoading = ref(false)
const showAddDialog = ref(false)

async function startAll() {
  batchLoading.value = true
  try {
    const result = await window.api.process.startBatch()
    const failed = result.failedCount || 0
    const total = result.results?.length || 0
    ElMessage.success(`批量启动完成：成功 ${total - failed} 个${failed > 0 ? `，失败 ${failed} 个` : ''}`)
    emit('refresh')
  } catch (e: any) {
    ElMessage.error('批量启动失败：' + e.message)
  } finally {
    batchLoading.value = false
  }
}

async function stopAll() {
  batchLoading.value = true
  try {
    const result = await window.api.process.stopBatch()
    const failed = result.failedCount || 0
    const total = result.results?.length || 0
    ElMessage.success(`批量停止完成：成功 ${total - failed} 个${failed > 0 ? `，失败 ${failed} 个` : ''}`)
    emit('refresh')
  } catch (e: any) {
    ElMessage.error('批量停止失败：' + e.message)
  } finally {
    batchLoading.value = false
  }
}

async function exportConfig() {
  try {
    const result = await window.api.config.export()
    if (result.error) {
      ElMessage.error(result.error.message)
    } else {
      ElMessage.success('导出成功')
    }
  } catch (e: any) {
    ElMessage.error('导出失败：' + e.message)
  }
}

async function importConfig() {
  try {
    const dialogResult = await window.api.dialog.showOpenDialog({
      title: '导入配置',
      filters: [{ name: 'JSON', extensions: ['json'] }],
      properties: ['openFile']
    })
    if (dialogResult.canceled || !dialogResult.filePaths?.length) return

    const result = await window.api.config.import(dialogResult.filePaths[0])
    if (result.error) {
      ElMessage.error(result.error.message)
    } else {
      ElMessage.success(`导入成功，新增 ${result.importedCount} 个服务，跳过 ${result.skippedCount} 个`)
      emit('refresh')
    }
  } catch (e: any) {
    ElMessage.error('导入失败：' + e.message)
  }
}

function handleSaved() {
  showAddDialog.value = false
  emit('refresh')
}
</script>

<style scoped>
.toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 8px 16px;
  background: #fff;
  border-bottom: 1px solid #e4e7ed;
  min-height: 48px;
}

.toolbar-left, .toolbar-right {
  display: flex;
  gap: 8px;
}
</style>