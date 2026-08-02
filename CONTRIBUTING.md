# Contributing

1. 从 `main` 创建短生命周期分支。
2. 对行为变更先增加测试，再实现代码。
3. 保持 domain 层不依赖 DOM、React、WXT 或浏览器 API。
4. 提交前运行 `pnpm lint && pnpm typecheck && pnpm test && pnpm build`。
5. PR 需说明安全边界是否变化；新增权限必须单独解释。

请勿在 fixture、Issue 或日志中提交真实求职者资料。
