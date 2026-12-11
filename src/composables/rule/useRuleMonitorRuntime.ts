import { computed, ref, type Ref } from 'vue'
import { ElMessage } from 'element-plus'
import wsManager from '@/utils/websocket'
import type { Edge as FlowEdge, Node as FlowNode } from '@vue-flow/core'

interface RuleChainStoreMonitorApi {
  updateMonitorNodes: (nodes: FlowNode[]) => void
  updateMonitorEdges: (edges: FlowEdge[]) => void
}

interface UseRuleMonitorRuntimeOptions {
  currentChainId: Ref<string>
  isMonitorMode: Ref<boolean>
  edges: Ref<FlowEdge[]>
  ruleChainStore: RuleChainStoreMonitorApi
  findNode: (id: string) => FlowNode | undefined
  setNodes: (payload: FlowNode[] | ((nodes: FlowNode[]) => FlowNode[])) => void
  setEdges: (payload: FlowEdge[] | ((edges: FlowEdge[]) => FlowEdge[])) => void
  toObject: () => { nodes: FlowNode[]; edges: FlowEdge[] }
}

interface MonitorVariable {
  type?: string
  name?: string
  instance?: number | string
  instance_name?: string
  point?: number | string
  point_name?: string
  unit?: string
  value?: number
}

function isCompositeVariable(varDef: { type?: string }) {
  const type = String(varDef?.type || '')
    .trim()
    .toLowerCase()
  return type === 'combined' || type === 'composite' || type === 'object' || type === 'array'
}

function normalizeRuleRuntimePayload(rawData: unknown): {
  ruleId: number | null
  executionNodeIds: string[]
  nodeVariables: Map<string, Record<string, number>>
} | null {
  if (!rawData || typeof rawData !== 'object') return null

  const runtime = (rawData as { last_execution?: unknown }).last_execution
  if (!runtime || typeof runtime !== 'object') return null
  const ruleIdRaw = (rawData as { rule_id?: unknown }).rule_id
  const ruleId = typeof ruleIdRaw === 'number' ? ruleIdRaw : Number(ruleIdRaw) || null

  const executionPath = Array.isArray((runtime as { execution_path?: unknown }).execution_path)
    ? (runtime as { execution_path: unknown[] }).execution_path
    : []
  const executionNodeIds: string[] = []
  const nodeVariables = new Map<string, Record<string, number>>()

  executionPath.forEach((item) => {
    if (typeof item === 'string' || typeof item === 'number') {
      const nodeId = String(item)
      if (nodeId && nodeId !== 'undefined' && nodeId !== 'null') {
        executionNodeIds.push(nodeId)
      }
    }
  })

  const nodeDetails = (runtime as { node_details?: Record<string, unknown> }).node_details
  if (nodeDetails && typeof nodeDetails === 'object') {
    Object.entries(nodeDetails).forEach(([nodeId, detail]) => {
      if (!nodeId || nodeId === 'start' || nodeId === 'end') return
      const inputValues = (detail as { input_values?: Record<string, number> })?.input_values
      if (inputValues && typeof inputValues === 'object' && Object.keys(inputValues).length > 0) {
        nodeVariables.set(nodeId, inputValues)
      }
    })
  }

  return {
    ruleId,
    executionNodeIds,
    nodeVariables,
  }
}

