# 部署和浏览器验收

## 部署

后端 [Docker 单体快速开始](https://github.com/Mint-Blue-Lemon/miosen/blob/main/docs/docker-quickstart.md)用本仓库的 `deploy/docker/Dockerfile` 从锁文件构建前端，使用 `deploy/nginx/standalone.conf` 在 Compose 网络内反代 `backend:18091`。本机体验只开放回环地址；以下独立 Nginx 部署步骤适用于现有后端或正式站点。

1. 在仓库根目录运行 `npm ci` 与 `npm run build`，将生成的 `dist/` 部署到站点目录。
2. 正式部署使用 [Nginx HTTPS 示例](../deploy/nginx/https.conf.example)：复制为 Nginx `http` 下实际载入的站点配置（如 `conf.d/miosen.conf`），替换两处 `server_name`、HTTP 跳转的域名、根目录和证书路径。一个域名只启用一份站点配置。`/management`、`/common`、`/messaging` 原样转给单体或 Gateway，默认上游同为 `127.0.0.1:18091`。站点部署到独立域名的根路径，不挂在 `/admin/` 等子路径下。没有证书的本机预检用 [回环 HTTP 示例](../deploy/nginx/core.conf)，不向公网发布。
3. 上游变更时修改 `proxy_pass` 并重载 Nginx，不改前端包。`VITE_API_PROXY_URL` 仅控制 Vite 的本地代理，不进入 `dist/`；页面不读取 `config.js`。所有构建产物和浏览器可请求的配置都不能含有凭据。
4. 将后端 `CORE_ALLOWED_ORIGINS` 和 `CORE_FRONTEND_URL` 配为实际 HTTPS 站点，运行 `nginx -t`，通过后重载。确认 HTTP 跳转及 HTTPS 证书，再检查 `/login` 和登录后的管理页面刷新。`GET /management/user/login` 应返回 JSON 登录配置，匿名请求 `/management/user/page` 应返回 `401`；`/assets/not-built.js` 应返回 `404`。不要给 API 或缺失的构建资产返回 SPA 页面。

后端切换到 [Nacos 配置模式](https://github.com/Mint-Blue-Lemon/miosen/blob/main/docs/nacos.md) 时，前端仍使用相同的 API 路径。仅在后端入口地址变化时调整反代，不转发 Nacos 控制台或客户端端口给浏览器。后台 Nacos 监控的配置列表只展示 Data ID 等元数据，不读取 YAML 正文。

## 配置索引

| 变量 | 默认值及用途 |
| --- | --- |
| `VITE_API_PROXY_URL` | `http://127.0.0.1:18091`，仅 Vite 代理使用。设置为可访问的单体／网关 HTTP(S) 地址。 |
| `VITE_DISABLE_API_PROXY` | 默认不禁用；设为 `true` 关闭 Vite 代理，仅用于已有外部同源代理时。 |
| `CORE_E2E_URL` | 必填。Playwright 测试站点，只接受回环 HTTP(S) 来源。 |
| `CORE_ADMIN_PASSWORD` | 必填。独立测试库管理员当前密码，不是前端配置，不使用 `VITE_` 前缀。 |
| `CORE_E2E_EXPECT_TENANCY` | 必填，`true` 或 `false`，与后端租户模式一致。 |
| `CORE_E2E_EXPECT_REGISTRATION` | 可选，`true` 或 `false`，默认 `true`，与后端公开注册开关一致。 |

这些代理和测试配置不会改变生产包中的 API 路径。开发时可按需要设置代理，不需要创建 `.env`。正式部署由 Nginx 选择上游，前端不会读取数据库或 Nacos 连接参数。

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

## 动态菜单手动验收

涉及路由、菜单或按钮调整时，另按[通知读写授权示例](https://github.com/Mint-Blue-Lemon/miosen/blob/main/docs/dynamic-menu-api.md)做正反向验证。使用独立实例和自定义角色，不改内置角色或生产配置：

1. 在管理员会话重新打开「菜单管理」的编辑和接口选择弹窗，确认页面查询接口和按钮写接口各自回显；在「角色管理」确认只勾选需要的节点。
2. 用独立普通账号会话打开并刷新 `/notification`，确认页面与列表正常、未授权按钮不显示，未授权请求返回 `403`。
3. 追加操作节点后重新登录该账号，确认按钮与服务端访问结果一同变化。空通知列表时按钮禁用属于正常状态。导出截图或失败日志时不要包含密码、令牌或客户数据。
