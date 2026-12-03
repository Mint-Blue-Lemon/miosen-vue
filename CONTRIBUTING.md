# 贡献指南

先读 [README](README.md)和[部署和浏览器验收](docs/deploy-and-test.md)。这是独立框架前端，不接入原产品的配置、数据和构建历史。

- 缺陷报告请附版本、影响模块、脱敏日志和最小复现；安全问题走[私密报告](SECURITY.md)。
- 修改前后端公共行为时补回归测试；修改菜单、角色或接口时同时验证未授权路径。
- 在仓库根目录执行 `npm ci`、`npm run test:unit`、`npm run build`。浏览器验收与 `miosen` 后端配套，使用独立测试库。
- 依赖安全检查用 `npm audit --audit-level=high --registry=https://registry.npmjs.org`。安装可使用可信镜像；如果镜像未实现审计接口，单独对官方地址执行审计，不跳过检查。
- 不提交凭据、数据库导出、现场账号、上传数据或构建产物。新增依赖和媒体资产请说明出处与许可。

## 分支与合并

从 `main` 创建 `feat/<主题>`、`fix/<主题>` 或 `docs/<主题>` 分支，推送后开 PR。需要配套后端改动时，把两边 PR 互相关联。`main` 只通过 PR Squash 合并，合并后自动删除源分支；不直接推送、强推或删除主分支。

外部贡献者先 Fork，在自己的分支提交后向本仓库的 `main` 开 PR。普通 PR 的构建和容器检查不需要仓库密钥或生产环境。涉及页面行为的改动请附可复现步骤，涉及样式时可附不含真实用户数据的截图。

在支持分支保护的仓库，到 **Settings → Rules → Rulesets → New ruleset → Import a ruleset** 导入[本仓 `main` 规则](.github/rulesets/main.json)，确认 **Active**、目标 `refs/heads/main`、无绕过名单后保存。不要导入后端的同名文件。`Frontend build` 和 `Frontend container` 须来自 GitHub Actions，分支须跟上 `main` 并解决全部评审对话；不允许直接推送、强推或删除。单维护者阶段批准数为 0，不免除提 PR；有独立维护者后再改为 1。跨仓联合验收不是每份 PR 的必需检查。

2026-12-03 已公开本仓，匿名克隆通过；[GitHub 上实际生效的规则](https://github.com/Mint-Blue-Lemon/miosen-vue/rules/28632346)对管理员同样生效。在本仓运行 `gh api 'repos/{owner}/{repo}/branches/main' --jq .protected` 应为 `true`，`gh api 'repos/{owner}/{repo}/rules/branches/main' --jq '.[].type'` 应覆盖 `pull_request`、`required_status_checks`、`non_fast_forward`、`deletion`。不要用实际推送来试。

尚未配置 `core.hooksPath` 且没有现有 `pre-push` 的克隆，可以在 Git Bash 安装[本仓防误推钩子](.githooks/pre-push)：

```sh
dst=$(git rev-parse --git-path hooks/pre-push)
if [ -z "$(git config --get core.hooksPath)" ] && [ ! -e "$dst" ]; then
  install -m 755 .githooks/pre-push "$dst"
fi
```

如已有钩子请手动整合，不覆盖。本地钩子不约束其他克隆、网页和 API，不能代替服务器端保护。

## 前端如何发版

用户可见的修复、功能和破坏性变更写进 [CHANGELOG 的「未发布」](CHANGELOG.md)。配套框架按两仓影响最大的变化定 SemVer；发布形式和使用者需要的升级说明比提交数量更重要。`package.json` 的开发版本不是已配对的发行号，也不会自动发布到 npm。

两仓分别通过 PR、CI 和 Squash 后，维护者取两个 `main` 的最终 SHA，在后端运行六组联合验收。**正式安装用相同版本标签的前后端**，核对两份 Release 互链、配套 SHA 和验收链接。RC 标为 pre-release；已发布的标签不挪动。版本示例、单端修复和旧线补丁见[框架版本策略](https://github.com/Mint-Blue-Lemon/miosen/blob/main/docs/versioning.md)。
