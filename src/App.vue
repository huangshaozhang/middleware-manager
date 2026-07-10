<template>
  <div class="app-container">
    <Toolbar @refresh="handleRefresh" />
    <div class="main-content">
      <div class="left-panel" :style="{ width: leftPanelWidth + 'px' }">
        <ServiceList @refresh="handleRefresh" />
        <div class="resize-handle" @mousedown="startResize"></div>
      </div>
      <div class="right-panel">
        <LogViewer />
      </div>
    </div>
    <StatusBar />
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted, onUnmounted } from 'vue'
import { useServiceStore } from './stores/serviceStore'
import { useGroupStore } from './stores/groupStore'
import { useLogStore } from './stores/logStore'
import { ServiceStatus } from './types/service'
import Toolbar from './components/Toolbar.vue'
import ServiceList from './components/ServiceList.vue'
import LogViewer from './components/LogViewer.vue'
import StatusBar from './components/StatusBar.vue'

const serviceStore = useServiceStore()
const groupStore = useGroupStore()
const logStore = useLogStore()

const leftPanelWidth = ref(420)
let unsubStatus: (() => void) | null = null
let unsubLog: (() => void) | null = null

onMounted(async () => {
  console.log('window.api exists:', !!window.api)
  console.log('window.api.dialog exists:', !!window.api?.dialog)
  await serviceStore.fetchServices()
  await groupStore.fetchGroups()
  await serviceStore.fetchStatuses()

  unsubStatus = window.api.status.subscribe((_event: any, data: any) => {
    serviceStore.updateStatus(data.serviceId, {
      status: data.currentStatus,
      pid: data.pid,
      exitCode: data.exitCode,
      startedAt: data.startedAt
    })
  })

  watchSelectedService()
})

onUnmounted(() => {
  if (unsubStatus) unsubStatus()
  if (unsubLog) unsubLog()
})

function watchSelectedService() {
  const unwatch = setInterval(() => {
    const serviceId = serviceStore.selectedServiceId
    if (serviceId) {
      if (unsubLog) unsubLog()
      unsubLog = window.api.log.subscribe(serviceId, (_event: any, data: any) => {
        logStore.appendLogs(data.serviceId, data.lines)
      })
    }
  }, 500)
}

async function handleRefresh() {
  await serviceStore.fetchServices()
  await groupStore.fetchGroups()
  await serviceStore.fetchStatuses()
}

function startResize(e: MouseEvent) {
  const startX = e.clientX
  const startWidth = leftPanelWidth.value
  const onMove = (ev: MouseEvent) => {
    const delta = ev.clientX - startX
    leftPanelWidth.value = Math.max(300, Math.min(600, startWidth + delta))
  }
  const onUp = () => {
    document.removeEventListener('mousemove', onMove)
    document.removeEventListener('mouseup', onUp)
  }
  document.addEventListener('mousemove', onMove)
  document.addEventListener('mouseup', onUp)
}
</script>

<style>
* {
  margin: 0;
  padding: 0;
  box-sizing: border-box;
}

html, body, #app {
  height: 100%;
  overflow: hidden;
  font-family: 'Segoe UI', 'Microsoft YaHei', sans-serif;
}

.app-container {
  display: flex;
  flex-direction: column;
  height: 100vh;
  background: #f5f7fa;
}

.main-content {
  display: flex;
  flex: 1;
  overflow: hidden;
}

.left-panel {
  position: relative;
  border-right: 1px solid #e4e7ed;
  background: #fff;
  overflow: hidden;
  display: flex;
  flex-direction: column;
}

.resize-handle {
  position: absolute;
  right: -3px;
  top: 0;
  bottom: 0;
  width: 6px;
  cursor: col-resize;
  z-index: 10;
}

.right-panel {
  flex: 1;
  overflow: hidden;
  background: #1e1e1e;
}
</style>