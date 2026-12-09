# LifeHub · 个人数字管理中心

LifeHub 是一个以免费工具为优先的个人管理平台。当前项目为增量交付的**第三阶段版本（0.3.0）**：在 Vue 3 + TypeScript + Vite、GitHub OAuth、Supabase、Dexie / IndexedDB、PWA 与 GitHub Pages 基础上，已提供每日记录、数字资源管理、基础记账的页面 CRUD，以及 Tiptap 知识库在线 CRUD。

> 每日记录、资源管理和基础记账支持云端 CRUD；未登录的界面预览模式会将数据持久化到当前浏览器 IndexedDB。登录后的业务写入当前要求在线，离线 Outbox 自动补传、多设备冲突处理、附件上传 UI、备份恢复仍属于后续阶段，不会把“本机暂存”误报为“云端已同步”。

## 1. 项目地址

- GitHub 仓库：`https://github.com/ljw-1997/lifehub`
- GitHub Pages：`https://ljw-1997.github.io/lifehub/`
- 默认分支：`main`

如果仓库还没有创建，请在 GitHub 新建一个名为 `lifehub` 的 **Public** 仓库，不要勾选自动生成 README / .gitignore / License（避免与本项目文件冲突）。GitHub Free 的 Pages 对公开仓库可免费使用。

## 2. 本地开发环境

建议 Node.js 22 LTS（或满足 `package.json` 中 engines 要求的版本）和 Git。

```bash
# 解压后进入项目目录
cd lifehub

# 安装依赖（首次会生成 package-lock.json）
npm install

# 复制环境变量模板
cp .env.example .env.local

# 编辑 .env.local，填入 Supabase 项目 URL 和 Publishable Key

# 启动本地开发服务器
npm run dev
```

浏览器打开 Vite 输出的地址，通常是 `http://localhost:5173/`。

其他命令：

```bash
npm run type-check
npm run build
npm run preview
```

## 3. 配置 Supabase 项目

### 3.1 取得项目 URL 和 Publishable Key

在 Supabase Dashboard 中打开现有项目：

- Project Settings → API（或 API Keys）
- 复制 Project URL
- 复制新的 `Publishable key`（必须以 `sb_publishable_` 开头；本项目会拒绝将 Secret / service_role 或旧版 anon 格式误当作 Publishable Key）

在项目根目录 `.env.local` 填写：

```dotenv
VITE_SUPABASE_URL=https://你的项目引用.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_你的公开客户端密钥
```

`VITE_` 环境变量会被编译进浏览器资源，因此这里只允许放 Project URL 和 Publishable Key。**绝不能放 Supabase Secret Key 或旧版 `service_role` Key。** Publishable Key 本身不是数据权限边界；后续每张业务表必须启用 RLS，并按 `auth.uid() = user_id` 隔离用户数据。

修改 `.env.local` 后需要重启 `npm run dev`。

### 3.2 创建 GitHub OAuth App

1. 打开 GitHub → Settings → Developer settings → OAuth Apps。
2. 选择 New OAuth App。
3. Application name：`LifeHub`。
4. Homepage URL：

   `https://ljw-1997.github.io/lifehub/`

5. Authorization callback URL：从 Supabase Dashboard → Authentication → Sign In / Providers → GitHub 复制 Callback URL，通常形如：

   `https://你的项目引用.supabase.co/auth/v1/callback`

6. 注册后复制 Client ID，并生成 Client Secret。

### 3.3 在 Supabase 启用 GitHub Provider

1. Supabase Dashboard → Authentication → Sign In / Providers → GitHub。
2. 开启 GitHub Provider。
3. 填入 GitHub OAuth App 的 Client ID 和 Client Secret。
4. 保存。

请勿把 GitHub OAuth Client Secret 提交到 LifeHub 仓库或前端代码。

### 3.4 配置 Supabase Auth 回跳白名单

Supabase Dashboard → Authentication → URL Configuration：

- Site URL：`https://ljw-1997.github.io/lifehub/`
- Redirect URLs 至少添加：
  - `https://ljw-1997.github.io/lifehub/`
  - `http://localhost:5173/`
  - `http://127.0.0.1:5173/`（如果你会使用这个本地地址）

这里的 Redirect URL 是用户完成 OAuth 后回到 LifeHub 的地址；GitHub OAuth App 里的 Authorization callback URL 则是 Supabase 的 `/auth/v1/callback` 地址，两者不要混淆。

## 4. 配置 GitHub Pages 自动部署

### 4.1 推送代码

在解压后的项目根目录执行：

