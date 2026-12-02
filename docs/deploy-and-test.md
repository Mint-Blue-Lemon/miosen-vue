# 部署和浏览器验收

## 部署

后端 [Docker 单体快速开始](https://github.com/Mint-Blue-Lemon/miosen/blob/main/docs/docker-quickstart.md)用本仓库的 `deploy/docker/Dockerfile` 从锁文件构建前端，使用 `deploy/nginx/standalone.conf` 在 Compose 网络内反代 `backend:18091`。本机体验只开放回环地址；以下独立 Nginx 部署步骤适用于现有后端或正式站点。

1. 在仓库根目录运行 `npm ci` 与 `npm run build`，将生成的 `dist/` 部署到站点目录。
2. 使用 [Nginx 同源反代样例](../deploy/nginx/core.conf)。配置实际的 `root`、`server_name`、HTTPS 监听和证书，再用 `nginx -t` 检查。`/management`、`/common`、`/messaging` 原样转给单体或 Gateway，默认上游同为 `127.0.0.1:18091`。应用不要部署在需要重写 API 前缀的子路径下。
3. 上游变更时修改 `proxy_pass` 并重载 Nginx，不改前端包。`VITE_API_PROXY_URL` 仅控制 Vite 的本地代理，不进入 `dist/`；页面不读取 `config.js`。所有构建产物和浏览器可请求的配置都不能含有凭据。
4. 部署后检查 `/login` 和登录后的管理页面刷新。`GET /management/user/login` 应返回 JSON 登录配置，匿名请求 `/management/user/page` 应返回 `401`；`/assets/not-built.js` 应返回 `404`。不要给 API 或缺失的构建资产返回 SPA 页面。

后端切换到 [Nacos 配置模式](https://github.com/Mint-Blue-Lemon/miosen/blob/main/docs/nacos.md) 时，前端仍使用相同的 API 路径。仅在后端入口地址变化时调整反代，不转发 Nacos 控制台或客户端端口给浏览器。后台 Nacos 监控的配置列表只展示 Data ID 等元数据，不读取 YAML 正文。

## 端到端检查

浏览器验收只允许回环地址，会创建测试账号、企业和文件。只能与独立测试数据库、Redis 逻辑库和上传目录一起使用。

1. 按[后端启动指南](https://github.com/Mint-Blue-Lemon/miosen/blob/main/docs/local-start.md)选择单体或微服务。启动测试专用后端前设置 `CORE_REGISTRATION_ENABLED=true`，多租户组再设置 `CORE_TENANCY_ENABLED=true` 和 `CORE_TENANT_SELF_SERVICE_ENABLED=true`。
2. 单独运行 `npm run dev`，或者构建后用 `npm run preview -- --port 5186 --strictPort` 在本机托管。发行验收还需用 Nginx 托管生产包，不能仅用 Vite 预览代替。
3. 在测试终端显式设置 `CORE_E2E_URL` 为本地站点来源、`CORE_E2E_EXPECT_TENANCY` 为 `true` 或 `false`、`CORE_ADMIN_PASSWORD` 为测试库管理员的当前密码。例如单组织组在 Bash 执行：

```bash
npx playwright install chromium
read -rsp 'Disposable database admin password: ' CORE_ADMIN_PASSWORD; echo
export CORE_ADMIN_PASSWORD
CORE_E2E_URL=http://127.0.0.1:5186 CORE_E2E_EXPECT_TENANCY=false npm run test:e2e
```

PowerShell 用 `$env:CORE_E2E_URL = 'http://127.0.0.1:5186'`、`$env:CORE_E2E_EXPECT_TENANCY = 'false'` 和 `$env:CORE_ADMIN_PASSWORD = Read-Host 'Disposable database admin password' -MaskInput` 设置配置，再运行 `npm run test:e2e`。默认期望测试用注册已开启；验证默认安装时设置 `CORE_E2E_EXPECT_REGISTRATION=false`，测试会确认注册确实被拒绝。未配置或实际模式与预期不一致都会失败。

发布时在后端运行 `Verify paired release`，为固定的前后端提交检查原生单体／微服务和容器单体，分别验收租户关闭和开启。容器验收另确认重建后仍能登录和下载原文件。
