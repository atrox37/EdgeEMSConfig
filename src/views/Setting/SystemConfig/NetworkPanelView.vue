<template>
  <div class="system-network">
    <div class="system-network__panel">
      <div class="system-network__body">
        <div class="system-network__layout">
          <!-- ── 左：LAN 列表 ── -->
          <aside class="system-network__rail">
            <button
              v-for="port in LAN_PORTS"
              :key="port.lan"
              type="button"
              class="system-network__rail-item"
              :class="{ 'is-active': activeLan === port.lan }"
              :aria-current="activeLan === port.lan ? 'true' : undefined"
              :disabled="applying || loadingLans[port.lan]"
              @click="handleLanSelect(port.lan)"
            >
              <span class="system-network__rail-head">
                <span class="system-network__rail-name">{{ port.label }}</span>
              </span>
              <span class="system-network__rail-meta">
                <span class="system-network__iface">{{ port.iface }}</span>
                <span class="system-network__chip">
                  {{ forms[port.lan].dhcp ? 'DHCP' : 'Static' }}
                </span>
              </span>
            </button>
          </aside>

          <!-- ── 右：选中 LAN 的详情 ── -->
          <section class="system-network__detail">
            <div
              v-for="port in LAN_PORTS"
              v-show="activeLan === port.lan"
              :key="port.lan"
              class="system-network__pane"
            >
              <header class="system-network__pane-header">
                <span class="system-network__pane-title">{{ port.label }}</span>
                <span class="system-network__iface">{{ port.iface }}</span>
                <span class="system-network__chip">
                  {{ forms[port.lan].dhcp ? 'DHCP' : 'Static' }}
                </span>
              </header>

              <div v-loading="loadingLans[port.lan]" class="system-network__pane-body">
                <el-form
                  :ref="(el) => setFormRef(port.lan, el)"
                  :model="forms[port.lan]"
                  :rules="rulesByLan[port.lan]"
                  label-width="140px"
                  class="system-network__form"
                >
                  <el-form-item label="IP Acquire Mode:" prop="dhcp" required>
                    <el-radio-group
                      v-model="forms[port.lan].dhcp"
                      :disabled="loadingLans[port.lan] || applying"
                      @change="handleModeChange(port.lan)"
                    >
                      <el-radio :value="true">Auto(DHCP)</el-radio>
                      <el-radio :value="false">Static</el-radio>
                    </el-radio-group>
                  </el-form-item>

                  <LightCollapseCard
                    :model-value="true"
                    :collapsible="false"
                    auto-height
                    title="IP Configuration"
                    class="system-network__group"
                  >
                    <el-form-item label="IP Address:" prop="ip" :required="!forms[port.lan].dhcp">
                      <el-input
                        v-model="forms[port.lan].ip"
                        :disabled="loadingLans[port.lan] || forms[port.lan].dhcp || applying"
                        :placeholder="forms[port.lan].dhcp ? 'Assigned by DHCP' : '192.168.1.100'"
                      />
                    </el-form-item>

                    <el-form-item
                      label="Subnet Mask:"
                      prop="subnet_mask"
                      :required="!forms[port.lan].dhcp"
                    >
                      <el-input
                        v-model="forms[port.lan].subnet_mask"
                        :disabled="loadingLans[port.lan] || forms[port.lan].dhcp || applying"
                        :placeholder="forms[port.lan].dhcp ? 'Assigned by DHCP' : '255.255.255.0'"
                      />
                    </el-form-item>

                    <el-form-item label="Gateway:" prop="gateway">
                      <el-input
                        v-model="forms[port.lan].gateway"
                        :disabled="loadingLans[port.lan] || forms[port.lan].dhcp || applying"
                        :placeholder="forms[port.lan].dhcp ? 'Assigned by DHCP' : '192.168.1.1'"
                      />
                    </el-form-item>
                  </LightCollapseCard>

                  <LightCollapseCard
                    :model-value="true"
                    :collapsible="false"
                    auto-height
                    title="DNS Configuration"
                    class="system-network__group"
                  >
                    <el-form-item label="Primary DNS:" prop="dns1">
                      <el-input
                        v-model="forms[port.lan].dns1"
                        :disabled="loadingLans[port.lan] || forms[port.lan].dhcp || applying"
                        :placeholder="forms[port.lan].dhcp ? 'Assigned by DHCP' : '8.8.8.8'"
                      />
                    </el-form-item>

                    <el-form-item label="Secondary DNS:" prop="dns2">
                      <el-input
                        v-model="forms[port.lan].dns2"
                        :disabled="loadingLans[port.lan] || forms[port.lan].dhcp || applying"
                        :placeholder="forms[port.lan].dhcp ? 'Assigned by DHCP' : '8.8.4.4'"
                      />
                    </el-form-item>
                  </LightCollapseCard>
                </el-form>
              </div>
            </div>
          </section>
        </div>

        <div v-permission="'engineer'" class="system-network__actions">
          <el-button
            type="primary"
            :loading="applying"
            :disabled="loadingLans[activeLan] || applying || !isLanDirty(activeLan)"
            @click="handleApply"
          >
            Apply
          </el-button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { onMounted, onUnmounted, reactive, ref } from 'vue'
