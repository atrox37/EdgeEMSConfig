<template>
  <FormDialog
    ref="dialogRef"
    title="Device Instance Detail"
    width="800px"
    style="height: 80%;"
    :show-close="!submitLoading"
    :close-on-press-escape="!submitLoading"
    @close="handleClose"
  >
    <template #dialog-body>
      <div class="voltage-class instance-detail-dialog">
        <el-form
          ref="formRef"
          :model="form"
          :rules="rules"
          :disabled="submitLoading"
          label-width="120px"
          class="instance-detail__form"
        >
          <LightCollapseCard
            v-model="isBasicOpen"
            title="Basic Information"
            class="instance-detail__basic-card"
            :collapsible="false"
          >
            <div class="instance-detail__section">
              <el-form-item v-if="isEditing && !isCreateMode" label="Instance ID:" prop="instance_id">
                <span class="instance-detail__readonly-text">{{ form.instance_id }}</span>
              </el-form-item>
              <el-form-item label="Instance Name:" prop="instance_name">
                <el-input v-if="isEditing" v-model="form.instance_name" placeholder="Please enter instance name" />
                <span v-else class="instance-detail__readonly-text">{{ form.instance_name }}</span>
              </el-form-item>

              <el-form-item label="Product Name:" prop="product_name">
                <!-- 新增时可选，修改时只读 -->
                <el-select v-if="isCreateMode" v-model="form.product_name" :fit-input-width="true" placeholder="Please select product"
                  filterable>
                  <el-option v-for="product in props.productOptions" :key="product.value" :label="product.label"
                    :value="product.value" />
                </el-select>
                <span v-else class="instance-detail__readonly-text">{{ productLabel }}</span>
              </el-form-item>
            </div>
          </LightCollapseCard>

          <LightCollapseCard
            v-if="selectedProduct"
            v-model="isPropertiesOpen"
            title="Properties"
            class="instance-detail__properties-card"
            :collapsible="false"
          >
            <div class="instance-detail__properties">
              <p v-if="propertyStatus === 'loading'" role="status">Loading properties…</p>
              <div v-else-if="propertyStatus === 'error'" class="instance-detail__property-error">
                <span role="alert">Could not load properties for this product.</span>
                <el-button @click="propertyLoadAttempt++">Retry</el-button>
              </div>
              <p v-else-if="isStationProduct && !hasCoordinateFields" role="alert">
                This station template must define Longitude and Latitude.
              </p>
              <p v-else-if="propertyFields.length === 0">This product has no properties.</p>
              <el-form-item
                v-for="property in propertyFields"
                :key="property.property_id"
                class="instance-detail__property"
                :label="property.name + ':'"
                label-width="220px"
                :required="isEditing && isRequiredProperty(property)"
                :error="propertyError(property)"
              >
                <el-select
                  v-if="isEditing && property.options?.length"
                  :model-value="propertyValue(property)"
                  @update:model-value="propertyDrafts[property.property_id] = $event"
                  clearable
                  :value-on-clear="''"
                  :title="property.description || undefined"
                  placeholder="Select a value"
                >
                  <el-option
                    v-for="option in property.options"
                    :key="option"
                    :label="option"
                    :value="option"
                  />
                </el-select>
                <el-input
                  v-else
                  :model-value="propertyValue(property)"
                  :readonly="!isEditing"
                  :placeholder="isEditing ? undefined : '—'"
                  @update:model-value="propertyDrafts[property.property_id] = $event"
                  :inputmode="property.type === 'number' ? 'decimal' : 'text'"
                  :title="property.description || undefined"
                >
                  <template v-if="property.unit" #suffix>
                    <span class="instance-detail__property-unit">{{ property.unit }}</span>
                  </template>
                </el-input>
              </el-form-item>
            </div>
          </LightCollapseCard>
        </el-form>
      </div>
    </template>

    <template #dialog-footer>
      <el-button :disabled="submitLoading" @click="handleCancel">{{
        isCreateMode ? 'Cancel' : isEditing ? 'Cancel Edit' : 'Cancel'
        }}</el-button>
      <el-button v-if="!isEditing && !forceReadOnly" type="primary" @click="handleEdit"> Edit </el-button>
      <el-button
        v-else-if="isEditing"
        type="primary"
        :loading="submitLoading"
        :disabled="!canSubmitProperties"
        @click="handleSubmit"
      >
        Submit
      </el-button>
    </template>
  </FormDialog>
