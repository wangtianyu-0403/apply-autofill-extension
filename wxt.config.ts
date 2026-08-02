import { defineConfig } from 'wxt';

export default defineConfig({
  modules: ['@wxt-dev/module-react'],
  manifest: {
    name: 'Apply Autofill / 网申填表助手',
    description: '本地保存求职资料，经用户确认后安全填写当前网申页面。',
    permissions: ['storage', 'activeTab', 'scripting'],
    action: { default_title: '网申填表助手' },
  },
  hooks: {
    'build:manifestGenerated': (_wxt, manifest) => {
      // The runtime content entry is injected under activeTab; it must not create persistent hosts.
      delete manifest.host_permissions;
    },
  },
});
