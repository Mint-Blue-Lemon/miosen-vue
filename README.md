# Miosen Vue

Miosen 的独立管理前端，由**广州森见未来数字科技有限公司**发起并维护。项目使用 Vue 3、TypeScript、Vite 和 Element Plus，可作为企业管理后台的前端基座。

| 仓库 | 内容 |
| --- | --- |
| **`miosen-vue`**（本仓库） | 管理界面、动态路由和浏览器端测试 |
| [`miosen`](https://github.com/Mint-Blue-Lemon/miosen) | 配套后端、单体启动、微服务网关和空库初始化 |

[功能范围](#功能范围) · [快速启动](#快速启动) · [动态菜单与接口授权](#动态菜单与接口授权) · [部署](#部署) · [二次开发](#二次开发) · [常见问题](#常见问题) · [验证与发布](#验证与发布) · [参与共建](#招募开源共建伙伴)

## 功能范围

| 功能 | 范围 |
| --- | --- |
| 组织和权限 | 用户、部门、角色、动态菜单、按钮及接口授权；租户开关由后端提供 |
| 系统维护 | 字典、参数、文件存储策略、操作日志及服务监控 |
| 通知 | 个人通知、未读数与标记已读；平台管理员可维护渠道、模板和投递记录 |
| 使用体验 | 登录、可搜索的分组工作台、个人资料、明暗主题及 DIY 配色、舒适／紧凑密度和桌面／移动导航 |

本仓库只发布通用管理界面，不包含原产品的业务页面、门面或部署数据。前端可以独立构建和部署，但登录与管理功能依赖配套后端。短信、邮件、OSS 和第三方登录需要部署者另行配置。

主题设置、界面截图和不连接后端的外观检查见[外观与响应式指南](docs/appearance.md)。已有用户配色继续保留，首次访问默认跟随系统主题。

## 快速启动

只想体验完整后台时，使用后端的 [Docker 单体快速开始](https://github.com/Mint-Blue-Lemon/miosen/blob/main/docs/docker-quickstart.md)。将两仓克隆到同一父目录，在后端执行 Compose 命令即可从源码构建前端、后端并初始化空库；不用在宿主机安装 Node.js、MySQL 或 Redis，也不需要 Nacos。以下步骤用于修改前端源码和热更新。

1. 准备 **Node.js 22.22.2+（22.x）或 24.15.0+（24.x，推荐）**；也可使用 26.0.0 及以上，具体范围见 [`package.json`](package.json)。用 `node -v` 和 `npm -v` 检查。前端仓库使用 `npm` 和提交的锁文件。
2. 从同一父目录克隆下面的仓库。安装已发布版本时，两仓检出相同发行标签，并核对 [Release 中记录的提交](https://github.com/Mint-Blue-Lemon/miosen/blob/main/docs/release-checklist.md#版本记录)。

```sh
git clone https://github.com/Mint-Blue-Lemon/miosen.git
git clone https://github.com/Mint-Blue-Lemon/miosen-vue.git
```

3. 按[后端本地启动说明](https://github.com/Mint-Blue-Lemon/miosen/blob/main/docs/local-start.md)在独立 MySQL 空库和 Redis 上启动单体 JAR。已有微服务部署可使用 Gateway，前端走同一套 API；一个环境只用一个后端入口。
4. 在 `miosen-vue` 仓库根目录启动 Vite：

```bash
npm ci
npm run dev
```

打开 <http://127.0.0.1:5186/login>，用 `admin` 和后端首次安装时设置的密码登录。启用租户时填写平台企业编码 `PLATFORM`；关闭时不显示该字段。工作台加载后，可以在「用户管理」核对 `admin`，在「我的通知」查看本人通知；空库未产生通知是正常状态。

开发代理默认转发到 `http://127.0.0.1:18091`。如果后端不在默认地址，可以在启动 Vite 的终端设置 `VITE_API_PROXY_URL`，例如：

```bash
VITE_API_PROXY_URL=http://127.0.0.1:28091 npm run dev
```

PowerShell 先执行 `$env:VITE_API_PROXY_URL = 'http://127.0.0.1:28091'`，再运行 `npm run dev`。默认端口 `5186` 被占用时 Vite 会明确报错，可用 `npm run dev -- --port 5187` 另选端口；第三方登录需同步配置后端的回跳地址。

## 动态菜单与接口授权

后端返回用户有权访问的菜单树，前端按配置加载页面、显示按钮。页面路由 `path` 和组件地址 `page_path` 是两个字段：例如「我的通知」的浏览器地址是 `/notification`，组件地址是 `notification/index`，对应 [`src/views/notification/index.vue`](src/views/notification/index.vue)；组件地址不带 `.vue`。按钮是动作权限节点，不生成页面路由。

| 后台入口 | 配置内容 |
| --- | --- |
| **接口管理 → 同步接口／设置权限／变更记录** | 核对服务名、请求方法、路径及权限类型；查看服务同步状态、修订历史和字段差异。同步不会授予角色权限 |
| **菜单管理 → 编辑 → 绑定接口** | 页面绑定查询 API，操作按钮单独绑定写 API。点击「已绑定 N 个接口」展开选择，内外两层均确定才会保存 |
| **角色管理 → 分配菜单** | 把需要的页面和按钮授予常规角色。只授页面时关闭勾选联动，确认子按钮未选中 |
| **用户管理 → 新增／编辑** | 把自定义角色分给账号。账号重新登录后检查导航、按钮和 API，不从管理员会话验收 |

下图是空库单体实例中新建「通知只读」角色后的菜单分配界面。只选「我的通知」，用户仍能进入 `/notification`，但不会看到「全部已读」，且服务端拒绝批量标记已读请求。限时授权和个人例外另在「菜单授权」中配置，不等同于角色的常规授权。

[![分配菜单：只选我的通知，读写按钮保持未选中](docs/assets/dynamic-api-role.png)](docs/assets/dynamic-api-role.png)

完整示例、接口策略和 `401`／`403` 自查见[后端动态菜单与接口授权指南](https://github.com/Mint-Blue-Lemon/miosen/blob/main/docs/dynamic-menu-api.md)。前端不负责决定 API 是否可访问，菜单或按钮隐藏不能代替后端校验。

接口管理新增的业务版本说明、修订历史、结构差异、同步失败处理和恢复启用操作见[接口版本与变更记录](docs/api-governance.md)，包含桌面与手机截图。历史每页加载 10 条，权限表单不修改后端扫描的定义。

同一服务、方法及路径的多个业务版本合并显示一条接口；菜单和角色只绑定一次，新增版本沿用原授权。当前定义可切换版本，服务同步状态按运行版本分别展示，不增加日常菜单维护项。

## 部署

在仓库根目录执行 `npm ci` 和 `npm run build`。`npm run build` 包含类型检查，产物位于 `dist/`。生产环境使用 [Nginx HTTPS 示例](deploy/nginx/https.conf.example)托管这个目录，将 `/common`、`/management`、`/messaging` 原样代理到单体或 Gateway；页面路由可以回退到 `index.html`，接口不能。`deploy/nginx/core.conf` 只用于本机 HTTP 预检。

浏览器请求、登录续期和本地文件均走同源路径。后端地址变化时修改 Nginx 的 `proxy_pass` 并重载，不需要重新打包，也不需要在站点目录放置 `config.js`。预览 `dist/` 可用 `npm run preview -- --port 5186 --strictPort`，但正式部署不要用 Vite 开发或预览服务器。详见[部署和浏览器验收](docs/deploy-and-test.md)。

后端可按 [Nacos 与基础配置指南](https://github.com/Mint-Blue-Lemon/miosen/blob/main/docs/nacos.md) 统一维护环境配置，模板与导入工具位于后端仓库。前端继续调用单体或网关的同源 API；后端启用 Nacos 不需要重新打包前端，也不需要向浏览器提供任何 Nacos 或数据库凭据。

## 二次开发

| 位置 | 职责 |
| --- | --- |
| [`src/views/`](src/views/) | 系统页面和表单 |
| [`src/router/viewResolver.ts`](src/router/viewResolver.ts) | 把后端菜单的 `page_path` 解析成延迟加载的页面 |
| [`src/api/`](src/api/) | 管理、认证、文件和通知接口 |
| [`src/utils/request.ts`](src/utils/request.ts) | 请求处理、令牌续期及接口错误处理 |
| [`e2e/core.spec.ts`](e2e/core.spec.ts) | 对独立后端执行浏览器及 API 验收 |
| [`e2e/visual.spec.ts`](e2e/visual.spec.ts)、[`visual/`](visual/) | 真实后端的全页视觉矩阵与无需后端的外观、异常恢复检查 |

新增管理页面时，在 `src/views/` 落组件，再通过后台菜单登记页面路径。例如 `src/views/system/dict/index.vue` 的 `page_path` 为 `system/dict/index`。页面路由、菜单可见性和后端接口权限需要分别检查；隐藏页面或按钮不能代替后端鉴权。添加接口时见[后端扩展指南](https://github.com/Mint-Blue-Lemon/miosen/blob/main/docs/extending-core.md)。

## 常见问题

| 现象 | 排查 |
| --- | --- |
| 页面能打开，登录配置请求返回 502 或 HTML | 先直接检查后端 `GET /management/user/login`。开发环境核对代理目标，部署环境核对三个 API 前缀是否被错误地回退到 SPA |
| 刷新 `/user` 等管理页面后 404 | Nginx 静态页面需要按样例配置 SPA 回退；不要给 API 和 `/assets/` 使用同样的回退 |
| 登录页显示企业编码，或管理员提示企业不正确 | 租户模式由后端登录配置决定，不在前端写死。租户模式下平台企业编码为 `PLATFORM` |
| 已建菜单但打不开页面 | 核对 `page_path`、菜单状态和角色授权；调整后让测试账号重新登录，再验证刷新直达 |
| 菜单可见但请求 403，或操作按钮没显示 | 分别核对页面和子按钮的角色勾选、对应 `button_type`、接口的 HTTP 方法及绑定节点。见[动态菜单与接口授权](#动态菜单与接口授权) |
| E2E 启动时提示缺少配置 | 必须显式指定本机测试站点、测试管理员密码和预期租户模式。见[验收指南](docs/deploy-and-test.md#端到端检查) |

## 验证与发布

```bash
npm ci
npm run test:unit
npm run build
npm audit --audit-level=high --registry=https://registry.npmjs.org/
```

单元测试与构建不要求连接数据库。端到端验收在独立后端上运行，覆盖登录、动态路由及刷新、移动端、验证码、注册与权限边界、本地文件。日常贡献从短期分支提 PR，不直推 `main`。安装时选用两仓同号标签，不拼接两个最新 `main`。详见[前端如何发版](CONTRIBUTING.md#前端如何发版)与[后端发布检查](https://github.com/Mint-Blue-Lemon/miosen/blob/main/docs/release-checklist.md)。

[2026-12-07 系统流程回归](docs/system-regression-2026-12-07.md)记录八种启动组合的逐页检查、权限隔离、真实文件与导出、重启恢复和 Nacos 双版本结果，并列明第三方渠道及生产环境的未覆盖项。

[表格、表单与交互视觉验收](docs/visual-regression-2026-12-07.md)记录 24 个登录后页面的四屏宽明暗矩阵、39 项外观和异常恢复检查及修复截图。`npm run test:appearance` 无需后端；`test:visual` 会创建测试数据，必须显式允许并连接一次性隔离后端，不能对生产库运行。

浏览器套件还覆盖真实头像保存与改密、共享文件删除、分片重试与归属、通知模板和配置密钥的审计保护。另可在同机隔离环境运行 `npm run test:notification -- standalone` 或 `-- gateway`，使用临时 SMTP 收件器验证实际投递；所需通知密钥、内部调用配置及适用范围见[部署和浏览器验收](docs/deploy-and-test.md#通知投递补测)。

## 招募开源共建伙伴

欢迎参与表单和列表交互、无障碍和响应式体验、动态菜单、组件测试及文档维护。第一次参与可以先在空库跑通登录，复现一个界面问题或补一项测试。在 [Issues](https://github.com/Mint-Blue-Lemon/miosen-vue/issues) 讨论后，按[贡献指南](CONTRIBUTING.md)提交 PR；界面改动请附前后对比或复现步骤。

[点击加入 QQ 群「miosen流程群」](https://qm.qq.com/q/nWTZdotTgc)，也可以扫码加入。群聊用于交流和认领任务，缺陷及改动决策以 GitHub Issue 或 PR 为准。安全问题请走[私密报告](SECURITY.md)。

<img src="docs/assets/miosen-qq-group.jpg" width="280" alt="QQ 群 miosen流程群入群二维码">

## 许可与署名

项目源码按 [Apache License 2.0](LICENSE) 发布。版权及维护者署名见 [NOTICE](NOTICE)；已有作者和第三方声明予以保留。[第三方依赖和图像](THIRD_PARTY.md)按各自适用的条款使用，项目许可不授予商标使用权。