import { ElMessage, ElMessageBox, type FormInstance, type FormRules } from 'element-plus'
import { useRouter } from 'vue-router'
import { useUserStore } from '@/stores/user'
import type { LanValue } from '@/types/systemConfig'
import LightCollapseCard from '@/components/common/LightCollapseCard.vue'
import {
  applyNetworkConfig,
  cancelNetworkApplyRequests,
  cancelNetworkGetRequests,
  cancelNetworkUpdateRequests,
  getNetworkConfig,
  updateNetworkConfig,
} from '@/api/systemConfig'

const router = useRouter()
const userStore = useUserStore()

interface LanForm {
  dhcp: boolean
  ip: string
  subnet_mask: string
  gateway: string
  dns1: string
  dns2: string
}

const LAN_PORTS: { lan: LanValue; label: string; iface: string }[] = [
  { lan: 1, label: 'LAN1', iface: 'eth0' },
  { lan: 2, label: 'LAN2', iface: 'eth1' },
  { lan: 3, label: 'LAN3', iface: 'eth2' },
  { lan: 4, label: 'LAN4', iface: 'eth3' },
]
const LAN_VALUES = LAN_PORTS.map((port) => port.lan)

const emptyForm = (): LanForm => ({
  dhcp: true,
  ip: '',
  subnet_mask: '',
  gateway: '',
  dns1: '',
  dns2: '',
})

const snapshot = (value: LanForm) =>
  JSON.stringify({
    dhcp: value.dhcp,
    ip: value.ip.trim(),
    subnet_mask: value.subnet_mask.trim(),
    gateway: value.gateway.trim(),
    dns1: value.dns1.trim(),
    dns2: value.dns2.trim(),
  })

const activeLan = ref<LanValue>(1)

const forms = reactive<Record<LanValue, LanForm>>({
  1: emptyForm(),
  2: emptyForm(),
  3: emptyForm(),
  4: emptyForm(),
})
const baselines = reactive<Record<LanValue, string>>({
  1: snapshot(emptyForm()),
  2: snapshot(emptyForm()),
  3: snapshot(emptyForm()),
  4: snapshot(emptyForm()),
})
const loadingLans = reactive<Record<LanValue, boolean>>({
  1: false,
  2: false,
  3: false,
  4: false,
})
const loadedLans = reactive<Record<LanValue, boolean>>({
  1: false,
  2: false,
  3: false,
  4: false,
})
const formRefs = ref<Partial<Record<LanValue, FormInstance>>>({})
const applying = ref(false)

const setFormRef = (lan: LanValue, el: unknown) => {
  if (el) formRefs.value[lan] = el as FormInstance
  else delete formRefs.value[lan]
}

const isLanDirty = (lan: LanValue) =>
  loadedLans[lan] && snapshot(forms[lan]) !== baselines[lan]

const isValidIp = (value: string) => {
  if (!value) return false
  const parts = value.split('.')
  if (parts.length !== 4) return false
  return parts.every((part) => {
    if (part === '' || !/^\d+$/.test(part)) return false
    const num = Number(part)
    return num >= 0 && num <= 255
  })
}

/** IP 字段仅在 Static 模式下必填且需为合法 IPv4 */
const createRequiredIpWhenStaticValidator =
  (lan: LanValue, fieldLabel: string, example: string) =>
  (_rule: unknown, value: string, callback: (error?: Error) => void) => {
    if (forms[lan].dhcp) return callback()
    if (!value) return callback(new Error(`Please input ${fieldLabel}, e.g. ${example}`))
    if (!isValidIp(value))
      return callback(new Error(`Please input valid ${fieldLabel}, e.g. ${example}`))
    callback()
  }

