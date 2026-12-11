<template>
  <FormDialog
    ref="dialog"
    :title="editingId === undefined ? 'New User' : 'Edit User'"
    width="min(560px, calc(100vw - 32px))"
    dialog-class="management-editor"
    :close-on-press-escape="!submitting"
    :before-close="beforeClose"
    @close="clearPasswords"
  >
    <template #dialog-body>
      <el-form
        ref="formRef"
        :model="form"
        :rules="rules"
        label-width="145px"
        :disabled="submitting"
      >
        <el-form-item label="Username:" :prop="editingId === undefined ? 'username' : undefined">
          <el-input v-model="form.username" :disabled="editingId !== undefined" />
        </el-form-item>
        <el-form-item label="Role:" prop="role_id">
          <el-select v-model="form.role_id" placeholder="Select role">
            <el-option label="Admin" :value="1" />
            <el-option label="Engineer" :value="2" />
            <el-option label="Viewer" :value="3" />
          </el-select>
        </el-form-item>
        <el-form-item v-if="editingId !== undefined" label="Enabled:" prop="is_active">
          <el-switch v-model="form.is_active" />
        </el-form-item>
        <el-form-item
          label="Password:"
          prop="password"
          :required="editingId === undefined"
        >
          <el-input
            v-model="form.password"
            type="password"
            autocomplete="new-password"
            :placeholder="
              editingId === undefined ? 'Enter password' : 'Enter new password (optional)'
            "
            show-password
            @blur="validateConfirmIfEntered"
          />
        </el-form-item>
        <el-form-item
          label="Confirm Password:"
          prop="confirmPassword"
          :required="editingId === undefined || Boolean(form.password)"
        >
          <el-input
            v-model="form.confirmPassword"
            type="password"
            autocomplete="new-password"
            show-password
          />
        </el-form-item>
      </el-form>
    </template>
    <template #dialog-footer>
      <el-button :disabled="submitting" @click="close">Cancel</el-button>
      <el-button type="primary" :loading="submitting" @click="save">Save</el-button>
    </template>
  </FormDialog>
</template>

<script setup lang="ts">
import { ElMessage, type FormInstance, type FormRules } from 'element-plus'
import { nextTick, reactive, ref } from 'vue'
import { userApi } from '@/api/user'
import FormDialog from '@/components/dialog/FormDialog.vue'
import { usePermission } from '@/composables/usePermission'
import type { UpdateUserParams } from '@/types/user'

interface UserForm {
  username: string
  role_id: number
  is_active: boolean
  password: string
  confirmPassword: string
}

const emit = defineEmits<{ saved: [] }>()
const { canManageUsersRole } = usePermission()
const dialog = ref<InstanceType<typeof FormDialog>>()
const formRef = ref<FormInstance>()
const editingId = ref<number>()
const opening = ref(false)
const submitting = ref(false)

const defaultForm = (): UserForm => ({
  username: '',
  role_id: 1,
  is_active: true,
  password: '',
  confirmPassword: '',
})
const form = reactive(defaultForm())
let initialProfile = defaultForm()

const rules: FormRules<UserForm> = {
  username: [
    {
      required: true,
      whitespace: true,
      message: 'Enter a username.',
      trigger: 'blur',
    },
    {
      min: 3,
      max: 20,
      message: 'Username must be 3 to 20 characters.',
      trigger: 'blur',
    },
  ],
  role_id: [{ required: true, message: 'Select a role.', trigger: 'change' }],
  password: [
    {
      trigger: 'blur',
      validator: (_rule, value: string, done) => {
        if (!value && editingId.value !== undefined) return done()
        if (!value) return done(new Error('Enter a password.'))
        if (value.length < 6 || value.length > 12) return done(new Error('Use 6 to 12 characters.'))
        if (!/[a-z]/i.test(value) || !/\d/.test(value))
          return done(new Error('Include letters and numbers.'))
        done()
      },
    },
  ],
  confirmPassword: [
    {
      trigger: 'blur',
      validator: (_rule, value: string, done) => {
        if (!value) {
          if (editingId.value === undefined) return done(new Error('Confirm your password.'))
          if (form.password) return done(new Error('Confirm your new password.'))
          return done()
        }
        if (value !== form.password) return done(new Error('Passwords do not match.'))
        done()
      },
    },
  ],
}

function validateConfirmIfEntered() {
  if (form.confirmPassword) {
    void nextTick(() => formRef.value?.validateField('confirmPassword').catch(() => {}))
  }
}

async function open(id?: number) {
  if (!canManageUsersRole.value || opening.value || dialog.value?.dialogVisible) return
  opening.value = true
  try {
    const initial = defaultForm()
    if (id !== undefined) {
      const res = await userApi.getUserDetail(id)
      if (!res.success || !res.data) {
        ElMessage.error(res.message || 'Failed to load user details.')
        return
      }
      initial.username = res.data.username
      initial.role_id = res.data.role.id
      initial.is_active = res.data.is_active
    }
    initialProfile = initial
    Object.assign(form, initial)
    editingId.value = id
    if (dialog.value) dialog.value.dialogVisible = true
    await nextTick()
    formRef.value?.clearValidate()
  } catch {
    // Request reports API errors.
  } finally {
    opening.value = false
  }
}

function clearPasswords() {
  form.password = ''
  form.confirmPassword = ''
}

function close() {
  if (dialog.value) dialog.value.dialogVisible = false
}

function beforeClose(done: () => void) {
  if (!submitting.value) done()
}

async function save() {
  if (submitting.value || !canManageUsersRole.value || !formRef.value) return
  submitting.value = true
  try {
    if (!(await formRef.value.validate().catch(() => false))) return
    const id = editingId.value
    const changes: UpdateUserParams = {}
    if (id !== undefined) {
      if (form.role_id !== initialProfile.role_id) changes.role_id = form.role_id
      if (form.is_active !== initialProfile.is_active) changes.is_active = form.is_active
      if (form.password) changes.password = form.password
      if (!Object.keys(changes).length) {
        close()
        return
      }
    }
    const res =
      id === undefined
        ? await userApi.addUser({
            username: form.username,
            role_id: form.role_id,
            password: form.password,
          })
        : await userApi.updateUser(id, changes)
    if (!res.success) {
      ElMessage.error(res.message || 'Failed to save user.')
      return
    }
    ElMessage.success(
      id === undefined ? 'User created successfully.' : 'User updated successfully.',
    )
    close()
    emit('saved')
  } catch {
    // Request reports API errors and the form stays open for retry.
  } finally {
    submitting.value = false
  }
}

defineExpose({ open })
</script>
