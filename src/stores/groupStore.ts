import { defineStore } from 'pinia'
import { ref } from 'vue'
import type { GroupConfig } from '../types/group'

export const useGroupStore = defineStore('group', () => {
  const groups = ref<GroupConfig[]>([])

  async function fetchGroups() {
    const result = await window.api.group.list()
    if (result.groups) {
      groups.value = result.groups
    }
  }

  return { groups, fetchGroups }
})