</template>

<script setup lang="ts">
import type { FormInstance } from 'element-plus'
import { ElMessage } from 'element-plus'
import {
  createInstance,
  getInstanceDetail,
  getProductPoints,
  updateInstance,
} from '@/api/devicesManagement'
import { getProductDisplayName } from '@/constants/deviceProducts'
import type { AddDeviceInstanceDetail, DeviceInstanceDetail, ProductProperty } from '@/types/deviceConfiguration'
import LightCollapseCard from '@/components/common/LightCollapseCard.vue'
const props = defineProps<{
  productOptions: { label: string; value: string }[]
}>()

const formRef = ref<FormInstance>()
const dialogRef = ref<any>()

// 响应式数据
const isEditing = ref(false)
const forceReadOnly = ref(false)
const isBasicOpen = ref(true)
const isPropertiesOpen = ref(true)
const isCreateMode = computed(() => isEditing.value && form.value.instance_id === null)
const didUpdate = ref(false)
const submitLoading = ref(false)

// 表单数据
const form = ref<DeviceInstanceDetail>({
  instance_id: 0,
  instance_name: '',
  product_name: '',
  properties: {},
})

const productLabel = computed(() => {
  const name = form.value.product_name
  return props.productOptions.find((product) => product.value === name)?.label ?? getProductDisplayName(name)
})

const selectedProduct = computed(() =>
  dialogRef.value?.dialogVisible ? form.value.product_name : '',
)
const propertyFields = ref<ProductProperty[]>([])
const propertyDrafts = ref<Record<number, string>>({})
const propertyStatus = ref<'idle' | 'loading' | 'ready' | 'error'>('idle')
const propertyLoadAttempt = ref(0)
const productType = ref<string>()
const stationCoordinateNames = ['Longitude', 'Latitude']
const isStationProduct = computed(
  () => selectedProduct.value === 'Station' || productType.value === 'Station',
)

function isRequiredProperty(property: ProductProperty) {
  return isStationProduct.value && stationCoordinateNames.includes(property.name)
}

const hasCoordinateFields = computed(() =>
  stationCoordinateNames.every((name) => propertyFields.value.some((property) => property.name === name)),
)

function savedPropertyValue(property: ProductProperty): string {
  const saved = form.value.properties[property.name]
  if (saved === null && isRequiredProperty(property)) return ''
  return typeof saved === 'string' ? saved : (JSON.stringify(saved) ?? '')
}

function propertyValue(property: ProductProperty): string {
  return propertyDrafts.value[property.property_id] ?? savedPropertyValue(property)
}

function invalidPropertyNumber(property: ProductProperty) {
  const raw = propertyValue(property)
  return (
    isEditing.value &&
    property.type === 'number' &&
    raw !== savedPropertyValue(property) &&
    raw.trim() !== '' &&
    !Number.isFinite(Number(raw))
  )
}

function propertyError(property: ProductProperty) {
  if (
    isEditing.value &&
    isRequiredProperty(property) &&
    propertyDrafts.value[property.property_id]?.trim() === ''
  ) {
    return property.name + ' is required.'
  }
  return invalidPropertyNumber(property) ? 'Enter a valid number.' : ''
}

function parsePropertyInput(property: ProductProperty) {
  const raw = propertyValue(property)
  return property.type === 'number' ? Number(raw) : raw
}

const canSubmitProperties = computed(() => {
  if ((isCreateMode.value || isStationProduct.value) && propertyStatus.value !== 'ready') return false
  if (isStationProduct.value && !hasCoordinateFields.value) return false

  return !propertyFields.value.some(
    (property) =>
      invalidPropertyNumber(property) ||
      (isRequiredProperty(property) && propertyValue(property).trim() === ''),
  )
})

