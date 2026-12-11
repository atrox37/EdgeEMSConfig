import type { Node } from '@vue-flow/core'

export function topologyMiniMapColor(_node: Node) {
  return 'var(--vt-bg-elevated)'
}

export function topologyMiniMapStrokeColor(_node: Node) {
  return 'var(--vt-topology-edge)'
}
