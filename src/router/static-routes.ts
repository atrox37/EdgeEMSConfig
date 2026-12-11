import type { RouteRecordRaw } from 'vue-router'
import ModelingIcon from '@/assets/icons/sidebar-v13/device-setup.svg'
import RuleIcon from '@/assets/icons/sidebar-v13/business-setup.svg'
import SystemConfigIcon from '@/assets/icons/sidebar-v13/system-setup.svg'
import type { PermissionLevel } from '@/utils/rolePermission'

export const sidebarGroups = [
  { id: 'acquisition', title: 'Device Setup', icon: ModelingIcon },
  { id: 'application', title: 'Business Setup', icon: RuleIcon },
  { id: 'system', title: 'System Setup', icon: SystemConfigIcon },
] as const

declare module 'vue-router' {
  interface RouteMeta {
    activeNav?: string
    hidden?: boolean
    menuGroup?: (typeof sidebarGroups)[number]['id']
    permission?: PermissionLevel
    title?: string
  }
}

export const staticRoutes: RouteRecordRaw[] = [
  {
    path: '/setup',
    name: 'firstGatewaySetup',
    component: () => import('../views/SetupView/FirstGatewaySetupView.vue'),
    meta: {
      activeNav: '/setup',
    },
  },
  {
    path: '/login',
    name: 'login',
    component: () => import('../views/LoginView/index.vue'),
    meta: {
      activeNav: '/login',
    },
  },
  {
    path: '/preview/setup-cloud-binding',
    name: 'setupCloudBindingPreview',
    component: () => import('../views/SetupView/SetupCloudBindingPreviewView.vue'),
    meta: {
      activeNav: '/preview/setup-cloud-binding',
    },
  },
  {
    name: 'main',
    path: '/',
    component: () => import('../layout/MainLayout.vue'),
    redirect: '/channelConfiguration',
    meta: {
      activeNav: '/',
    },
    children: [
      {
        path: '/channelConfiguration',
        name: 'channelConfiguration',
        component: () =>
          import('@/views/Setting/Configuration/ChannelConfiguration/index.vue'),
        meta: {
          title: 'Channel Config',
          activeNav: '/channelConfiguration',
          menuGroup: 'acquisition',
        },
      },
      {
        path: '/channelConfiguration/pointsTables',
        name: 'channelPointsTables',
        component: () =>
          import('@/views/Setting/Configuration/ChannelConfiguration/PointsTables.vue'),
        meta: {
          title: 'Points Tables',
          activeNav: '/channelConfiguration',
          hidden: true, // 不在侧边栏显示
        },
      },
      {
        path: '/channelConfiguration/templates',
        name: 'channelTemplates',
        component: () =>
          import('@/views/Setting/Configuration/ChannelConfiguration/Templates/index.vue'),
        meta: {
          title: 'Template Config',
          activeNav: '/channelConfiguration',
          hidden: true,
        },
      },
      {
        path: '/channelConfiguration/templates/detail',
        name: 'channelTemplateDetail',
        component: () =>
          import('@/views/Setting/Configuration/ChannelConfiguration/Templates/Detail.vue'),
        meta: {
          title: 'Template Detail',
          activeNav: '/channelConfiguration',
          hidden: true,
        },
      },
      {
        path: '/modelConfiguration',
        name: 'modelConfiguration',
        component: () =>
          import('@/views/Setting/Configuration/DeviceConfiguration/index.vue'),
        meta: {
          title: 'Model Config',
          activeNav: '/modelConfiguration',
          menuGroup: 'acquisition',
        },
      },
      {
        path: '/modelConfiguration/pointsTables',
        name: 'devicePointsTables',
        component: () =>
          import('@/views/Setting/Configuration/DeviceConfiguration/PointsTables.vue'),
        meta: {
          title: 'Points Tables',
          activeNav: '/modelConfiguration',
          hidden: true,
        },
      },
      {
        path: '/topologyConfig',
        name: 'topologyConfig',
        component: () => import('@/views/VisualModeling/index.vue'),
        meta: {
          title: 'Topology Config',
          activeNav: '/topologyConfig',
          menuGroup: 'acquisition',
        },
      },
      {
        path: '/topologyConfig/editor/:id',
        redirect: '/topologyConfig',
        meta: { hidden: true },
      },
      {
        path: '/ruleConfiguration',
        name: 'ruleConfiguration',
        component: () =>
          import('@/views/Setting/Configuration/RuleConfiguration/index.vue'),
        meta: {
          title: 'Rule Chain Config',
          activeNav: '/ruleConfiguration',
          menuGroup: 'application',
        },
        children: [
          {
            path: 'ruleChainEditor/:id',
            name: 'ruleChainEditor',
            component: () =>
              import(
                '@/views/Setting/Configuration/RuleConfiguration/RuleChainEditorView.vue'
              ),
            meta: {
              title: 'Rule Chain',
              hidden: true,
              activeNav: '/ruleConfiguration',
            },
          },
        ],
      },
      {
        path: '/alarmManagement',
        name: 'alarmManagement',
        component: () => import('@/views/Setting/Configuration/AlarmManagement/index.vue'),
        meta: {
          title: 'Alarm Config',
          activeNav: '/alarmManagement',
          menuGroup: 'application',
        },
      },
      {
        path: '/homeConfiguration',
        name: 'homeConfiguration',
        component: () => import('@/views/Setting/HomeConfiguration/index.vue'),
        meta: {
          title: 'Home Config',
          activeNav: '/homeConfiguration',
          menuGroup: 'application',
        },
      },
      {
        path: '/systemConfig',
        name: 'systemConfig',
        component: () =>
          import('@/views/Setting/SystemConfig/index.vue'),
        redirect: '/systemConfig/network',
        meta: {
          title: 'System Config',
          activeNav: '/systemConfig',
          menuGroup: 'system',
        },
        children: [
          {
            path: 'network',
            name: 'systemConfigNetwork',
            component: () => import('@/views/Setting/SystemConfig/NetworkPanelView.vue'),
            meta: {
              title: 'Network & LAN',
              activeNav: '/systemConfig',
            },
          },
          {
            path: 'tools',
            name: 'systemConfigTools',
            component: () => import('@/views/Setting/SystemConfig/SystemToolsView.vue'),
            meta: {
              title: 'Files & Upgrade',
              activeNav: '/systemConfig',
            },
          },
          {
            path: 'storage',
            name: 'systemConfigStorage',
            component: () => import('@/views/Setting/SystemConfig/StorageView.vue'),
            meta: {
              title: 'Storage',
              activeNav: '/systemConfig',
            },
          },
          {
            path: 'mqtt',
            name: 'systemConfigMqtt',
            component: () => import('@/views/Setting/SystemConfig/MqttView.vue'),
            meta: {
              title: 'Cloud Link',
              activeNav: '/systemConfig',
            },
          },
        ],
      },
      {
        path: '/userManagement',
        name: 'userManagement',
        component: () => import('@/views/Setting/UserManagement/index.vue'),
        meta: {
          title: 'User Config',
          activeNav: '/userManagement',
          menuGroup: 'system',
          permission: 'admin',
        },
      },
      {
        path: '/auditLog',
        name: 'auditLog',
        component: () => import('@/views/AuditLog/index.vue'),
        meta: {
          title: 'Audit Logs',
          activeNav: '/auditLog',
          menuGroup: 'system',
        },
      },
    ],
  },
]