```bash
git init
git branch -M main
git add .
git commit -m "chore: initialize LifeHub phase 1"
git remote add origin https://github.com/ljw-1997/lifehub.git
git push -u origin main
```

### 4.2 配置 GitHub Actions Variables

在 GitHub 仓库中打开：

Settings → Secrets and variables → Actions → Variables → New repository variable。

创建以下两个 **Repository Variables**：

| Name | Value |
|---|---|
| `VITE_SUPABASE_URL` | Supabase Project URL |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | Supabase Publishable Key |

这两个值是浏览器客户端公开配置，会被打包到网站 JS 中；变量不是秘密。不要在这里添加 OAuth Client Secret 或 Supabase Secret Key。

GitHub Actions 工作流会在构建步骤注入这两个值。如果暂时不配置，网站仍能构建并展示预览界面，但登录按钮会显示未配置状态。

### 4.3 启用 GitHub Pages

1. 仓库 → Settings → Pages。
2. Build and deployment → Source 选择 `GitHub Actions`。
3. 仓库 → Actions，查看 `Deploy LifeHub to GitHub Pages` 工作流。
4. 等待工作流显示成功后，访问：

   `https://ljw-1997.github.io/lifehub/`

此项目通过 `GITHUB_REPOSITORY` 自动计算 Vite `base`，并使用 Hash 路由，适配 `/<repo>/` 项目站点路径。

## 5. 验证第一阶段

- [ ] `npm install` 成功完成。
- [ ] `npm run type-check` 无错误。
- [ ] `npm run build` 成功生成 `dist/`。
- [ ] Supabase GitHub Provider 已启用。
- [ ] Supabase Redirect URLs 已加入本地和正式网站地址。
- [ ] GitHub OAuth App callback 指向 Supabase `/auth/v1/callback`。
- [ ] GitHub Actions Variables 已配置。
- [ ] GitHub Pages 工作流部署成功。
- [ ] 在线网站能跳转 GitHub 登录并回到 LifeHub。
- [ ] 手机浏览器能正常显示移动端布局。
- [ ] 安装 PWA 后，断网时可以打开已缓存的应用外壳。

## 6. 当前阶段的功能边界

| 能力 | 当前状态 |
|---|---|
| PC / 手机响应式页面 | 已搭建 |
| GitHub OAuth 登录入口 | 已接入 Supabase Auth 客户端，需配置 Provider |
| 路由与模块页面 | 已搭建，占位内容 |
| IndexedDB / Dexie | 已初始化基础本地表结构 |
| PWA 安装与应用外壳缓存 | 已配置，须 HTTPS 部署后验证 |
| 核心业务表 Repository（记录、资源、财务） | 已提供 |
| Supabase PostgreSQL 业务表与 RLS SQL | 第二阶段已提供，需在目标项目执行迁移 |
| 知识库 Tiptap 富文本编辑 + 在线 CRUD | 已接入，需完成迁移与认证配置 |
| 每日记录 / 资源 / 记账页面 CRUD | 第三阶段已接入 |
| 本机预览模式 IndexedDB CRUD | 第三阶段已接入 |
| 云端 Realtime 自动同步 | 后续阶段 |
| 完整离线编辑、冲突解决和自动恢复同步 | 后续阶段 |
| 图片 / 文件上传 | 后续阶段 |
| JSON / ZIP 备份与恢复 | 后续阶段 |

Service Worker 缓存的是静态应用文件，不代表业务数据已经离线同步。第三阶段的本机预览数据已写入 IndexedDB；登录后的云端业务 CRUD 当前要求在线。登录状态下的离线 Outbox 写入、自动补传和跨设备冲突解决仍属于第四阶段。

## 7. 免费使用与安全说明

- GitHub Pages：使用 GitHub Free 公开仓库的 Pages。
- GitHub Actions：使用 GitHub Free 提供的额度；个人公共仓库工作流可免费使用标准 GitHub-hosted runners 的情况以 GitHub 当前政策为准。
- Supabase：使用现有 Free 项目，须留意数据库、Storage、流量和暂停规则。
- 所有业务数据保存在 Supabase / 用户设备，不要提交进公开 GitHub 仓库。
- 定期导出独立备份；免费云服务不等同于永久可用或自动备份保证。

## 8. 第二阶段：数据库与知识库

### 8.1 安装依赖

```bash
npm install
npm run type-check
npm run build
```

`package.json` 已固定 `@tiptap/vue-3`、`@tiptap/starter-kit` 和 `@tiptap/pm` 为 3.35.1。StarterKit 提供标题、粗体、斜体、下划线、删除线、列表、链接、引用、代码块和撤销 / 重做；本项目不依赖 Tiptap Cloud 或付费协作扩展。第一次成功安装后，请将生成的 `package-lock.json` 一并提交到 GitHub，以锁定完整依赖树。