watch(
  [selectedProduct, propertyLoadAttempt],
  async ([productName], _previous, onCleanup) => {
    propertyFields.value = []
    propertyDrafts.value = {}
    productType.value = undefined
    propertyStatus.value = productName ? 'loading' : 'idle'
    if (!productName) return

    let active = true
    onCleanup(() => {
      active = false
    })
    try {
      const response = await getProductPoints(productName, { skipGlobalLoading: true })
      if (!active) return
      const product = response.success && response.data?.product
      if (!product) {
        propertyStatus.value = 'error'
        return
      }
      productType.value = product.type
      propertyFields.value = product.properties ?? []
      propertyStatus.value = 'ready'
    } catch {
      if (active) propertyStatus.value = 'error'
    }
  },
  { flush: 'sync' },
)

// 原始表单快照，用于取消编辑时恢复
const originalFormSnapshot = ref<DeviceInstanceDetail | null>(null)
const applyDetail = (detailData: DeviceInstanceDetail) => {
  form.value = {
    instance_id: detailData.instance_id,
    instance_name: detailData.instance_name,
    product_name: detailData.product_name,
    properties: detailData.properties ?? {},
  }
  propertyDrafts.value = {}
  originalFormSnapshot.value = JSON.parse(JSON.stringify(form.value))
}

// 表单验证规则
const rules = {
  instance_name: [
    { required: true, message: 'Please enter instance name', trigger: 'blur' },
    { min: 2, max: 32, message: 'Instance name length is 2-32 characters', trigger: 'blur' },
  ],
  // 产品不可编辑，校验保持必填但由初始数据提供
  product_name: [{ required: true, message: 'Please select product', trigger: 'change' }],
}

// 打开对话框
const open = async (
  instanceIdOrNull: number | null,
  options?: { productName?: string; readOnly?: boolean },
) => {
  forceReadOnly.value = !!options?.readOnly
  // 新建：传入 null 时，清空表单并进入编辑状态
  try {
    if (!instanceIdOrNull) {
      isEditing.value = false
      isBasicOpen.value = true
      isPropertiesOpen.value = true
      didUpdate.value = false
      form.value = {
        instance_id: null,
        instance_name: '',
        product_name: options?.productName ?? '',
        properties: {},
      } as any
      isEditing.value = true
      originalFormSnapshot.value = JSON.parse(JSON.stringify(form.value))
    } else {
      isEditing.value = false
      isBasicOpen.value = true
      isPropertiesOpen.value = true
      didUpdate.value = false
      const detailData = await getInstanceDetail(instanceIdOrNull)
      applyDetail(detailData.data.instance)
    }

    nextTick(() => {
      if (dialogRef.value) {
        dialogRef.value.dialogVisible = true
        formRef.value?.clearValidate()
      }
    })
  } catch (error) {
    console.error(error)
  }
}

// 关闭对话框
const close = () => {
  if (dialogRef.value) {
    dialogRef.value.dialogVisible = false
  }
}

// 取消
const handleCancel = () => {
  // 重置编辑状态
  if (isEditing.value && !isCreateMode.value) {
    isEditing.value = false
    propertyDrafts.value = {}
    // 恢复原始表单
    if (originalFormSnapshot.value) {
      form.value = JSON.parse(JSON.stringify(originalFormSnapshot.value))
    }
  } else {
    if (didUpdate.value) {
      emit('submit')
      didUpdate.value = false
    }
    close()
  }
}

// 编辑
const handleEdit = () => {
  if (forceReadOnly.value) return
  // 生成原始快照（若尚未生成）
  if (!originalFormSnapshot.value) {
    originalFormSnapshot.value = JSON.parse(JSON.stringify(form.value))
  }
  isEditing.value = true
}

