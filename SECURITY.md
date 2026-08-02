# Security Policy

## Reporting

请勿通过公开 Issue 报告可能暴露求职者资料的漏洞。请使用 GitHub Security Advisory 的私密报告功能，并提供受影响版本、复现步骤及影响说明。

## Design guarantees

- 最小权限：`storage`、`activeTab`、`scripting`
- 无持久化 host 权限
- 消息经过 Zod 校验并限制字段数量和文本长度
- 档案存储仅允许可信扩展上下文访问
- 不执行导入内容或远程代码
- 不自动提交、勾选协议或填写被拦截字段
