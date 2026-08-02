import { defineConfig } from 'wxt';

export default defineConfig({
  modules: ['@wxt-dev/module-react'],
  manifest: {
    name: 'Apply Autofill / 网申填表助手',
    description: '本地保存求职资料，经用户确认后安全填写当前网申页面。',
    permissions: ['storage', 'activeTab', 'scripting'],
    icons: {
      16: '/icon-16.png',
      32: '/icon-32.png',
      48: '/icon-48.png',
      128: '/icon-128.png',
    },
    action: {
      default_title: '网申填表助手',
      default_icon: {
        16: '/icon-16.png',
        32: '/icon-32.png',
        48: '/icon-48.png',
        128: '/icon-128.png',
      },
    },
  },
  hooks: {
    'build:manifestGenerated': (_wxt, manifest) => {
      // The runtime content entry is injected under activeTab; it must not create persistent hosts.
      delete manifest.host_permissions;
    },
  },
});