// 提交
const handleSubmit = () => {
  formRef.value?.validate(async (valid) => {
    if (valid && !submitLoading.value && canSubmitProperties.value) {
      submitLoading.value = true
      try {
        if (isCreateMode.value) {
          const data: AddDeviceInstanceDetail = {
            instance_name: form.value.instance_name,
            product_name: form.value.product_name,
            properties: Object.fromEntries(
              propertyFields.value
                .filter((property) => propertyValue(property).trim() !== '')
                .map((property) => [property.name, parsePropertyInput(property)]),
            ),
          }
          const res = await createInstance(data)
          if (res.success) {
            ElMessage.success('Device instance created successfully')
            isEditing.value = false
            emit('submit')
            emit('created', {
              instance_id: res.data?.instance?.instance_id ?? res.data?.instance_id,
              instance_name: form.value.instance_name,
              product_name: form.value.product_name,
            })
            close()
          }
        } else {
          const { instance_id, instance_name } = form.value
          const changedProperties = propertyFields.value.filter(
            (property) => propertyValue(property) !== savedPropertyValue(property),
          )
          const nameChanged = instance_name !== originalFormSnapshot.value?.instance_name
          if (!nameChanged && changedProperties.length === 0) {
            propertyDrafts.value = {}
            isEditing.value = false
            return
          }

          const data: Parameters<typeof updateInstance>[0] = { instance_id }
          if (nameChanged) data.instance_name = instance_name
          if (changedProperties.length) {
            // The update endpoint replaces the whole property map. Preserve the latest sibling values.
            const current = await getInstanceDetail(instance_id)
            if (!current.success) return
            data.properties = { ...current.data.instance.properties }
            for (const property of changedProperties) {
              if (propertyValue(property).trim() === '') {
                delete data.properties[property.name]
              } else {
                data.properties[property.name] = parsePropertyInput(property)
              }
            }
          }

          const res = await updateInstance(data)
          if (res.success) {
            ElMessage.success('Device instance updated successfully')
            isEditing.value = false
            didUpdate.value = true
            const updated = res.data?.instance ?? (await getInstanceDetail(instance_id)).data.instance
            applyDetail(updated)
          }
        }
      } finally {
        submitLoading.value = false
      }
    }
  })
}

// 关闭事件
const handleClose = () => {
  // 重置编辑状态
  if (isEditing.value) {
    isEditing.value = false
  }
  if (didUpdate.value) {
    emit('submit')
    didUpdate.value = false
  }
  close()
}

// 定义事件
const emit = defineEmits<{
  (e: 'submit'): void
  (e: 'created', payload: { instance_id?: number; instance_name: string; product_name: string }): void
}>()

// 暴露方法
defineExpose({ open, close })
</script>

<style scoped lang="scss">
@use '@/assets/styles/_variables.scss' as *;

.voltage-class.instance-detail-dialog {
  height: 100%;
  min-height: 0;

  .instance-detail__form {
    display: flex;
    flex-direction: column;
    gap: 20px;
    height: 100%;
    min-height: 0;
  }

  .instance-detail__section {
    display: flex;
    flex-wrap: wrap;
    column-gap: 12px;
    row-gap: 16px;
  }

  :deep(.el-form-item) {
    width: calc(50% - 6px);
    margin-right: 0;
    margin-bottom: 0;
  }

  :deep(.el-input),
  :deep(.el-input-number),
  :deep(.el-select) {
    width: 100% !important;
  }

  .instance-detail__readonly-text {
    color: var(--vt-text-primary);
    font-size: 14px;
  }

  :deep(.el-form-item__content) {
    align-items: flex-start !important;
  }

  .instance-detail__basic-card {
    flex-shrink: 0;
  }

  .instance-detail__properties-card {
    display: flex;
    flex: 1;
    flex-direction: column;
    min-height: 0;

    :deep(.light-collapse-card__header) {
      flex-shrink: 0;
    }

    :deep(.light-collapse-card__body),
    :deep(.light-collapse-card__body-inner) {
      display: flex;
      flex: 1;
      flex-direction: column;
      height: auto;
      min-height: 0;
    }
  }

  .instance-detail__properties {
    display: flex;
    flex: 1;
    flex-direction: column;
    gap: 18px;
    min-height: 0;
    padding-right: 6px;
    padding-bottom: 18px;
    overflow-y: auto;
    overscroll-behavior-y: contain;

    p {
      margin: 0;
      color: var(--vt-text-secondary);
    }
  }

  .instance-detail__property-error {
    display: flex;
    align-items: center;
    gap: 12px;
  }

  :deep(.instance-detail__property) {
    flex-shrink: 0;
    width: 100%;
  }

  .instance-detail__property-unit {
    color: var(--vt-text-secondary);
    white-space: nowrap;
  }
}
</style>