### 8.2 应用数据库迁移

查看 `supabase/migrations/20261209170000_lifehub_core_schema.sql`，在 Supabase Dashboard → SQL Editor → New query 中将整个文件内容粘贴到**正确的 LifeHub 项目**后执行。

迁移包含 profiles、日记、数字资源、账户、收支分类、交易、Tiptap 知识笔记、附件元数据，以及每张业务表的 RLS 策略和私有 Storage bucket。

执行前请阅读 `docs/PHASE2_SECURITY_REVIEW.md`。迁移为非破坏性增量 SQL，不会主动删除表或记录，但不会自动修复已存在且结构不同的同名表。

### 8.3 执行数据库验证

在 SQL Editor 执行 `supabase/verification/phase2_post_migration_checks.sql`，确认 9 张 public 业务表均启用 RLS、Storage bucket 为私有，并且存在四类对象策略。

随后务必使用两个不同的真实登录账号执行数据隔离测试。SQL Editor 管理角色可以绕过 RLS，不能作为客户端权限验证。

### 8.4 知识库使用范围

- Tiptap 3 + StarterKit（MIT 开源）文档结构保存至 `knowledge_notes.content_json`（JSONB）。
- `content_text` 用于列表摘要和基础文本搜索。
- 标题、标签、收藏、置顶、软删除均已接入。
- 本地 Dexie 先写缓存，再尝试云端 upsert。
- 断网或云端错误时保留本机草稿，并明确标记为未同步；自动补传、多设备冲突处理属于后续同步阶段。

### 8.5 第二阶段完成后仍未覆盖的能力

- 登录状态下的离线业务编辑、Outbox 自动补传、Realtime 多设备同步和冲突解决。
- Storage 文件实际上传、私有下载签名 URL 和附件关联 UI。
- JSON / ZIP 备份与恢复。

知识笔记在云端错误时会保留本机草稿，但不会在联网后自动补传。第三阶段日记、资源和财务模块的本机预览模式可以持久化到 IndexedDB；已登录的云端模式不会在请求失败时谎报本机写入成功。

## 第三阶段：业务模块 CRUD

### 9.1 每日记录

- 新增、编辑、软删除记录；支持日期、标题、正文、心情和标签。
- 支持按日期和关键词筛选；允许同一天存在多条记录。
- 正文按文本保存，图片附件将在后续 Storage 阶段接入。

### 9.2 数字资源管理

- 新增、编辑、软删除网址 / 软件 / 在线服务等数字资源。
- 支持资源分类、关键词检索、标签、收藏和安全外链。
- 只接受 HTTP / HTTPS URL；新窗口链接使用 `noopener noreferrer`。

### 9.3 基础记账

- 收入 / 支出新增、编辑、软删除。
- 支持账户、分类、日期、备注和币种。
- 金额输入不使用浮点运算：十进制字符串转换为整数分，汇总以 BigInt 累加。
- CNY / SGD / USD 分别统计，不进行未经授权的汇率换算。
- 月度查询分页加载，超过 5,000 笔时明确报错，不静默给出不完整合计。

### 9.4 数据模式与边界

- 登录并配置 Supabase：业务 CRUD 直接访问云端 Repository，RLS 负责用户行级隔离。
- 未配置 Supabase 的预览模式：业务 CRUD 写入 IndexedDB 的本地预览用户空间。
- 当前不宣称已实现登录状态下的离线写入与自动补传；这是第四阶段 Outbox 同步引擎的交付范围。
- 附件上传、账户余额对账、跨币种折算、复杂报表和备份恢复均不属于第三阶段。

### 9.5 验证

依赖安装后执行：

```bash
npm run check:phase3
npm run type-check
npm run build
```

`check:phase3` 会检查 Vue SFC / 模板编译、TypeScript 脚本语法，并对金额转换与边界输入执行独立测试。它不能替代 `vue-tsc` 和 `vite build`。

手工验收建议：分别在本机预览和真实 GitHub 登录模式新增 / 编辑 / 删除各类数据；验证不同币种不会被混合统计；尝试错误 URL、无效金额、超长标签、无效日期；用第二个账号确认无法查看第一账号数据。

## Type-check hotfix

See [docs/PHASE2_TYPECHECK_HOTFIX.md](docs/PHASE2_TYPECHECK_HOTFIX.md) for the follow-up fix to Supabase schema typing and recursive Dexie key-path typing.