/** 可选 IP 字段：留空合法，填了就必须合法 */
const createOptionalIpValidator =
  (lan: LanValue) => (_rule: unknown, value: string, callback: (error?: Error) => void) => {
    if (forms[lan].dhcp) return callback()
    if (!value) return callback()
    if (!isValidIp(value))
      return callback(new Error('Please input valid IPv4 address, e.g. 8.8.8.8'))
    callback()
  }

const rulesByLan = LAN_VALUES.reduce(
  (acc, lan) => {
    acc[lan] = {
      ip: [
        {
          validator: createRequiredIpWhenStaticValidator(lan, 'IP address', '192.168.1.100'),
          trigger: 'blur',
        },
      ],
      subnet_mask: [
        {
          validator: createRequiredIpWhenStaticValidator(lan, 'subnet mask', '255.255.255.0'),
          trigger: 'blur',
        },
      ],
      gateway: [{ validator: createOptionalIpValidator(lan), trigger: 'blur' }],
      dns1: [{ validator: createOptionalIpValidator(lan), trigger: 'blur' }],
      dns2: [{ validator: createOptionalIpValidator(lan), trigger: 'blur' }],
    } satisfies FormRules
    return acc
  },
  {} as Record<LanValue, FormRules>,
)

/** 切换 DHCP / Static 时清掉残留校验提示 */
const handleModeChange = (lan: LanValue) => {
  formRefs.value[lan]?.clearValidate(['ip', 'subnet_mask', 'gateway', 'dns1', 'dns2'])
}

const loadLanConfig = async (lan: LanValue) => {
  loadingLans[lan] = true
  loadedLans[lan] = false
  try {
    const res = await getNetworkConfig(lan)
    if (!res.success) return
    const next: LanForm = {
      dhcp: !!res.data?.dhcp,
      ip: String(res.data?.ip || ''),
      subnet_mask: String(res.data?.subnet_mask || ''),
      gateway: String(res.data?.gateway || ''),
      dns1: String(res.data?.dns1 || ''),
      dns2: String(res.data?.dns2 || ''),
    }
    forms[lan] = next
    baselines[lan] = snapshot(next)
    loadedLans[lan] = true
    formRefs.value[lan]?.clearValidate()
  } catch {
    // 加载失败时保留空表单并由全局请求层提示，避免误提交旧值。
  } finally {
    loadingLans[lan] = false
  }
}

const handleLanSelect = async (lan: LanValue) => {
  if (applying.value || loadingLans[lan]) return
  if (activeLan.value === lan && loadedLans[lan]) return

  activeLan.value = lan
  forms[lan] = emptyForm()
  formRefs.value[lan]?.clearValidate()
  await loadLanConfig(lan)
}

const handleApply = async () => {
  const lan = activeLan.value
  if (!isLanDirty(lan)) {
    ElMessage.info('No changes to apply')
    return
  }

  const valid = await formRefs.value[lan]?.validate().then(() => true).catch(() => false)
  if (!valid) {
    ElMessage.error(`Fix the invalid fields on LAN${lan} before applying`)
    return
  }

  try {
    await ElMessageBox.confirm(
      `Apply changes to LAN${lan} only? The network service will restart, which may disconnect this session and require signing in again.`,
      `Apply LAN${lan} configuration`,
      {
        type: 'warning',
        confirmButtonText: 'Apply',
        cancelButtonText: 'Cancel',
        // 断线风险高，默认聚焦取消
        distinguishCancelAndClose: true,
      },
    )
  } catch {
    return
  }

  applying.value = true
  try {
    cancelNetworkUpdateRequests()
    const res = await updateNetworkConfig({ lan, ...forms[lan] })
    if (!res.success) {
      ElMessage.error(res.message || `LAN${lan} update failed`)
      return
    }

    cancelNetworkApplyRequests()
    const applied = await applyNetworkConfig()
    if (!applied.success) return
    baselines[lan] = snapshot(forms[lan])
    ElMessage.success('Network configuration applied')
    await userStore.clearUserData()
    await router.push('/login')
  } finally {
    applying.value = false
  }
}

onMounted(async () => {
  await loadLanConfig(activeLan.value)
})

