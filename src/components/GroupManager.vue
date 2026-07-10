<template>
  <el-dialog
    :model-value="visible"
    @update:model-value="$emit('update:visible', $event)"
    title="分组管理"
    width="400px"
  >
    <div class="group-manager">
      <div class="add-group">
        <el-input v-model="newGroupName" placeholder="输入分组名称" maxlength="30" @keyup.enter="createGroup">
          <template #append>
            <el-button @click="createGroup" :loading="creating">创建</el-button>
          </template>
        </el-input>
      </div>
      <div class="group-list">
        <div v-for="group in groupStore.groups" :key="group.id" class="group-item">
          <span class="group-item-name">{{ group.name }}</span>
          <el-button type="danger" link :icon="Delete" @click="deleteGroup(group.id, group.name)" />
        </div>
        <div v-if="groupStore.groups.length === 0" class="empty-tip">暂无分组</div>
      </div>
    </div>
  </el-dialog>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { Delete } from '@element-plus/icons-vue'
import { useGroupStore } from '../stores/groupStore'

const props = defineProps<{ visible: boolean }>()
const emit = defineEmits(['update:visible', 'changed'])

const groupStore = useGroupStore()
const newGroupName = ref('')
const creating = ref(false)

async function createGroup() {
  if (!newGroupName.value.trim()) {
    ElMessage.warning('请输入分组名称')
    return
  }
  creating.value = true
  try {
    const result = await window.api.group.create(newGroupName.value.trim())
    if (result.error) {
      ElMessage.error(result.error.message)
    } else {
      ElMessage.success('创建成功')
      newGroupName.value = ''
      await groupStore.fetchGroups()
      emit('changed')
    }
  } finally {
    creating.value = false
  }
}

async function deleteGroup(groupId: string, groupName: string) {
  try {
    await ElMessageBox.confirm(`确定删除分组"${groupName}"吗？该分组下的服务将变为未分组状态。`, '确认删除', { type: 'warning' })
    const result = await window.api.group.delete(groupId)
    if (result.error) {
      ElMessage.error(result.error.message)
    } else {
      ElMessage.success('删除成功')
      await groupStore.fetchGroups()
      emit('changed')
    }
  } catch {}
}
</script>

<style scoped>
.group-manager {
  padding: 0;
}

.add-group {
  margin-bottom: 16px;
}

.group-list {
  max-height: 300px;
  overflow-y: auto;
}

.group-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 8px 0;
  border-bottom: 1px solid #f0f0f0;
}

.group-item-name {
  font-size: 14px;
}

.empty-tip {
  text-align: center;
  color: #909399;
  padding: 20px;
}
</style>