# 项目文档

集中维护当前架构、核心业务流程、接口与配置。启动和桌面打包见 [项目 README](../README.md) 与 [Electron 项目](../sql-studio-electron/README.md)，组件和包的细节保留在各自目录的 README。

| 文档 | 用途 |
| --- | --- |
| [项目架构](ARCHITECTURE.md) | 技术栈、目录、SQL 执行、数据编辑与 AI 辅助流程 |
| [Electron 桌面项目](../sql-studio-electron/README.md) | 独立桌面项目、镜像、开发与安装包构建 |
| [接口列表](API.md) | HTTP 路由、Swagger 入口和公共约定 |
| [数据库 Agent](AGENT.md) | 模型请求、工具调用、权限确认、流式结果与会话恢复 |
| [开发约定](DEVELOPMENT.md) | 开发入口与检查命令 |
| [前端规范](FRONTEND_STANDARDS.md) | Ant Design、样式、模块和类型规则 |
| [后端规范](BACKEND_STANDARDS.md) | 模块边界、接口、存储和检查规则 |
| [后端架构](BACKEND_ARCHITECTURE.md) | Go 包依赖、装配和生命周期 |
| [数据库](DATABASES.md) | 引擎差异、SQL 边界、结构管理与转储 |
| [本地测试数据库](../sql/README.md) | 各引擎的 Compose 配置、兼容版本和初始化数据 |
| [用户状态](USER_STATE.md) | 配置文件、版本、修订和恢复 |
| [2026-12-02 全流程测试与归档复核](TEST_REPORT_2026-12-02.md) | 当日版本、功能实测、兼容矩阵和覆盖边界 |
| [2026-12-03 功能与 SQL 兼容性回归](TEST_REPORT_2026-12-03.md) | SQL Server、SQLite、内置浏览器与既有引擎实库回归 |