export function useRuleMonitorRuntime(options: UseRuleMonitorRuntimeOptions) {
  const subscriptionId = ref('')
  const lastActiveNodeIds = ref<Set<string>>(new Set())
  const nodeVariablesData = ref<Map<string, Record<string, number>>>(new Map())

  let simTimer: ReturnType<typeof setInterval> | null = null

  function formatNodeVarValue(value: unknown): string {
    if (value === undefined || value === null || value === '') return '-'
    if (typeof value === 'number' && Number.isFinite(value)) {
      return Number(value.toFixed(3)).toString()
    }
    if (typeof value === 'string') {
      const trimmed = value.trim()
      if (!trimmed) return '-'
      if (/^-?\d+(\.\d+)?$/.test(trimmed)) {
        const asNum = Number(trimmed)
        if (Number.isFinite(asNum)) {
          return Number(asNum.toFixed(3)).toString()
        }
      }
      return value
    }
    return String(value)
  }

  const nodeVarsById = computed(() => {
    const rowsByNode = new Map<string, MonitorVariable[]>()
    for (const [id, values] of nodeVariablesData.value) {
      const node = options.findNode(id)
      const definitions: MonitorVariable[] | undefined = node?.data?.config?.variables
      if (!node || node.type === 'start' || node.type === 'end' || !Array.isArray(definitions)) {
        continue
      }

      const rows = definitions
        .filter((variable) => !isCompositeVariable(variable))
        .map((variable) => ({
          ...variable,
          value: values[variable.name || String(variable.point ?? '')],
        }))
      if (rows.length) rowsByNode.set(id, rows)
    }
    return rowsByNode
  })

  function clearSimulation() {
    if (simTimer) {
      clearInterval(simTimer)
      simTimer = null
    }
  }

  function resetRuntimeVisuals() {
    options.setEdges((prev) =>
      prev.map((edge) => ({
        ...edge,
        class: '',
        data: { ...(edge.data || {}), isAnimating: false },
      })),
    )
    options.setNodes((prev) =>
      prev.map((node) => ({
        ...node,
        class: '',
        data: { ...(node.data || {}), status: '' },
      })),
    )
  }

  function applyActiveRuntime(activeNodeIds: string[]) {
    const activeNodes = new Set(activeNodeIds)
    const currentEdges = options.edges.value
    const activeEdges = currentEdges
      .filter((edge) => activeNodes.has(String(edge.source)) && activeNodes.has(String(edge.target)))
      .map((edge) => String(edge.id))
    const activeEdgeSet = new Set(activeEdges)

    options.setNodes((prev) =>
      prev.map((node) => ({
        ...node,
        class: activeNodes.has(String(node.id)) ? 'active-node' : '',
      })),
    )
    options.setEdges((prev) =>
      prev.map((edge) => ({
        ...edge,
        class: activeEdgeSet.has(String(edge.id)) ? 'active-edge' : '',
        data: { ...(edge.data || {}), isAnimating: activeEdgeSet.has(String(edge.id)) },
      })),
    )

    if (options.isMonitorMode.value) {
      const flowObj = options.toObject()
      options.ruleChainStore.updateMonitorNodes(flowObj.nodes)
      options.ruleChainStore.updateMonitorEdges(flowObj.edges)
    }
  }

  function applyRuntimeUpdate(data: unknown) {
    const normalized = normalizeRuleRuntimePayload(data)
    if (!normalized) return

    const currentRuleId = Number(options.currentChainId.value)
    if (normalized.ruleId != null && currentRuleId && normalized.ruleId !== currentRuleId) return
    if (!normalized.executionNodeIds.length) return

    nodeVariablesData.value = normalized.nodeVariables

    const currentActiveSet = new Set<string>(normalized.executionNodeIds)
    const lastActiveSet = lastActiveNodeIds.value
    const hasChanged =
      currentActiveSet.size !== lastActiveSet.size ||
      !Array.from(currentActiveSet).every((id) => lastActiveSet.has(id))

    if (hasChanged) {
      lastActiveNodeIds.value = currentActiveSet
      applyActiveRuntime(normalized.executionNodeIds)
    }
  }

  function startMonitorSubscription() {
    if (!options.isMonitorMode.value) return
    try {
      subscriptionId.value = wsManager.subscribe(
        {
          source: 'rule',
          channels: [Number(options.currentChainId.value)],
          interval: 1000,
        },
        {
          onBatchDataUpdate: (payload: unknown) => {
            try {
              applyRuntimeUpdate(payload)
            } catch (error) {
              console.error('[RuleChainEditor] 处理规则执行数据失败:', error)
              ElMessage.error('Failed to process rule execution update')
            }
          },
        } as Parameters<typeof wsManager.subscribe>[1],
      )
    } catch (error) {
      console.error('[RuleChainEditor] 订阅规则失败:', error)
      ElMessage.error('Failed to subscribe to rule updates')
    }
  }

  function stopMonitorSubscription() {
    try {
      wsManager.unsubscribe(subscriptionId.value)
    } catch {
      // ignore unsubscribe errors
    }
  }

  function startSimulation() {
    if (!options.isMonitorMode.value) return
    clearSimulation()
    resetRuntimeVisuals()
  }

  function clearMonitorOverlay() {
    nodeVariablesData.value.clear()
    lastActiveNodeIds.value.clear()
  }

  return {
    nodeVarsById,
    formatNodeVarValue,
    startMonitorSubscription,
    stopMonitorSubscription,
    startSimulation,
    clearSimulation,
    resetRuntimeVisuals,
    clearMonitorOverlay,
  }
}
