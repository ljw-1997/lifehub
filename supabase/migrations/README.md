# Supabase migrations

第二阶段为 Supabase 项目增加 LifeHub 核心业务表、RLS 和私有附件 Bucket。应用迁移前请先阅读 `docs/PHASE2_SECURITY_REVIEW.md`。

创建业务表时，必须同时：

1. 对所有暴露给 Data API 的业务表启用 Row Level Security (RLS)。
2. 使用 `auth.uid() = user_id` 限制每个用户只能访问自己的行。
3. 同时检查 SQL GRANT：显式撤销 `anon` / `PUBLIC` 对业务表的权限，再只授予 `authenticated` 所需权限。
4. Storage 使用 private bucket，并限制对象路径和用户身份。
5. 禁止在浏览器端使用 `service_role` 或 Supabase Secret Key。
6. 在生产数据写入前验证 SELECT / INSERT / UPDATE / DELETE 的 RLS 策略。
