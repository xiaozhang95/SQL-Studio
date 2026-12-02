# SQL Studio SQL 执行与跨版本回归

日期 2026-12-02。后端源码基线 `d017f5c`，macOS arm64、Docker Desktop、内置浏览器。MySQL 8.0 首轮使用仓库已有构建，其余浏览器测试使用本轮基于当前源码的构建。当前提交只改动桌面图标和项目版本号。本轮 SQL Studio 使用独立的后端地址、配置目录和一次性数据库凭据。

## 版本结果

| 引擎版本 | 真实驱动／API | 内置浏览器 |
| --- | --- | --- |
| MySQL 8.0.46 | 驱动通过，真实窗口编排 29 项通过，补充矩阵 11 项通过 | 选区／完整草稿、DDL／DML、复杂查询、长查询、失败停止、取消、历史及已保存页恢复 |
| MySQL 8.4.10 | 驱动通过，真实窗口编排 29 项通过，补充矩阵 11 项通过 | 选区、复杂查询、长查询、取消和重跑 |
| PostgreSQL 16.16 | 驱动通过，真实窗口编排 26 项通过，补充矩阵 11 项通过 | 选区、复杂查询、长查询、DDL、INSERT／UPDATE／DELETE RETURNING、失败历史、取消和重跑 |
| PostgreSQL 17.12 | 驱动通过，真实窗口编排 26 项通过，补充矩阵 11 项通过 | 选区、复杂查询、长查询、取消和重跑、JSON_TABLE |
| MariaDB 10.11.20 | 驱动及补充矩阵 11 项通过，另验证 INSERT RETURNING | 选区、复杂查询、长查询、INSERT RETURNING |
| MariaDB 11.4.13 | 驱动及补充矩阵 11 项通过，另验证 INSERT RETURNING 和 30 秒超时 | 选区、复杂查询、长查询、INSERT RETURNING、取消和重跑 |
| Oracle XE 21.3.0.0.0 | 补充 API 矩阵 11 项通过。仓库 Oracle Go 集成入口固定使用 FREEPDB1 | 选区、复杂查询、长查询、PL/SQL、精确值、运行中切页、取消和重跑 |
| Oracle Free 23.26.4.0.0 | Go 集成通过。补充矩阵首轮 9 项通过，重复列与长文本构造改用 Oracle 写法后两项均通过 | 选区、复杂查询、长查询、PL/SQL、重复列和精确值 |
| GreptimeDB 1.3.0 | 驱动和最终补充矩阵 6 项通过 | USE 切换范围、时序聚合、CTE／JOIN／窗口函数、长查询、TQL |

真实窗口编排通过实际 HTTP 和数据库，使用 React 状态替身。上述 Node 数量含列出的引擎父测试与子测试，每次只启用当前引擎，另一引擎跳过。浏览器证据来自内置浏览器操作和可见的结果、状态与历史，MariaDB RETURNING 和 Oracle 精确值留有本次会话截图。Oracle XE 21 使用本机缓存的 amd64 镜像转译，其余使用 ARM 镜像。

## 长 SQL 与复杂查询

- 九个版本均在浏览器执行含 20,000 个值的谓词查询，SQL 约 109 KB。Oracle 将值拆入每组 1,000 项的 `IN`，句中以 `OR` 相连。八个关系型版本命中 2 行，GreptimeDB 时序夹具命中 3 行。
- 九个版本的 API 均通过约 1 MiB SQL 文本执行。MySQL、MariaDB、PostgreSQL、GreptimeDB 返回字面量长度 1,048,576。Oracle 两版以 350 段字面量逐行求长再汇总，返回 1,050,000。
- 九个版本的 API 均把潜在约 9 MiB 的结果按 `byte-limit` 截断。该阈值验证与长输入分开，通过 `unlimitedRows` 避开行数上限。SQL 窗口编排另外核对了显式行数限制。
- 八个关系型版本复用相同 CTE、JOIN 和 ROW_NUMBER 查询，结果均为 3 行、排名和 6。递归或层级生成 256 项，求和均为 32,896。GreptimeDB 用时序数据另行验证相同算子组合，排序后的分组和为 32.5 与 4。
- 关系型版本保留了大整数 `9007199254740993`、精确小数 `-99.0001`、NULL 和重复列。MySQL 还在浏览器显示了中文分号字符串，MariaDB 的 RETURNING 保留了 `7.2500`。
- 关系型补充矩阵验证了事务回滚、默认只读 API 拒绝 DDL、前序结果保留及失败停止。MariaDB 11.4 的 `SELECT SLEEP(36)` 在 30,036 ms 返回应用超时提示，下一条 SELECT 返回 99。

## 兼容性差异与缺陷复测

- PostgreSQL 的同一条 `JSON_TABLE` 在 17.12 返回 7，16.16 返回 SQLSTATE `42601`。普通 JSONB 取值在两个版本均通过。
- Oracle 23 的重复输出列碰到未限定的 `ORDER BY id` 会报 `ORA-00960`。以表别名限定 `ORDER BY s.id` 后，两代都返回重复列与精确值。Oracle 23 长文本拼接样例报 `ORA-01489`，改为逐行计算并聚合后，约 1 MiB 的 SQL 在两代 Oracle 通过。
- GreptimeDB 的无引号 `id` 和 `category` 在建表时触发保留字错误。时序查询用合法列名复测通过。原生 TQL 对测试中的 Int64 标签返回 `Unsupported tag column type: Int64`，换用字符串标签后返回 8 行，浏览器亦显示 8 行。
- Oracle Free 的 31、36 字符测试凭据在原驱动返回 `ORA-01017`，30 字符可登录。版本 1.6.91 固定到 [go-ora v2 长密码协商补丁](https://github.com/sijms/go-ora/pull/775) 的已校验提交。修复后 30、31、36 字符均通过连接测试，36 字符通过真实查询。Oracle Free 的驱动和 HTTP 集成通过，Oracle XE 21 的连接、大 Unicode CLOB、BLOB、精确 NUMBER 和 DDL 通过 API 复测。
- MySQL 8.0 结果出现后立即刷新曾恢复到前一次保存状态。版本 1.6.91 在执行结束时立即提交结果和草稿，提交后显示最终状态。用内置浏览器连续六次在结果出现后立即刷新，覆盖批次切库、单条查询、Command+Enter 选区和 300 行结果，均恢复本次草稿和结果。工作区测试覆盖提交失败的提示和后续保存成功。

## 自动化与清理

- TypeScript 与 Vite 生产构建成功。Vite 给出既有的分块大小提示。SQL 切分、工作区、结果和导入相关前端单元测试 60 项通过。Go 的 mysql、postgresql、oracle、greptimedb 和 query 包测试通过，mariadb 包由真实集成测试覆盖。
- 临时数据库容器逐个启动，下一容器启动前用本轮标签核验上一个已移除。独立后端连接列表最终为空，测试库、Schema、夹具表、隔离后端及其状态、构建和临时凭据均已清理。测试前已运行的 MySQL 和 Redis 容器继续运行。
- 范围为 SQL 工作台执行。Redis 命令、已取消的 SQL Server 接入、TLS／权限矩阵、Electron 原生交互和跨版本物理迁移未测试。
