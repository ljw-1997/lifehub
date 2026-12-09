# LifeHub · 个人数字管理中心

LifeHub 是一个以免费工具为优先的个人管理平台。当前压缩包交付的是**第一阶段基础框架**：Vue 3 + TypeScript + Vite、响应式应用外壳、GitHub OAuth、Supabase 客户端、Dexie / IndexedDB 初始化、PWA 应用外壳缓存，以及 GitHub Pages 自动部署工作流。

> 当前每日记录、资源管理、记账、知识总结页面是导航与占位页面。第一阶段尚未创建业务数据表，也不会伪装成已经实现云同步、附件上传或完整离线数据同步。业务模块、RLS、附件和同步引擎将在后续阶段实现。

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
- 复制 `Publishable key`（通常以 `sb_publishable_` 开头）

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

| 能力 | 第一阶段状态 |
|---|---|
| PC / 手机响应式页面 | 已搭建 |
| GitHub OAuth 登录入口 | 已接入 Supabase Auth 客户端，需配置 Provider |
| 路由与模块页面 | 已搭建，占位内容 |
| IndexedDB / Dexie | 已初始化基础本地表结构 |
| PWA 安装与应用外壳缓存 | 已配置，须 HTTPS 部署后验证 |
| 真实业务数据 CRUD | 第二阶段 / 后续模块 |
| Supabase PostgreSQL 业务表与 RLS | 第二阶段 |
| 云端实时同步 | 后续阶段 |
| 完整离线编辑、冲突解决和自动恢复同步 | 后续阶段 |
| 图片 / 文件上传 | 后续阶段 |
| JSON / ZIP 备份与恢复 | 后续阶段 |

Service Worker 缓存的是静态应用文件，不代表业务数据已经离线同步。当前 IndexedDB 是本地数据库基础设施，实际业务读写和 Outbox 同步会在后续阶段接入。

## 7. 免费使用与安全说明

- GitHub Pages：使用 GitHub Free 公开仓库的 Pages。
- GitHub Actions：使用 GitHub Free 提供的额度；个人公共仓库工作流可免费使用标准 GitHub-hosted runners 的情况以 GitHub 当前政策为准。
- Supabase：使用现有 Free 项目，须留意数据库、Storage、流量和暂停规则。
- 所有业务数据保存在 Supabase / 用户设备，不要提交进公开 GitHub 仓库。
- 定期导出独立备份；免费云服务不等同于永久可用或自动备份保证。

## 8. 下一阶段建议

第二阶段先建立 `profiles`、`daily_records`、`resources`、`transactions`、`categories`、`knowledge_notes`、`attachments` 等数据结构，逐张表启用并测试 RLS，再开发 CRUD。随后以 IndexedDB Outbox + 幂等 mutation ID + 软删除 + 冲突检测接入多设备同步。
