# Apply Autofill / 网申填表助手

一个本地优先的 Microsoft Edge / Chrome 网申填表扩展。用户主动点击扩展后，它扫描当前页面、给出可解释的匹配预览，并只填写用户确认的字段。

## 安全边界

- 资料只保存在 `chrome.storage.local`，运行时不请求外部服务器。
- 权限仅为 `storage`、`activeTab`、`scripting`，不申请持久化 host 权限。
- 不自动提交，不处理密码、验证码、支付、文件上传。
- 不自动勾选隐私协议、真实性声明、背景调查、岗位调剂或人才库授权。
- 敏感字段默认不允许填充，内容脚本不能直接读取档案存储。

## 本地开发

要求 Node.js 22+ 和 Corepack。

```powershell
corepack pnpm install
corepack pnpm dev:edge
```

质量检查：

```powershell
corepack pnpm lint
corepack pnpm typecheck
corepack pnpm test
corepack pnpm build
corepack pnpm build:edge
```

Chrome 产物位于 `.output/chrome-mv3`，Edge 产物位于 `.output/edge-mv3`。打开 `edge://extensions`，启用开发者模式后选择“加载解压缩的扩展”。

## 当前范围

Beta 核心链路已实现并经过打包扩展 E2E：版本化资料、月/日两种日期精度、工作与项目经历编辑、严格 JSON 导入、标准 Light DOM 扫描、确定性匹配、预览选择、原生文本输入、Select、Checkbox、Textarea、contenteditable 填充、高亮和单次撤销。

当前不支持 Radio Group、Shadow DOM、自定义组件、自动新增经历、跨源 iframe、资料加密和开放题答案库 UI。文件、密码、验证码、支付字段和协议复选框始终跳过。项目坚持“准确率优先于召回率”。

Ant Design Cascader、Ant 自定义 Combobox 与 Phoenix Select 可以被识别并在 Popup 中显示明确的不支持原因，但在获得打开状态和选项结构 Fixture 前不会尝试填写。

基于已脱敏采样并通过打包扩展 Chromium Harness E2E 的经历结构包括：Ant 日级 DatePicker 与工作履历、Phoenix 月级 DatePicker 与项目经历，以及 Phoenix “至今”联动。测试覆盖 pointerdown 激活、隐藏 Portal 复用、多个面板共存、记录 DOM 整体替换后的语义重定位和双组隔离。

这些自动化结果不等同于真实招聘站点的 Edge 人工验证。当前分支尚未在已登录的真实 Edge 网申页面确认日期面板打开和最终值变化，因此不把真实站点日期兼容性声明为完成。企业类型 1 的项目经历、企业类型 2 的工作经历和其他未采样日期组件也尚未确认。详见 [日期精度](docs/date-precision.md)、[经历分组](docs/experience-grouping.md)和[支持的表单 Profile](docs/supported-form-profiles.md)。

## 贡献

提交前请阅读 [CONTRIBUTING.md](CONTRIBUTING.md)。安全问题请按 [SECURITY.md](SECURITY.md) 私下报告。

MIT License
