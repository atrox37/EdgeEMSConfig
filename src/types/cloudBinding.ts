export interface CloudLinkConfig {
  url: string
  key: string
  status: boolean
  device_sn: string
}

export interface ActivateCloudLinkRequest {
  url?: string
  key?: string
}
