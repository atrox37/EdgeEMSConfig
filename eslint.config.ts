import { globalIgnores } from 'eslint/config'
import { defineConfigWithVueTs, vueTsConfigs } from '@vue/eslint-config-typescript'
import pluginVue from 'eslint-plugin-vue'
import pluginVitest from '@vitest/eslint-plugin'
import skipFormatting from '@vue/eslint-config-prettier/skip-formatting'

export default defineConfigWithVueTs(
  {
    name: 'app/files-to-lint',
    files: ['**/*.{ts,mts,tsx,vue}'],
  },

  globalIgnores([
    '**/dist/**',
    '**/dist-ssr/**',
    '**/coverage/**',
    '**/target/**',
    '**/src-tauri/**',
    // 自动生成的类型声明
    'components.d.ts',
    'auto-imports.d.ts',
    // 脚本与构建产物报告
    'script/**',
    'stats.html',
  ]),

  pluginVue.configs['flat/essential'],
  vueTsConfigs.recommended,

  {
    rules: {
      // 项目内大量使用 any 处理后端异构响应，关闭该检查避免噪声
      '@typescript-eslint/no-explicit-any': 'off',
      '@typescript-eslint/no-unused-vars': [
        'error',
        {
          argsIgnorePattern: '^_',
          varsIgnorePattern: '^_',
          caughtErrors: 'none',
          ignoreRestSiblings: true,
        },
      ],
      // 路由页面与布局组件以目录名命名（index / Header / Sidebar）
      'vue/multi-word-component-names': [
        'error',
        {
          ignores:           [
            'index',
            'Header',
            'Sidebar',
            'MainLayout',
            'TitleBar',
            'AppIcon',
            'AppSkeleton',
            'Detail',
            'Overview',
            'Performance',
            'Analytics',
            'Maintenance',
            'Alarm',
            'Templates',
            'Security',
            'Notification',
            'CustomLine',
          ],
        },
      ],
      // 模板中允许 v-html 用于渲染后端下发的富文本提示
      'vue/no-v-html': 'off',
      // Vue 3 已移除过滤器语法；该规则会把模板里的 TS 联合类型（`a as X | Y`）
      // 误判为过滤器调用，属于误报
      'vue/no-deprecated-filter': 'off',
      // vue/block-lang 要求 <script> 显式声明 lang。项目仍有纯 JS 写的 Vue 组件
      // （如 customCard/CustomLine.vue 使用 Options API + 无 TS 语法），
      // 给它们补 lang="ts" 会引入新的类型错误，因此关闭该规则
      'vue/block-lang': 'off',
    },
  },

  {
    ...pluginVitest.configs.recommended,
    files: ['src/**/__tests__/**/*.{ts,tsx}'],
  },

  // 测试与脚本中允许更宽松的写法
  {
    files: ['src/**/__tests__/**/*.{ts,tsx}', 'script/**/*.{js,mjs,ts}'],
    rules: {
      '@typescript-eslint/no-non-null-assertion': 'off',
    },
  },

  skipFormatting,
)
