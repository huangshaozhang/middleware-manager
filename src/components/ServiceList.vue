<template>
  <div class="service-list">
    <div v-for="group in groupedServices" :key="group.name" class="group-section">
      <div class="group-header" @click="group.expanded = !group.expanded">
        <el-icon><ArrowRight :class="{ rotated: group.expanded }" /></el-icon>
        <span class="group-name">{{ group.name }}</span>
        <span class="group-count">({{ group.services.length }})</span>
        <div class="group-actions" @click.stop>
          <el-button size="small" type="success" link @click="startGroup(group.name)">启动</el-button>
          <el-button size="small" type="danger" link @click="stopGroup(group.name)">停止</el-button>
        </div>
      </div>
      <div v-show="group.expanded" class="group-services">
        <ServiceCard
          v-for="service in group.services"
          :key="service.id"
          :service="service"
          :selected="service.id === serviceStore.selectedServiceId"
          @select="serviceStore.selectService(service.id)"
          @refresh="$emit('refresh')"
        />
      </div>
    </div>
    <div v-if="ungroupedServices.length" class="group-section">
      <div class="group-header" @click="ungroupedExpanded = !ungroupedExpanded">
        <el-icon><ArrowRight :class="{ rotated: ungroupedExpanded }" /></el-icon>
        <span class="group-name">未分组</span>
        <span class="group-count">({{ ungroupedServices.length }})</span>
      </div>
      <div v-show="ungroupedExpanded" class="group-services">
        <ServiceCard
          v-for="service in ungroupedServices"
          :key="service.id"
          :service="service"
          :selected="service.id === serviceStore.selectedServiceId"
          @select="serviceStore.selectService(service.id)"
          @refresh="$emit('refresh')"
        />
      </div>
    </div>
    <div v-if="serviceStore.services.length === 0" class="empty-tip">
      暂无服务，请点击"新增服务"添加
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue'
import { ElMessage } from 'element-plus'
import { ArrowRight } from '@element-plus/icons-vue'
import { useServiceStore } from '../stores/serviceStore'
import { useGroupStore } from '../stores/groupStore'
import ServiceCard from './ServiceCard.vue'

const emit = defineEmits(['refresh'])
const serviceStore = useServiceStore()
const groupStore = useGroupStore()
const ungroupedExpanded = ref(true)

const groupedServices = computed(() => {
  return groupStore.groups.map(g => ({
    name: g.name,
    services: serviceStore.services.filter(s => s.groupName === g.name),
    expanded: ref(true)
  }))
})

const ungroupedServices = computed(() => {
  return serviceStore.services.filter(s => !s.groupName)
})

async function startGroup(groupName: string) {
  try {
    const result = await window.api.process.startBatch(groupName)
    ElMessage.success(`分组启动完成：成功 ${result.results?.length - (result.failedCount || 0)} 个`)
    emit('refresh')
  } catch (e: any) {
    ElMessage.error('分组启动失败')
  }
}

async function stopGroup(groupName: string) {
  try {
    const result = await window.api.process.stopBatch(groupName)
    ElMessage.success(`分组停止完成：成功 ${result.results?.length - (result.failedCount || 0)} 个`)
    emit('refresh')
  } catch (e: any) {
    ElMessage.error('分组停止失败')
  }
}
</script>

<style scoped>
.service-list {
  flex: 1;
  overflow-y: auto;
  padding: 8px;
}

.group-section {
  margin-bottom: 4px;
}

.group-header {
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 6px 8px;
  cursor: pointer;
  border-radius: 4px;
  font-size: 13px;
  font-weight: 600;
  color: #606266;
  user-select: none;
}

.group-header:hover {
  background: #f5f7fa;
}

.group-name {
  flex: 1;
}

.group-count {
  color: #909399;
  font-weight: normal;
  font-size: 12px;
}

.group-actions {
  display: flex;
  gap: 2px;
}

.rotated {
  transform: rotate(90deg);
}

.group-services {
  padding-left: 8px;
}

.empty-tip {
  text-align: center;
  color: #909399;
  padding: 40px 16px;
  font-size: 14px;
}
</style>