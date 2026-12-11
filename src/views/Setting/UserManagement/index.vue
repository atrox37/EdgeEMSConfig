<template>
  <ManagementListLayout
    title="User Config"
    :page="page"
    :page-size="pageSize"
    :total="filteredUsers.length"
    :loading="loading"
    @refresh="refreshList"
    @page-change="page = $event"
    @size-change="changePageSize"
  >
    <template #filters>
      <el-form :model="filters" inline @submit.prevent>
        <el-form-item label="Username:">
          <el-input v-model="filters.username" placeholder="Search usernames" clearable />
        </el-form-item>
        <el-form-item label="Role:">
          <el-select v-model="filters.role" placeholder="Select role" clearable fit-input-width>
            <el-option v-for="role in VALID_ROLES" :key="role" :label="role" :value="role" />
          </el-select>
        </el-form-item>
        <el-form-item label="Enabled:">
          <el-select
            v-model="filters.enabled"
            placeholder="Select enabled status"
            clearable
            fit-input-width
          >
            <el-option label="Enabled" :value="true" />
            <el-option label="Disabled" :value="false" />
          </el-select>
        </el-form-item>
      </el-form>
    </template>
    <template #actions>
      <IconButton
        v-if="canManageUsersRole"
        icon="i-tabler-plus"
        text="New"
        :disabled="loading"
        @click="editor?.open()"
      />
    </template>

    <el-table v-loading="loading" :data="visibleUsers" row-key="id" height="100%">
      <el-table-column prop="id" label="ID" width="72" />
      <el-table-column prop="username" label="Username" min-width="150" show-overflow-tooltip />
      <el-table-column prop="role.name_en" label="Role" min-width="110" />
      <el-table-column label="Status" class-name="management-list__control-cell" min-width="110">
        <template #default="{ row }">
          <el-tag :type="row.is_active ? 'success' : 'danger'" effect="light">
            {{ row.is_active ? 'Enabled' : 'Disabled' }}
          </el-tag>
        </template>
      </el-table-column>
      <el-table-column label="Last Login" min-width="170">
        <template #default="{ row }">{{ formatDateTime(row.last_login) }}</template>
      </el-table-column>
      <el-table-column label="Created At" min-width="170">
        <template #default="{ row }">{{ formatDateTime(row.created_at) }}</template>
      </el-table-column>
      <el-table-column
        v-if="canManageUsersRole"
        label="Operation"
        class-name="management-list__control-cell"
        fixed="right"
        width="155"
      >
        <template #default="{ row }">
          <el-button
            class="management-list__row-action"
            link
            type="primary"
            :disabled="loading"
            @click="editor?.open(row.id)"
          >
            <AppIcon name="i-tabler-edit" className="management-list__row-action-icon" />
            Edit
          </el-button>
          <el-button
            class="management-list__row-action"
            link
            type="danger"
            :disabled="loading || row.username === 'admin'"
            @click="removeUser(userRow(row))"
          >
            <AppIcon name="i-tabler-trash" className="management-list__row-action-icon" />
            Delete
          </el-button>
        </template>
      </el-table-column>
    </el-table>

    <template #dialog>
      <UserOperationForm ref="editor" @saved="loadUsers" />
    </template>
  </ManagementListLayout>
</template>

<script setup lang="ts">
import { ElMessage, ElMessageBox } from 'element-plus'
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { userApi } from '@/api/user'
import AppIcon from '@/components/AppIcon.vue'
import IconButton from '@/components/common/IconButton.vue'
import ManagementListLayout from '@/components/common/ManagementListLayout.vue'
import { usePermission } from '@/composables/usePermission'
import type { UserInfo } from '@/types/user'
import { formatDateTime } from '@/utils/date'
import { VALID_ROLES, type ValidRole } from '@/utils/rolePermission'
import { asTableRow } from '@/utils/tableRow'
import UserOperationForm from './UserOperationForm.vue'

const { canManageUsersRole } = usePermission()
const editor = ref<InstanceType<typeof UserOperationForm>>()
const users = ref<UserInfo[]>([])
const page = ref(1)
const pageSize = ref(20)
const loading = ref(false)

const filters = reactive<{
  username: string
  role?: ValidRole
  enabled?: boolean
}>({ username: '' })

const filteredUsers = computed(() => {
  const username = filters.username.trim().toLowerCase()
  return users.value.filter(
    (user) =>
      (!username || user.username.toLowerCase().includes(username)) &&
      (filters.role == null || user.role.name_en === filters.role) &&
      (filters.enabled == null || user.is_active === filters.enabled),
  )
})

watch(filters, () => {
  page.value = 1
})

const userRow = (row: unknown) => asTableRow<UserInfo>(row)
const visibleUsers = computed(() => {
  const offset = (page.value - 1) * pageSize.value
  return filteredUsers.value.slice(offset, offset + pageSize.value)
})

async function loadUsers() {
  if (loading.value) return
  loading.value = true
  try {
    const res = await userApi.listUsers()
    if (!res.success) {
      ElMessage.error(res.message || 'Failed to load users.')
      return
    }
    users.value = res.data.list
    page.value = Math.min(
      page.value,
      Math.max(1, Math.ceil(filteredUsers.value.length / pageSize.value)),
    )
  } catch {
    // Request reports API errors.
  } finally {
    loading.value = false
  }
}

function refreshList() {
  Object.assign(filters, { username: '', role: undefined, enabled: undefined })
  page.value = 1
  void loadUsers()
}

function changePageSize(size: number) {
  pageSize.value = size
  page.value = 1
}

async function removeUser(user: UserInfo) {
  if (loading.value || !canManageUsersRole.value || user.username === 'admin') return
  loading.value = true
  let deleted = false
  try {
    await ElMessageBox.confirm(`Delete user "${user.username}"?`, 'Delete Confirmation', {
      confirmButtonText: 'Delete',
      cancelButtonText: 'Cancel',
      confirmButtonType: 'danger',
      customClass: 'delete-confirm-box',
      type: 'warning',
      center: true,
    })
    const res = await userApi.deleteUser(user.id)
    deleted = res.success
    if (deleted) ElMessage.success('User deleted successfully.')
    else ElMessage.error(res.message || 'Failed to delete user.')
  } catch {
    // Cancellation and request errors require no additional notification.
  } finally {
    loading.value = false
  }
  if (deleted) await loadUsers()
}

onMounted(loadUsers)
</script>
