# LifeHub Phase 2 — 数据库与安全验收

## 交付范围

- Supabase PostgreSQL：profiles、daily_records、resource_categories、resources、accounts、finance_categories、transactions、knowledge_notes、attachments。
- 每张 public 业务表启用 RLS；访问策略基于 `auth.uid()`，不是前端传来的用户名或 `user_metadata`。
- `resources`、`transactions` 使用复合外键校验 category/account 与 user_id 的归属，避免跨用户引用。
- 财务金额保存为整数最小货币单位（CNY 使用分），不使用浮点金额。
- 附件 bucket `lifehub-private` 为私有，最大单文件 10 MiB，Storage 对象策略独立按首层 UUID 目录进行授权。
- 知识笔记保存 Tiptap JSON（JSONB）和纯文本检索字段；前端不使用 `v-html` 渲染用户笔记。
- 富文本编辑器采用 Tiptap 3 + StarterKit（MIT 开源组件），依赖固定为 3.35.1；不使用付费 Cloud/Collaboration 服务。
- 数据表权限和 RLS 分层控制：迁移显式撤销 `anon` / `PUBLIC` 的表权限，再仅授予 `authenticated` 需要的权限。

## 执行前检查

1. 确认 Supabase 项目处于可用状态，且使用的是 LifeHub 目标项目。
2. 在 SQL Editor 查看是否已存在同名业务表；此迁移是非破坏性增量迁移，不会删除已有表或记录，但不会自动修复与本 schema 不一致的同名表。
3. 检查 SQL 内容并确认目标 bucket `lifehub-private` 尚未存放其他用途的文件。迁移会把这个 bucket 设为私有，并将文件限制设为 10 MiB。
4. 确认 `auth` 与 `storage` 是 Supabase 项目的标准 schema。

## 应用迁移

当前代码执行环境没有获得你现有 Supabase 项目的项目权限，因此没有远程执行此迁移。请由项目所有者在 Dashboard 手动执行，并以本文件中的验证结果为准；不要把“SQL 文件已生成”误认为“远程数据库已修改”。


将 `supabase/migrations/20261209170000_lifehub_core_schema.sql` 全文复制到 Supabase Dashboard → SQL Editor → New query，先在正确项目里运行。

如在团队环境中采用 Supabase CLI，应先把本 migration 纳入 CLI migration 历史后再使用 `supabase db push`，避免 SQL Editor 手工应用与 CLI migration history 不一致。不要同时对同一项目执行两种未协调的迁移流程。

## 迁移后验证

在 SQL Editor 执行 `supabase/verification/phase2_post_migration_checks.sql`：

- 第 1 个结果集：9 张业务表全部 `rls_enabled = true`。
- 第 2 个结果集：每张用户表有正确的 owner policy；profiles 不开放 DELETE。
- 第 3 个结果集：bucket 存在且 `public = false`、`file_size_limit = 10485760`。
- 第 4 个结果集：private bucket 有 SELECT、INSERT、UPDATE、DELETE 四类策略。
- 第 5 个结果集：所有业务表的 `anon_*` 权限均为 `false`；authenticated 权限符合设计（profiles 不开放 DELETE）。
- 第 6 个结果集：审查 `storage.objects` 全部既有策略，确认没有宽泛策略意外开放 `lifehub-private`。

随后在 Dashboard 的 Advisors / Security 检查中确认没有新增 critical finding。

## 双账号隔离测试（强烈建议）

1. 用账号 A 登录 LifeHub，创建一条知识笔记。
2. 在另一浏览器配置文件或无痕窗口使用账号 B 登录。
3. 确认 B 看不到 A 的笔记，且不能通过 REST API 读取 A 的 row id。
4. 用 A 登录后确认可以读取、更新和软删除自己的笔记。
5. 用 B 尝试使用 A 的 UUID 做 upsert；应收到 RLS/权限错误或返回 0 行，不能覆盖 A 的记录。
6. 对 Storage，使用 A 上传到 `<A-UUID>/knowledge/<NOTE-UUID>/<FILE-UUID>.pdf`；B 不得读取、替换或删除该对象。

注意：SQL Editor 通常以数据库管理角色执行，不能用管理角色执行结果来证明客户端 RLS 有效。必须通过真实 authenticated 会话测试。

## 编辑器与开源许可

知识库使用 Tiptap 3 的 `@tiptap/vue-3`、`@tiptap/starter-kit` 和 `@tiptap/pm`，固定为 3.35.1。只使用 StarterKit 的开源编辑器能力，不接入云协作、AI Toolkit、托管编辑服务等付费产品。内容保存为 Tiptap JSONB；摘要和关键词搜索使用纯文本字段，前端不以 `v-html` 注入用户内容。

## 当前已知边界

- 知识库已接入 Tiptap 编辑器与在线 CRUD；本地 Dexie 做保存前缓存。
- 断网时写入本地后会标记为未同步；自动补传、跨设备冲突处理属于后续同步阶段，不能把本地暂存误认为已上传。
- Storage bucket 和 metadata 表已准备好；附件选择、上传、签名 URL 与断点续传仍需后续阶段开发。
- 当前 schema 是个人平台初始数据模型，不包含团队共享、角色权限或多租户组织管理。
