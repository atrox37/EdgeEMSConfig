<script setup lang="ts">

import { computed } from 'vue'

import { POINT_TABLE_POPPER } from '@/constants/pointTable'

import type { PointEnumOption } from '@/types/deviceConfiguration'

import { isEnumOptionConfigured } from '@/utils/pointEnum'



export type PointTablePublishCellKind =

  | 'channel-binary'

  | 'channel-numeric'

  | 'device-action'

  | 'device-action-enum'

  | 'empty'



const props = defineProps<{

  kind: PointTablePublishCellKind

  modelValue?: number | string | null

  /** device-action-enum：选项值为枚举 key，未配置实际值的选项不可选。 */

  enumData?: PointEnumOption[] | null

}>()



const emit = defineEmits<{

  'update:modelValue': [value: number | string | null | undefined]

  change: []

}>()



const publishValue = computed({

  get: () => props.modelValue,

  set: (value: number | string | null | undefined) => {

    emit('update:modelValue', value)

    emit('change')

  },

})

</script>



<template>

  <el-select

    v-if="kind === 'channel-binary'"

    v-model="publishValue"

    filterable

    placeholder="Select"

    :fit-input-width="true"

    :popper-class="POINT_TABLE_POPPER.publish"

    clearable

  >

    <el-option label="1" :value="1" />

    <el-option label="0" :value="0" />

  </el-select>

  <el-select

    v-else-if="kind === 'device-action-enum'"

    v-model="publishValue"

    placeholder="Select"

    :popper-class="POINT_TABLE_POPPER.publish"

    clearable

  >

    <el-option

      v-for="option in enumData ?? []"

      :key="option.key"

      :label="isEnumOptionConfigured(option) ? `${option.label} (${option.value})` : `${option.label} (Not configured)`"

      :value="option.key"

      :disabled="!isEnumOptionConfigured(option)"

    />

  </el-select>

  <el-input-number

    v-else-if="kind === 'channel-numeric' || kind === 'device-action'"

    :model-value="typeof publishValue === 'number' ? publishValue : undefined"

    @update:model-value="(value: number | null | undefined) => (publishValue = value)"

    :controls="false"

    align="left"

  />

  <span v-else>-</span>

</template>

