# 部署和浏览器验收

## 部署

1. 在仓库根目录运行 `npm ci` 与 `npm run build`，将生成的 `dist/` 部署到站点目录。
2. 使用 [Nginx 同源反代样例](../deploy/nginx/core.conf)。配置实际的 `root`、`server_name`、HTTPS 监听和证书，再用 `nginx -t` 检查。`/management`、`/common`、`/messaging` 原样转给单体或 Gateway，默认上游同为 `127.0.0.1:18091`。这些 API 不得回退到 `index.html`。
3. 保持 `public/config.js` 的 `API_BASE_URL` 为空走同源；按需修改部署目录中的 `config.js`，不需要重新构建。浏览器可读取这个文件，禁止写入任何凭据。部署后检查 `/login` 刷新、管理页面直达和资源缺失返回 404。

## 端到端检查

浏览器验收只允许回环地址，会创建测试账号、企业和文件。只能与独立测试数据库、Redis 逻辑库和上传目录一起使用。

1. 按后端 `miosen` 的 `docs/local-start.md` 选择单体或微服务，并打开测试用注册。多租户验收还需要打开租户自助建企业。
2. 设置 `CORE_E2E_URL` 为本地站点地址（默认 `http://127.0.0.1:5186`），`CORE_ADMIN_PASSWORD` 为测试管理员密码；设置 `CORE_E2E_EXPECT_TENANCY` 为 `true` 或 `false`，验证对应模式不会被跳过。
3. 执行 `npx playwright install chromium` 和 `npm run test:e2e`。发布时另在后端运行 `Verify paired release`，为同一对提交检查单体和微服务分别打开、关闭租户隔离的四种组合。
