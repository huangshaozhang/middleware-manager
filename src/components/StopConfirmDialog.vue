<template>
  <el-dialog
    :model-value="visible"
    @update:model-value="$emit('update:visible', $event)"
    title="停止确认"
    width="420px"
  >
    <div class="stop-confirm">
      <p>以下服务依赖 <strong>{{ serviceName }}</strong>：</p>
      <ul class="dependent-list">
        <li v-for="dep in dependents" :key="dep.serviceId">
          <span class="dep-name">{{ dep.serviceName }}</span>
          <el-tag v-if="dep.isRunning" type="success" size="small">运行中</el-tag>
          <el-tag v-else type="info" size="small">已停止</el-tag>
        </li>
      </ul>
      <p>是否同时停止这些服务？</p>
    </div>
    <template #footer>
      <el-button @click="$emit('update:visible', false)">取消</el-button>
      <el-button type="danger" @click="$emit('confirm')">同时停止</el-button>
    </template>
  </el-dialog>
</template>

<script setup lang="ts">
defineProps<{
  visible: boolean
  serviceName: string
  dependents: Array<{ serviceId: string; serviceName: string; isRunning: boolean }>
}>()

defineEmits(['update:visible', 'confirm'])
</script>

<style scoped>
.stop-confirm p {
  margin-bottom: 8px;
}

.dependent-list {
  list-style: none;
  padding: 0;
  margin: 8px 0;
}

.dependent-list li {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 4px 0;
}

.dep-name {
  font-weight: 500;
}
</style>