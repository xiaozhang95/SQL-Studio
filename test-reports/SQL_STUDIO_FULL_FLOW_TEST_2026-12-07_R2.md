# SQL Studio 全流程回归报告（R2）

- 测试日期：2026-12-07
- 被测版本：前端 `1.10.1`，后端本机 `go run main.go`，网页 `http://127.0.0.1:15173`
- 方式：系统 Chrome 158 无头模式 + CDP（零依赖）做界面与文件 I/O；HTTP API 做多引擎 SQL/兼容性；静态检查与生产构建
- 约束：只测试和记录，**未修改源码，未修复问题**
- 对照：第一轮完整报告见 [SQL_STUDIO_FULL_FLOW_TEST_2026-12-07.md](SQL_STUDIO_FULL_FLOW_TEST_2026-12-07.md)

## 1. 结论

R2 重新执行了静态检查、核心界面、导入/导出/转储、AI、外观，以及 8 类数据库和主要版本兼容性，全部完成。

- 核心界面：复杂 SQL、多语句、失败停止、选区执行、取消、历史全部通过。
- 文件 I/O：CSV 导出、SQL 导入、SQL 导出、数据库结构转储全部生成文件并校验内容。
- ORM 导出：MyBatis-Plus、EF Core、GORM 三份 ZIP 均已解压检查，均包含 4 张基础表并跳过视图；三种框架均用真实依赖编译并连接 MySQL 查询验证。
- AI：SQL 优化、Agent 只读、写入允许、写入拒绝全部通过。
- 数据库：MySQL 8.4/8.0/5.7、PostgreSQL 17/13、MariaDB 11.4/10.11、SQL Server 2025、Oracle Free 23、SQLite、GreptimeDB 1.3、Redis 7.4/6.2 均完成实测。
- 静态检查与生产构建通过；仅保留既有的 2 个 Oxlint 可控告警、构建 chunk 体积告警和 gofmt CRLF 环境现象。
- SQL Server 样例初始化缺陷在 R2 再次复现；其余 R1 已知 UI 观察项未在 R2 重新触发。

## 2. 环境与方法

| 项目 | 值 |
| --- | --- |
| 浏览器 | Chrome 158.0.8127.108，`--headless=new --remote-debugging-port=9223` |
| 自动化 | Node 24 自带 WebSocket 直连 CDP，无 Playwright/Puppeteer |
| 下载目录 | `%TEMP%\sqlstudio-r2-downloads` |
| 前端/后端 | 15173 / 18080，健康检查正常 |
| 测试数据 | 各引擎 Compose 样例；SQLite 仓库样例；不读写“阿里云”业务连接 |

R2 使用无头浏览器完成 UI 与文件 I/O；数据库 SQL/兼容性主要通过受支持 HTTP API 执行，以减少重复 UI 操作；所有引擎容器在测试后删除。

## 3. 静态检查

| 检查 | 结果 |
| --- | --- |
| `pnpm typecheck` | 通过 |
| `npx oxlint`（348 文件，116 规则） | 0 errors，2 warnings |
| `prettier --check .` | 通过 |
| 前端结构/Agent/AI/ORM 测试 | 45/45 通过 |
| `pnpm build` | 通过（1.35s） |
| SCSS 编译 | 通过 |
| `go vet ./...` | 通过 |
| `go test -count=1 ./...` | 通过 |
| `go build ./...` | 通过 |
| `gofmt -l .` | 70 个文件，均为 Windows `core.autocrlf=true` 的 CRLF 工作区差异；Git blob 为 LF，LF 副本 gofmt 干净 |
| Compose 配置（7 个） | 全部通过 `docker compose config --quiet` |

Oxlint 2 个 warning 仍是 ORM 导出中用于过滤控制字符的正则：

- `src/pages/workspace/utils/ormExport/templates/index.ts:24`
- `src/pages/workspace/utils/ormExport/index.ts:23`

生产构建有 5 个 chunk 超过 500 kB 的提示（`resizableTable` 1.45 MB、`swagger` 1.51 MB、`app` 965 kB、`exceljs` 929 kB、agent 334 kB）。这是性能/拆包建议，不影响构建成功；本轮未修改。

## 4. 界面与文件 I/O（无头 Chrome）

