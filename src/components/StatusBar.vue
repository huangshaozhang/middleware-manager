<template>
  <div class="status-bar">
    <span>服务总数: {{ serviceStore.services.length }}</span>
    <span class="running">运行中: {{ serviceStore.runningCount }}</span>
    <span class="stopped">已停止: {{ serviceStore.stoppedCount }}</span>
    <span class="error">异常退出: {{ serviceStore.errorCount }}</span>
    <span class="spacer"></span>
    <el-button size="small" link @click="showGroupManager = true">分组管理</el-button>
    <GroupManager v-model:visible="showGroupManager" @changed="handleGroupChanged" />
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { useServiceStore } from '../stores/serviceStore'
import GroupManager from './GroupManager.vue'

const serviceStore = useServiceStore()
const showGroupManager = ref(false)

const emit = defineEmits(['refresh'])

function handleGroupChanged() {
  emit('refresh')
}
</script>

<style scoped>
.status-bar {
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 6px 16px;
  background: #fff;
  border-top: 1px solid #e4e7ed;
  font-size: 12px;
  color: #606266;
}

.spacer { flex: 1; }

.running { color: #67c23a; }
.stopped { color: #909399; }
.error { color: #f56c6c; }
</style>