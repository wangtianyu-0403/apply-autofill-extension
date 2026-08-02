# Beta 支持范围

## 已测试支持

- `input[type=text|email|tel|number|date|month|url]`
- 原生 `select`
- 普通业务 `checkbox`，且只能在预览确认后填写
- `textarea`
- `contenteditable` 纯文本
- 标准 Light DOM 标签、ARIA、name/id、placeholder 和 section 上下文

## 明确不支持

- Radio Group
- Open 或 Closed Shadow DOM
- 跨源 iframe
- Ant Design、Element Plus、MUI、Select2 等自定义选择器
- 文件上传、密码、验证码、支付及银行卡字段
- 自动新增经历、下一步和提交

## 可识别但暂不填写

- Ant Design Cascader 和自定义 Combobox
- Phoenix Select

这些控件会出现在 Popup 的“不支持”列表中，不会修改显示文本或内部搜索 input。安全选择适配需要打开菜单后的选项 DOM Fixture。

协议、真实性声明、背景调查、岗位调剂及人才库授权不会成为填充候选。
