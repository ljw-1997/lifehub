# Supabase migrations

第一阶段只接入 Supabase Auth 客户端，不创建业务数据表。

第二阶段创建业务表时，必须同时：

1. 对所有暴露给 Data API 的业务表启用 Row Level Security (RLS)。
2. 使用 `auth.uid() = user_id` 限制每个用户只能访问自己的行。
3. Storage 使用 private bucket，并限制对象路径和用户身份。
4. 禁止在浏览器端使用 `service_role` 或 Supabase Secret Key。
5. 在生产数据写入前验证 SELECT / INSERT / UPDATE / DELETE 的 RLS 策略。
