<template>
  <div class="voltage-class sidebar" :class="{ collapse: globalStore.isCollapse }">
    <div class="sidebar__header">
      <img
        :src="sidebarLogo"
        alt="Voltage MGS"
        class="sidebar__header-img"
      />
    </div>

    <nav class="sidebar__nav" aria-label="Configuration">
      <el-menu
        :key="globalStore.isCollapse ? 'collapsed' : 'expanded'"
        ref="menu"
        class="sidebar__menu"
        :collapse="globalStore.isCollapse"
        :default-active="activeMenuPath"
        unique-opened
        router
        @open="rememberOpenGroup"
        @close="rememberClosedGroup"
      >
        <el-sub-menu
          v-for="group in visibleGroups"
          :key="group.id"
          :index="group.id"
          popper-class="pc-sidebar-popper"
          :class="{ 'sidebar__group--active': group.id === activeGroup?.id }"
          :aria-label="group.title"
        >
          <template #title>
            <button
              v-if="globalStore.isCollapse"
              type="button"
              class="sidebar__group-button"
              :aria-label="group.title"
              @click="menu?.open(group.id)"
              @keydown.esc.stop="menu?.close(group.id)"
            >
              <img :src="group.icon" alt="" class="sidebar__group-icon" />
            </button>
            <button
              v-else
              type="button"
              class="sidebar__group-heading"
              :aria-expanded="desktopOpenGroup === group.id"
            >
              <span class="sidebar__icon-slot">
                <img :src="group.icon" alt="" class="sidebar__group-icon" />
              </span>
              <span class="sidebar__group-title">{{ group.title }}</span>
            </button>
          </template>
          <el-menu-item
            v-for="item in group.items"
            :key="item.path"
            :index="item.path"
            :aria-current="item.path === activeMenuPath ? 'page' : undefined"
          >
            {{ item.meta?.title }}
          </el-menu-item>
        </el-sub-menu>
      </el-menu>
    </nav>

    <div class="sidebar__footer">
      <button
        type="button"
        class="sidebar__toggle"
        :aria-label="globalStore.isCollapse ? 'Expand sidebar' : 'Collapse sidebar'"
        @click="globalStore.isCollapse = !globalStore.isCollapse"
      >
        <img :src="globalStore.isCollapse ? sidebarGrow : sidebarShrink" alt="" />
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import type { MenuInstance } from 'element-plus'
import sidebarGrow from '@/assets/icons/sidebar-grow.svg'
import sidebarShrink from '@/assets/icons/sidebar-shrink.svg'
import sidebarLogo from '@/assets/icons/sidebar-v13/voltage-mgs.svg'
import { sidebarGroups } from '@/router/static-routes'
import { useGlobalStore } from '@/stores/global'
import { useUserStore } from '@/stores/user'
import { normalizeRoleName, resolvePermissionAllowed } from '@/utils/rolePermission'

const globalStore = useGlobalStore()
const userStore = useUserStore()
const route = useRoute()
const router = useRouter()
const menu = ref<MenuInstance>()
const desktopOpenGroup = ref<string>()

const mainRoutes = router.getRoutes().find((record) => record.name === 'main')?.children ?? []

const visibleGroups = computed(() => {
  const roleName = normalizeRoleName(userStore.userInfo?.role?.name_en)
  const visibleRoutes = mainRoutes.filter(
    ({ meta }) => !meta?.hidden && resolvePermissionAllowed(meta?.permission, roleName),
  )
  return sidebarGroups
    .map((group) => ({
      ...group,
      items: visibleRoutes.filter(({ meta }) => meta?.menuGroup === group.id),
    }))
    .filter(({ items }) => items.length > 0)
})

const activeMenuPath = computed(() => route.meta.activeNav ?? route.path)
const activeGroup = computed(() =>
  visibleGroups.value.find(({ items }) => items.some(({ path }) => path === activeMenuPath.value)),
)

watch(
  () => activeGroup.value?.id,
  (id) => {
    if (!globalStore.isCollapse && id) menu.value?.open(id)
  },
  { flush: 'post' },
)

function rememberOpenGroup(id: string) {
  if (!globalStore.isCollapse) desktopOpenGroup.value = id
}

function rememberClosedGroup(id: string) {
  if (!globalStore.isCollapse && desktopOpenGroup.value === id) desktopOpenGroup.value = undefined
}
</script>

