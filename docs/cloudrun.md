# 如厕记录后端的云托管部署

小程序继续调用 `visitHistory`。云函数通过 `getWXContext()` 确认微信身份，按旧算法生成用户标识。设置托管服务名后，云函数经 [CloudBase Node SDK](https://docs.cloudbase.net/run/develop/access/sdk-api) 把有签名的请求交给同一环境下的云托管函数。这样旧客户端也可使用新后端，且不依赖腾讯云侧容器取得微信 OpenID。[小程序访问云托管说明](https://docs.cloudbase.net/run/develop/access/mini)

云托管处理提交、近 30 日统计和历史翻页。两端共用同一份事务、去重和日期逻辑，使用原来的 `loo_sessions`、`loo_weeks` 和索引，无需搬迁数据。未同意同步的本机记录不上传。经期、健身和饮食不在此接口范围内。

## 构建和本地检查

在仓库根目录运行以下 PowerShell 命令。每次构建都会在 `dist` 下创建新目录，只包含 7 个后端文件。不要将整个仓库当作云托管部署目录。

```powershell
node --test tests/backend.test.js tests/history-privacy.test.js
$envId = node -p "require('./miniprogram/services/config').cloudEnv"
$checkDir = node scripts/build-visit-run.js
Push-Location -LiteralPath $checkDir
try {
  npm.cmd ci --ignore-scripts
  tcb cloudrun run -e $envId --dry-run --open-debug-panel false
} finally {
  Pop-Location
}
$deployDir = node scripts/build-visit-run.js
```

## 部署顺序

1. 确认已登录同一小程序的云开发环境，检查[超限按量要求](https://docs.cloudbase.net/run/limitation)和[计费方式](https://docs.cloudbase.net/run/faq/fee)。先确认计费授权，再创建服务。实例数上限只能限制同时运行的数量，不能保证账单上限。
2. 在原环境用 `$deployDir` 部署 **函数型云托管** 服务 `visit-history`，Node.js 20 或更高，在线安装依赖，实例下限 0、上限 1，关闭公网入口。保留环境内服务端 SDK 调用能力。服务从 [CloudBase 运行上下文](https://docs.cloudbase.net/cbrf/how-to-invoke-tcb) 取得本次调用的临时数据库权限。不要为容器设置腾讯云长期密钥。
3. 使用安全随机源生成独立的 32 字节密钥，以 64 位小写十六进制形式配置到云托管服务和云函数各自的服务端环境变量 `VISIT_RUN_KEY`。不要把值写进仓库、客户端、日志或命令历史。不同环境应使用不同的密钥。
4. 依照 [云开发配置](./cloud.md) 部署 `cloudfunctions/visitHistory`，保留已有运行配置和权限。先不设 `VISIT_RUN_SERVICE`，旧路径仍可正常处理请求。用独立测试入口、同一环境和测试账号验证托管服务后，再给原函数设置 `VISIT_RUN_SERVICE=visit-history`。服务端会拒绝缺少签名、签名错误和超过一分钟的请求，不要开放前端直连。
5. 使用已同意同步的测试账号查看历史和跨月日历，核对旧记录与汇总。经授权后用测试数据确认重试只计一次，另一账号不可见，并检查托管服务确实收到请求。不可将未登录调用的报错当成成功。只查状态与错误类别，不记录请求正文和签名。

## 回退

移除云函数的 `VISIT_RUN_SERVICE` 并保留其他配置即可恢复原路径，数据和索引保持不变。托管请求失败时，手机沿用原会话 ID 重试，云函数不会再额外写入一次。停用托管前确认原路径可以独立工作。