| 检查 | 结果 |
| --- | --- |
| 页面加载 | 标题 `SQL Studio`，默认 14px；工作区与对象树正常 |
| 查询范围 | `localhost / sql_studio_demo` |
| 复杂 SQL | CTE + 窗口 + 聚合 + JSON，成功，10 条 |
| 多语句批次 | 4 条语句成功（`语句 4` + 成功）；窄视口下结果页签折叠显示 2 个，未单独断言 3 个页签 |
| 失败停止 | 缺失表报 `Error 1146`，提示“后续 1 条语句未执行” |
| 选区执行 | 选中第二条 `SELECT 'second'`，仅 1 个结果，编辑器文本不变 |
| 取消 | `SLEEP(8)` 运行中取消，显示“执行已取消” |
| 执行历史 | 成功、失败、取消记录可见 |
| CSV 导出 | `query-*.csv` 42 字节，BOM、表头 `a,b,c,d`、中文、NULL 空值正确 |
| SQL 导入 | 隐藏 `input[type=file][accept=".sql"]` 成功载入 `SELECT 42...` |
| SQL 导出 | 禁用 `showSaveFilePicker` 后生成 `.sql` 23 字节，内容 `SELECT 99 AS exported;` |
| 结构转储 | 树搜索数据库 → 右键 → 转储文件 → 仅结构；生成 `sql_studio_demo.sql` 3519 字节，含 `CREATE DATABASE`、`CREATE TABLE` |
| AI 优化 | 点击“优化”显示“优化建议”、优化思路和“应用到编辑器” |
| 外观 | 切到 light/16px/en-US 后界面英文、16px；恢复 dark/14px/zh-CN 生效 |

说明：多语句结果页签为 2 个可见项，是 800px 默认无头视口下的折叠表现；批次本身 4 条语句均成功。R1 在较宽视口下已确认 3 个结果页签。

### 4.1 ORM 导出内容校验

在 `localhost / sql_studio_demo`（4 张基础表 + 1 个视图）上右键数据库，分别导出 MyBatis-Plus、EF Core、GORM，解压后检查：

| 框架 | ZIP 内容 | 校验结果 |
| --- | --- | --- |
| MyBatis-Plus | 4 个实体 + 4 个 Mapper + README（9 文件） | 用 MyBatis-Plus 3.5.7 + MyBatis 3.5.16 真实编译，生成 8 个 class；连 MySQL 执行 `findAll` 返回 1000 行（首行 id=1、balance=100.50、created_at/notes 正确），`BaseMapper.selectById(1)` 返回 id/balance/email；`@TableName`/`@TableId`/`@TableField` 生效 |
| EF Core | 4 个模型 + `SqlStudioDbContext.cs` + README（6 文件） | 引用 EF Core 8.0.22 + Pomelo 8.0.3，编译 **0 错误、0 警告**；连 MySQL 实际查询：customers=2（首行“演示客户 张三”、100.50、日期、notes）、orders total=293.23、order_items qty=2/subtotal=41.72、products price=11.27 |
| GORM | 4 个模型 + README（5 文件） | 用 GORM v1.31.2 + MySQL driver 真实编译；连 MySQL 实际查询：customers=2（首行“演示客户 张三”、100.50）、orders total=293.23、order_items subtotal=41.72、products price=11.27；`gofmt -l` 无输出 |

三份 ZIP 均只包含 4 张基础表，视图未生成；README 均说明主键顺序、CRUD、连接与迁移边界，未包含数据或凭据。

验证产物位于临时目录：`%TEMP%\orm-mybatis-check`、`%TEMP%\orm-ef-run`、`%TEMP%\orm-gorm-check`。EF 验证项目使用 Pomelo 8.0.3，NuGet 对其传递依赖 MySqlConnector 2.3.5 报 NU1902 安全告警；这是验证项目的 provider 版本，不是 SQL Studio 源码依赖。

## 5. AI

| 场景 | 结果 |
| --- | --- |
| SQL 优化 | 成功返回优化 SQL、思路与“应用到编辑器” |
| Agent 只读 | 工具链 `list_connections → list_databases → use_database → describe_table → query_readonly`；返回 customers 的 `1000/999` 两行 |
| Agent 写入允许 | `write_confirmation` 展示连接/库/对象/完整 INSERT；允许后插入 1 行并回查成功 |
| Agent 写入拒绝 | 拒绝后 `stopped`，`id=100` 行不存在；`id=99` 行存在 |
| 写入对象 | `zz_r2_agent`（临时表），测试后已删除 |

## 6. 数据库与版本兼容

