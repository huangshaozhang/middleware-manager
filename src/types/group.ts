export interface GroupConfig {
  id: string
  name: string
  sortOrder: number
}

export interface GroupListResponse {
  groups: GroupConfig[]
}

export interface GroupCreateRequest {
  name: string
}

export interface GroupCreateResponse {
  group: GroupConfig
}

export interface GroupDeleteRequest {
  groupId: string
}

export interface GroupDeleteResponse {
  success: boolean
}

export interface GroupAssignServiceRequest {
  serviceId: string
  groupName?: string
}

export interface GroupAssignServiceResponse {
  success: boolean
}