<template>

  <div class="section basic-section">

    <div class="section__header">

      <span class="section__title">Basic Settings</span>

    </div>

    <div class="section__body section__body--basic">

      <el-form-item label="label:" prop="label" class="basic-item basic-item--label">

        <el-input

          v-model="label"

          placeholder="Enter label"

          :maxlength="RULE_CARD_LABEL_MAX_LENGTH"

        />

      </el-form-item>

      <el-form-item label="description:" prop="description" class="basic-item basic-item--description">

        <el-input

          v-model="description"

          placeholder="Enter description"

          :maxlength="RULE_CARD_DESCRIPTION_MAX_LENGTH"

        />

      </el-form-item>

    </div>

  </div>

</template>



<script setup lang="ts">

import {

  RULE_CARD_DESCRIPTION_MAX_LENGTH,

  RULE_CARD_LABEL_MAX_LENGTH,

} from '@/constants/ruleCardForm'

import { computed } from 'vue'

const props = defineProps<{

  cardData: {

    label?: string

    description?: string

  }

}>()

const emit = defineEmits<{

  'update:cardData': [cardData: { label?: string; description?: string }]

}>()

// v-model 不能直接绑定 props：用 get/set 转成 emit 上报，保持单向数据流
const label = computed({

  get: () => props.cardData.label ?? '',

  set: (value: string) => emit('update:cardData', { ...props.cardData, label: value }),

})

const description = computed({

  get: () => props.cardData.description ?? '',

  set: (value: string) => emit('update:cardData', { ...props.cardData, description: value }),

})

</script>


