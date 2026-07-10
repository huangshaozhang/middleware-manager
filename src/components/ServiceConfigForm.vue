<template>
  <el-dialog
    :model-value="visible"
    @update:model-value="$emit('update:visible', $event)"
    :title="isEdit ? '编辑服务' : '新增服务'"
    width="560px"
    :close-on-click-modal="false"
  >
    <el-form :model="form" :rules="rules" ref="formRef" label-width="100px" size="default">
      <el-form-item label="服务名称" prop="name">
        <el-input v-model="form.name" placeholder="1-50个字符" maxlength="50" />
      </el-form-item>
      <el-form-item label="工作目录" prop="workingDir">
        <div style="display: flex; gap: 8px; width: 100%">
          <el-input v-model="form.workingDir" placeholder="服务所在目录（必填）" />
          <el-button @click="selectWorkingDir">浏览</el-button>
        </div>
      </el-form-item>
      <el-form-item label="启动命令" prop="startCommand">
        <el-input v-model="form.startCommand" placeholder="如: startup.cmd 或 bin\kafka-server-start.bat config\server.properties" maxlength="500" />
      </el-form-item>
      <el-form-item label="停止命令" prop="stopCommand">
        <el-input v-model="form.stopCommand" placeholder="如: shutdown.cmd 或 nginx -s quit" maxlength="500" />
      </el-form-item>
      <el-form-item label="所属分组" prop="groupName">
        <el-select v-model="form.groupName" clearable placeholder="选择分组" style="width: 100%">
          <el-option v-for="g in groupStore.groups" :key="g.id" :label="g.name" :value="g.name" />
        </el-select>
      </el-form-item>
      <el-form-item label="环境变量">
        <div class="env-vars">
          <div v-for="(_, index) in envList" :key="index" class="env-row">
            <el-input v-model="envList[index].key" placeholder="变量名" style="width: 40%" />
            <el-input v-model="envList[index].value" placeholder="变量值" style="width: 45%" />
            <el-button :icon="Delete" type="danger" link @click="envList.splice(index, 1)" />
          </div>
          <el-button :icon="Plus" type="primary" link @click="envList.push({ key: '', value: '' })">添加</el-button>
        </div>
      </el-form-item>
      <el-form-item label="依赖服务">
        <DependencyConfigComponent
          v-model="dependencies"
          :exclude-service-id="service?.id"
        />
      </el-form-item>
    </el-form>
    <template #footer>
      <el-button @click="$emit('update:visible', false)">取消</el-button>
      <el-button type="primary" @click="handleSubmit" :loading="submitting">保存</el-button>
    </template>
  </el-dialog>
</template>

<script setup lang="ts">
import { ref, reactive, computed, watch } from 'vue'
import { ElMessage } from 'element-plus'
import type { FormInstance, FormRules } from 'element-plus'
import { Delete, Plus } from '@element-plus/icons-vue'
import { useGroupStore } from '../stores/groupStore'
import type { ServiceConfig, DependencyConfig } from '../types/service'
import DependencyConfigComponent from './DependencyConfig.vue'

const props = defineProps<{
  visible: boolean
  service?: ServiceConfig
}>()

const emit = defineEmits(['update:visible', 'saved'])
const groupStore = useGroupStore()

const formRef = ref<FormInstance>()
const submitting = ref(false)
const isEdit = computed(() => !!props.service)

const form = reactive({
  name: '',
  workingDir: '',
  startCommand: '',
  stopCommand: '',
  groupName: ''
})

const envList = ref<Array<{ key: string; value: string }>>([])
const dependencies = ref<DependencyConfig[]>([])

const validateStartCommand = (_rule: any, value: string, callback: any) => {
  if (!value || !value.trim()) {
    callback(new Error('启动命令不能为空'))
    return
  }
  if ([">>", "&&", "||"].some(ch => value.includes(ch)) || /(?<!>)>(?!>)/.test(value)) {
    callback(new Error('启动命令包含非法字符'))
    return
  }
  callback()
}

const validateStopCommand = (_rule: any, value: string, callback: any) => {
  if (!value || !value.trim()) {
    callback()
    return
  }
  if ([">>", "&&", "||"].some(ch => value.includes(ch)) || /(?<!>)>(?!>)/.test(value)) {
    callback(new Error('停止命令包含非法字符'))
    return
  }
  callback()
}

const rules: FormRules = {
  name: [{ required: true, message: '请输入服务名称', trigger: 'blur' }],
  workingDir: [{ required: true, message: '请输入工作目录', trigger: 'blur' }],
  startCommand: [{ required: true, validator: validateStartCommand, trigger: 'blur' }],
  stopCommand: [{ validator: validateStopCommand, trigger: 'blur' }]
}

watch(() => props.visible, (val) => {
  if (val && props.service) {
    form.name = props.service.name
    form.workingDir = props.service.workingDir
    form.startCommand = props.service.startCommand
    form.stopCommand = props.service.stopCommand
    form.groupName = props.service.groupName
    envList.value = Object.entries(props.service.envVars || {}).map(([key, value]) => ({ key, value }))
    dependencies.value = [...(props.service.dependencies || [])]
  } else if (val) {
    form.name = ''
    form.workingDir = ''
    form.startCommand = ''
    form.stopCommand = ''
    form.groupName = ''
    envList.value = []
    dependencies.value = []
  }
})

async function selectWorkingDir() {
  try {
    const result = await window.api.dialog.showOpenDialog({
      title: '选择工作目录',
      properties: ['openDirectory']
    })
    if (!result.canceled && result.filePaths?.length) {
      form.workingDir = result.filePaths[0]
    }
  } catch (e: any) {
    ElMessage.error('打开文件夹对话框失败：' + e.message)
  }
}

async function handleSubmit() {
  if (!formRef.value) return
  await formRef.value.validate()

  const envVars: Record<string, string> = {}
  for (const item of envList.value) {
    if (item.key.trim() && item.value.trim()) {
      envVars[item.key.trim()] = item.value.trim()
    }
  }

  submitting.value = true
  try {
    let result
    if (isEdit.value && props.service) {
      result = await window.api.service.update({
        id: props.service.id,
        name: form.name,
        startCommand: form.startCommand,
        workingDir: form.workingDir,
        stopCommand: form.stopCommand || undefined,
        envVars,
        groupName: form.groupName || undefined,
        dependencies: JSON.parse(JSON.stringify(dependencies.value))
      })
    } else {
      result = await window.api.service.create({
        name: form.name,
        startCommand: form.startCommand,
        workingDir: form.workingDir,
        stopCommand: form.stopCommand || undefined,
        envVars,
        groupName: form.groupName || undefined,
        dependencies: JSON.parse(JSON.stringify(dependencies.value))
      })
    }

    if (result.error) {
      ElMessage.error(result.error.message)
    } else {
      ElMessage.success(isEdit.value ? '保存成功' : '创建成功')
      emit('update:visible', false)
      emit('saved')
    }
  } catch (e: any) {
    ElMessage.error('操作失败：' + e.message)
  } finally {
    submitting.value = false
  }
}
</script>

<style scoped>
.env-vars {
  width: 100%;
}

.env-row {
  display: flex;
  gap: 8px;
  align-items: center;
  margin-bottom: 6px;
}
</style>