onUnmounted(() => {
  cancelNetworkGetRequests()
  cancelNetworkUpdateRequests()
  cancelNetworkApplyRequests()
})
</script>

<style scoped lang="scss">
.system-network {
  height: 100%;
  display: flex;
  flex-direction: column;
}

.system-network__panel {
  flex: 1;
  min-height: 0;
  border: var(--vt-border-width-base) solid var(--vt-border-color);
  border-radius: var(--vt-radius-md);
  box-shadow: var(--vt-shadow-base);
}

.system-network__body {
  height: 100%;
  min-height: 0;
  display: flex;
  flex-direction: column;
  padding: 20px;
}

.system-network__layout {
  flex: 1;
  min-height: 0;
  display: flex;
  gap: 16px;
}

/* ── 左侧 LAN 列表 ── */
.system-network__rail {
  width: 208px;
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
  gap: 8px;
  overflow-y: auto;
  padding-right: 4px;
}

.system-network__rail-item {
  display: flex;
  flex-direction: column;
  gap: 6px;
  width: 100%;
  padding: 10px 12px;
  border: 1px solid var(--vt-border-color);
  border-radius: var(--vt-radius-sm);
  background: transparent;
  color: var(--vt-text-primary);
  font-family: inherit;
  text-align: left;
  cursor: pointer;
  transition:
    border-color var(--vt-transition-fast),
    background-color var(--vt-transition-fast);
}

.system-network__rail-item:hover {
  border-color: var(--vt-border-color-soft);
  background: var(--vt-bg-elevated);
}

.system-network__rail-item:disabled {
  opacity: var(--vt-opacity-disabled);
  cursor: not-allowed;
}

.system-network__rail-item:focus-visible {
  outline: 2px solid var(--vt-color-primary);
  outline-offset: 1px;
}

.system-network__rail-item.is-active {
  border-color: var(--vt-color-primary);
  background: color-mix(in srgb, var(--vt-color-primary) 12%, transparent);
}

.system-network__rail-head {
  display: flex;
  align-items: center;
  gap: 6px;
}

.system-network__rail-name {
  font-size: var(--vt-font-size-base);
  font-weight: var(--vt-font-weight-semibold);
}

.system-network__rail-meta {
  display: flex;
  align-items: center;
  gap: 6px;
}

/* ── 右侧详情 ── */
.system-network__detail {
  flex: 1;
  min-width: 0;
  min-height: 0;
  overflow-y: auto;
  padding-right: 4px;
}

.system-network__pane {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.system-network__pane-header {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
}

.system-network__pane-title {
  font-size: var(--vt-font-size-base);
  font-weight: var(--vt-font-weight-semibold);
  color: var(--vt-text-primary);
}

.system-network__pane-body {
  display: flex;
  flex-direction: column;
}

.system-network__form {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.system-network__group {
  width: 100%;
}

.system-network__group :deep(.light-collapse-card__body) {
  height: auto;
  overflow: visible;
}

.system-network__group :deep(.light-collapse-card__body-inner) {
  height: auto;
}

.system-network__group :deep(.el-form-item:last-child) {
  margin-bottom: 0;
}

.system-network__iface {
  font-family: var(--vt-font-family-mono, ui-monospace, monospace);
  font-size: var(--vt-font-size-xs);
  color: var(--vt-text-secondary);
}

.system-network__chip {
  display: inline-flex;
  align-items: center;
  height: 20px;
  padding: 0 8px;
  border-radius: 10px;
  font-size: var(--vt-font-size-xs);
  font-weight: var(--vt-font-weight-medium);
  color: var(--vt-text-secondary);
  background: var(--vt-bg-elevated);
}

.system-network__actions {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 12px;
  padding-top: 12px;
  margin-top: 12px;
  border-top: var(--vt-border-width-base) solid var(--vt-border-color);
}

@media (max-width: 1100px) {
  .system-network__layout {
    flex-direction: column;
  }

  .system-network__rail {
    width: 100%;
    flex-direction: row;
    flex-wrap: wrap;
    overflow-y: visible;
    padding-right: 0;
  }

  .system-network__rail-item {
    flex: 1 1 150px;
  }

  .system-network__detail {
    overflow-y: visible;
  }
}

:deep(.el-radio-group) {
  flex-wrap: wrap;
  gap: 4px 16px;
}
</style>
