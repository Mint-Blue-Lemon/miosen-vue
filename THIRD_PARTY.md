# 第三方依赖和资产

以 `package-lock.json` 为依赖版本清单。可在安装后用 `npm sbom --omit=dev --sbom-format=cyclonedx` 导出生产依赖清单。依赖由各自的许可证约束。

第三方登录按钮使用 Element Plus 的通用图标，不随源码分发供应商商标图。`public/core-mark.svg` 是框架标识，公开前由维护者确认其授权及标识使用范围。

`docs/assets/miosen-qq-group.jpg` 是维护方提供的 QQ 入群邀请图，仅用于社区入口；其中的 QQ 标识不属于本项目源码许可的授权范围。

首次公开仅准备源码。后续分发 `dist/` 或镜像时，另按实际包含的依赖核对并提供所需的许可证文本和声明。