| 引擎/版本 | SQL 覆盖 | 结果 |
| --- | --- | --- |
| MySQL 8.4.10 | 递归 CTE、窗口、`JSON_TABLE`、`LATERAL`、聚合 | 30 行，8 列 |
| MySQL 8.0.46 | 同上 | 30 行，8 列，结果与 8.4 一致 |
| MySQL 5.7.44 | 8.0 专有 `WITH RECURSIVE` | 预期失败：`Error 1064 near 'RECUR...'` |
| MySQL 5.7.44 | 派生表、`GROUP_CONCAT`、JSON、CASE、HAVING | 5 行，8 列 |
| PostgreSQL 17 | 递归 CTE、`jsonb_agg`/`jsonb_object_agg`、窗口、GROUPING SETS、FILTER、有序集聚合 | 10 行，9 列 |
| PostgreSQL 13 | 同一复杂查询 | 10 行，9 列 |
| PostgreSQL 17 | `json_query(... RETURNING int)` | 成功，1 行 |
| PostgreSQL 13 | 同上 | 预期失败：`syntax error at or near "RETURNING"` |
| MariaDB 11.4 | CTE、窗口、`JSON_VALUE` | 10 行，7 列 |
| MariaDB 10.11 | 同上 | 10 行，7 列 |
| MariaDB 11.4/10.11 | `INSERT ... RETURNING` + 5 条批次 | 5 条语句、0 错误，RETURNING/SELECT 各 2 行 |
| SQL Server 2025 | 8 个 GO 批次：DDL/DML、CTE、窗口、PIVOT、MERGE、TRY/CATCH、#临时表、FOR JSON | 8 条语句、0 错误、5 个查询结果；测试库 `DB_ID` 清理为 null |
| Oracle Free 23.26.4 | CTE、窗口、`FETCH FIRST`、JSON | 10 行，6 列 |
| Oracle Free 23.26.4 | `WITH FUNCTION` | 成功：`v:42, 1` |
| Oracle Free 23.26.4 | PL/SQL 块 | affectedRows=1 |
| Oracle Free 23.26.4 | 监控 | 4 表/1 视图/15 索引/0 无效对象 |
| SQLite 3.x | CTE、窗口、json1、STRICT、RETURNING | 复杂查询 3 行；批次 5 条语句、0 错误，RETURNING/SELECT 各 2 行 |
| GreptimeDB 1.3.0 | 聚合、窗口、SQL | 聚合 2 行、窗口 8 行 |
| GreptimeDB 1.3.0 | TQL（RFC3339） | 16 行 |
| GreptimeDB 1.3.0 | 错误时间戳 TQL | 预期失败：`Failed to parse timestamp ... premature end of input` |
| Redis 7.4 / 6.2 | 键扫描、键详情、GET、DBSIZE、监控、发布订阅 | 7.4/6.2 各 9 键；GET 返回中文值；7.4 收到 `hello-r2`；监控正常 |

## 7. 已知问题状态（均未修复）

| 问题 | R2 状态 |
| --- | --- |
| SQL Server 样例初始化失败（QUOTED_IDENTIFIER） | **再次复现**：`CREATE TABLE failed ... QUOTED_IDENTIFIER`，容器数据未初始化；应用连接与自建测试库 T-SQL 正常 |
| AI 编辑弹框 Key 刷新后仍显示旧“无效”提示 | R2 未重新触发设置编辑弹框，沿用 R1 记录 |
| Redis 键详情字节数保存后未刷新 | R2 未修改键值，沿用 R1 记录 |
| 对象树搜索部分数据库不可见 | R2 用搜索定位 `sql_studio_demo` 成功，未复现；可能受虚拟滚动/视口影响 |
| 失效页签显示原始错误 | R2 未重新触发表重命名/删除，沿用 R1 记录 |
| 内置浏览器转储文件选择器阻塞 | 仍存在；无头 Chrome + `showSaveFilePicker=undefined` 已验证兼容下载分支 |
| 前端构建 chunk 体积告警 | 新增记录：5 个 chunk >500 kB，构建仍成功 |

## 8. 清理与状态

- 本轮启动的 MySQL（8.4/8.0/5.7）、PostgreSQL（17/13）、MariaDB（11.4/10.11）、SQL Server 2025、Oracle Free 23、GreptimeDB、Redis（7.4/6.2）容器与数据卷已删除；`docker ps -a` 无测试容器。
- 临时连接（MySQL 5.7、PostgreSQL 13、SQL Server、SQLite、MySQL 5.7 R2 等）已删除，连接列表恢复为用户原有 13 个。
- Agent 测试复用了已有“新建会话”空会话并在结束后删除；未删除有内容的用户会话。
- 临时表 `zz_r2_agent`、`zz_r2_rt`、`zz_r2_sqlite_rt`、SQL Server 测试库均已删除。
- 无头 Chrome 已停止，临时 profile 已删除；下载文件保留在 `%TEMP%\sqlstudio-r2-downloads`（结构转储 `sql_studio_demo.sql`）。
- 外观已恢复 dark/14px/zh-CN；磁盘剩余约 57 GiB。旧测试项目遗留数据卷约 22 GiB 未清理。
- 工作区“查询 2”等测试页签保留；无头测试曾将其中草稿切换为导入测试 SQL。

## 9. 未覆盖项

- R2 未重复 R1 的同步、数据网格增删改、表设计器、表重命名、DDL 页、ORM 导出、MySQL/PostgreSQL/MariaDB/SQL Server 监控页；这些以 R1 结果为准。
- SQL Server 2019/2022、Oracle XE 21c、PostgreSQL 16 未启动；MySQL 8.4/8.0 的 `LATERAL` 本次随复杂查询覆盖，MySQL 5.7 未覆盖 JSON_TABLE。
- Excel/JSON 导出文件未解析；ORM 写入类 CRUD 未对数据库执行（避免修改样例数据），三种框架的读取映射均已真实编译并查询验证；原生 `showSaveFilePicker` 对话框未自动化（需 headed Chrome/Electron）。
- TLS/SSL、错误凭据、30 秒超时、8 MiB 结果预算、大结果、Redis 哨兵/集群、Electron 桌面端、macOS 快捷键未覆盖。
- 前端构建 chunk 告警未做拆包优化。