<style lang="scss" scoped>
.voltage-class.sidebar {

  display: flex;
  flex-direction: column;
  flex-shrink: 0;
  width: var(--vt-nav-width);
  height: 100%;
  padding: 20px 0;
  border-right: 1px solid var(--vt-chrome-border);
  background: var(--vt-chrome-bg);
  box-shadow: var(--vt-chrome-sidebar-shadow);
  transition: width 0.3s ease-in-out;
}

.sidebar__header {
  display: flex;
  flex: none;
  justify-content: center;
  margin-block: 20px 33px;
}

.sidebar__header-img {
  display: block;
  max-width: none;
}

.sidebar__nav {
  flex: 1;
  min-height: 0;
  padding: 29px 20px 20px;
  overflow-y: auto;
  overscroll-behavior-y: contain;
}

.sidebar__group-heading,
.sidebar__group-button,
.sidebar__toggle {
  display: flex;
  align-items: center;
  padding: 0;
  border: 0;
  color: inherit;
  font: inherit;
  background: transparent;
  cursor: pointer;
}

.sidebar__group-heading {
  gap: 10px;
  width: 100%;
  height: 100%;
  padding-inline: 20px 0;
}

.sidebar__icon-slot {
  display: grid;
  flex: 0 0 24px;
  height: 24px;
  place-items: center;
}

.sidebar__group-icon {
  display: block;
}

.sidebar__group-title {
  font-size: var(--vt-font-size-base);
  font-weight: var(--vt-font-weight-bold);
  white-space: nowrap;
}

.sidebar__nav :deep(.sidebar__menu.el-menu) {
  --el-menu-item-height: var(--vt-nav-item-height);

  > .el-sub-menu > .el-sub-menu__title {
    height: var(--vt-nav-item-height);
    margin-bottom: var(--vt-nav-item-gap);
    padding: 0;
    color: var(--vt-text-primary);

    &:hover {
      background: var(--vt-bg-hover);
    }
  }

  > .sidebar__group--active > .el-sub-menu__title {
    background: var(--vt-nav-active-bg);
    box-shadow: var(--vt-nav-active-border);
    clip-path: var(--vt-nav-active-shape);
  }

  .el-menu--inline .el-menu-item {
    height: var(--vt-nav-child-height);
    margin-bottom: 10px;
    padding-inline: 55px 0 !important;
    color: var(--vt-text-primary);
    font-size: var(--vt-font-size-xs);
    font-weight: var(--vt-font-weight-bold);
    line-height: var(--vt-nav-child-height);

    &.is-active {
      color: var(--vt-accent-text);
      background: var(--vt-nav-child-active-bg);
    }
  }
}

.sidebar__nav :deep(.el-menu-item:focus-visible),
.sidebar__group-heading:focus-visible,
.sidebar__group-button:focus-visible,
.sidebar__toggle:focus-visible {
  outline: 2px solid var(--vt-color-accent);
  outline-offset: -2px;
}

.sidebar__footer {
  display: flex;
  flex: none;
  justify-content: flex-end;
  padding-inline: 20px;
}

.voltage-class.sidebar.collapse {
  width: var(--vt-nav-collapsed-width);

  .sidebar__header {
    align-items: center;
    height: 68.6px;
    margin-bottom: 20px;
  }

  .sidebar__header-img {
    transform: scale(calc(50 / 123));
  }

  .sidebar__nav {
    display: flex;
    justify-content: center;
  }

  .sidebar__footer {
    justify-content: center;
  }
}

.sidebar__group-button {
  justify-content: center;
  width: 100%;
  height: 100%;
}
</style>

<style lang="scss">
html[data-ems-theme] .pc-sidebar-popper.el-popper.is-pure {
  margin-left: 22px;
  border: 1px solid;
  border-image: var(--vt-border-gradient-popper);
  background: var(--vt-nav-popup-bg);
  backdrop-filter: blur(100px);

  .el-menu--popup {
    min-width: 200px;
    padding: 10px 20px;

    .el-menu-item {
      height: var(--vt-nav-child-height);
      margin-bottom: 10px;
      padding-left: 30px;
      font-size: var(--vt-font-size-xs);
      line-height: var(--vt-nav-child-height);

      &:hover {
        color: var(--vt-text-primary);
        background: var(--vt-bg-hover);
      }

      &.is-active {
        color: var(--vt-text-primary);
        background: var(--vt-nav-child-active-bg);
      }
    }
  }

  &::after {
    background: linear-gradient(45deg, #374b73 50%, transparent 50%);
    border-color: #415479;
  }
}
</style>
