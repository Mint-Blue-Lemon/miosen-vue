# Miosen Vue

Miosen 的独立管理前端，由**广州森见未来数字科技有限公司**发起并维护。项目使用 Vue 3、TypeScript、Vite 和 Element Plus，可作为企业管理后台的前端基座。

| 仓库 | 内容 |
| --- | --- |
| **`miosen-vue`**（本仓库） | 管理界面、动态路由和浏览器端测试 |
| [`miosen`](https://github.com/Mint-Blue-Lemon/miosen) | 配套后端、单体启动、微服务网关和空库初始化 |

| 功能 | 范围 |
| --- | --- |
| 组织和权限 | 用户、部门、角色、菜单及接口授权；租户开关由后端提供 |
| 系统维护 | 字典、参数、文件、站内通知、操作日志和运行监控 |
| 使用体验 | 登录、工作台、个人资料、主题偏好和响应式导航 |

这里只发布通用的管理界面，不包含原产品的业务页面、门面、账号或部署配置。

## 本地运行

准备 **Node.js 22.18+（22.x）或 24.11+**。先按[后端本地启动说明](https://github.com/Mint-Blue-Lemon/miosen/blob/main/docs/local-start.md)在独立空库启动 `standalone` JAR。已有微服务部署也可通过 Gateway 接入。两种模式使用相同的 API 路径，前端无需切换构建产物。

在本仓库根目录运行：

```sh
npm ci
npm run dev
```

打开 `http://127.0.0.1:5186/login`，用 `admin` 和安装时设置的密码登录。启用租户时填写平台企业编码 `PLATFORM`；关闭时不显示该字段。开发代理默认转发至 `http://127.0.0.1:18091`，用 `VITE_API_PROXY_URL` 可改为其他开发入口。管理员密码不写入前端配置。

## 构建与验证

```sh
npm run test:unit
npm run build
```

`npm run build` 包含类型检查，部署产物位于 `dist/`。生产环境使用 Nginx 同源反代，默认走空 `API_BASE_URL`。运行时公开配置位于 `public/config.js`，不写任何令牌或密钥。反向代理与端到端测试见[部署和浏览器验收](docs/deploy-and-test.md)。

页面在 `src/views/`，`src/router/viewResolver.ts` 按后端菜单配置匹配页面。前端隐藏菜单或按钮不能替代后端鉴权。分支、PR 及主分支检查见[贡献指南](CONTRIBUTING.md)。

## 招募开源共建伙伴

欢迎参与表单和列表交互、无障碍和响应式体验、动态菜单、组件测试及文档维护。第一次参与可以先在空库跑通登录，复现一个界面问题或补一项测试。在 [Issues](https://github.com/Mint-Blue-Lemon/miosen-vue/issues) 讨论后，按[贡献指南](CONTRIBUTING.md)提交 PR；界面改动请附前后对比或复现步骤。

[点击加入 QQ 群「miosen流程群」](https://qm.qq.com/q/nWTZdotTgc)，也可以扫码加入。群聊用于交流和认领任务，缺陷及改动决策以 GitHub Issue 或 PR 为准。安全问题请走[私密报告](SECURITY.md)。

<img src="docs/assets/miosen-qq-group.jpg" width="280" alt="QQ 群 miosen流程群入群二维码">

## 许可与署名

项目源码按 [Apache License 2.0](LICENSE) 发布。版权及维护者署名见 [NOTICE](NOTICE)；已有作者和第三方声明予以保留。[第三方依赖和图像](THIRD_PARTY.md)按各自适用的条款使用，项目许可不授予商标使用权。
