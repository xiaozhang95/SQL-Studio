# SQL Studio 全流程测试报告

- 测试日期：2026-12-07
- 被测版本：前端 `1.10.1`，后端本机 `go run main.go`，网页 `http://127.0.0.1:15173`
- 测试方式：内置浏览器（in-app Browser）实际操作 + 受支持 HTTP API 补充 + 静态检查
- 约束：按要求只测试和记录，**未修改任何源码，也未修复下述问题**

## 1. 结论摘要

本轮覆盖工作区、连接管理、对象树、SQL 编辑/执行/结果/历史、表数据编辑、DDL、表设计、重命名、ORM 导出、转储入口、监控、同步、AI 补全/优化/Agent、Redis 键与命令行、主题/语言/字号，以及 MySQL、MariaDB、PostgreSQL、SQL Server、Oracle、SQLite、GreptimeDB、Redis 八类引擎。

- 核心功能整体可用：连接、查询、多语句、选区执行、失败停止、取消、历史、数据编辑、DDL、表设计、重命名、同步、监控、AI、Redis 均通过。
- SQL 版本兼容性符合各数据库实际能力，预期失败用例均得到明确错误，而非静默成功。
- 发现 **1 个测试环境配置缺陷**（SQL Server 样例初始化失败）和若干低优先级 UI/交互观察项，详见第 7 节。
- 静态检查全部通过（TypeScript、Oxlint、Prettier、前端结构测试、SCSS 编译、Go vet/build/test、Compose 配置、Electron 语法）。
- 本轮创建的容器、数据卷和临时连接均已清理；磁盘剩余约 62 GiB。
- 补充：使用系统 Chrome 158 无头模式 + CDP 零依赖脚本，已实测 SQL 导入、结果 CSV 导出、SQL 导出和数据库结构转储落盘，文件内容校验通过。

## 2. 环境与方法

| 项目 | 值 |
| --- | --- |
| 操作系统 | Windows 10.0.26200 x64 |
| Node / pnpm / Go | v24.19.0 / 12.5.1 / go1.26.0 |
| Docker | 29.9.2 |
| 前端 | Vite dev server，已有进程运行于 15173 |
| 后端 | 已有 `main.exe` 运行于 18080，健康检查 `{"status":"ok"}` |
| 状态目录 | `%USERPROFILE%\.sql-studio-dev\state`（未切换隔离目录，未触碰“阿里云”业务连接） |
| 测试数据 | 各引擎 Docker Compose 样例；SQLite 仓库样例文件；不读取或修改“阿里云”连接 |

说明：内置浏览器在中段失去可见画面（`visibilityState=hidden`），截图不可用后继续使用 DOM/AX 结构检查、真实键盘事件和 API 完成验证；这属于测试宿主环境限制，不是应用缺陷。

## 3. 功能完整性验证

| 功能 | 结果 | 证据/说明 |
| --- | --- | --- |
| 工作区恢复 | 通过 | 刷新后恢复页签、草稿、结果快照；未自动执行 SQL |
| 对象树展开/刷新 | 通过 | MySQL 8.4 展开库表字段/索引/外键；右键“刷新”后新表出现 |
| 连接失败提示与重试 | 通过 | 容器删除后树内显示 `connectex ... refused` 和“重试连接” |
| 新建连接 | 通过 | 通过界面创建 MySQL 5.7（33306），测试显示“连接成功：5.7.44”，保存成功 |
| 查询执行 | 通过 | 复杂 SQL、聚合、JSON、窗口函数正常返回 |
| 多语句批次 | 通过 | 4 条语句依次成功；同会话 `SET @x` 生效，`computed=42` |
| 失败停止 | 通过 | 第 2 条不存在表报 1146，界面提示“后续 1 条语句未执行” |
| 取消执行 | 通过 | `SLEEP(8)` 运行中取消，显示“执行已取消 3492 ms”，后续语句未执行，运行锁释放 |
| 选区执行 | 通过 | 仅执行选中的第二条 SQL，编辑器文本不变 |
| 执行历史 | 通过 | 成功/失败/取消逐条记录，SQL 与状态正确 |
| 结果页签/重跑/导出入口 | 通过 | 多结果页签、重新执行；导出对话框含 CSV/Excel/JSON 与范围选项 |
| 表数据新增/编辑/保存 | 通过 | 新增 `gamma`、修改 `12.34→13.34`、删除行均成功 |
| 表数据预览 | 通过 | MySQL/PostgreSQL 均返回 1000 条只读预览 |
| 查看 DDL | 通过 | 返回完整 `CREATE TABLE`（含新增字段） |
| 表设计器 | 通过 | 添加 `memo2 varchar(255)` 并保存，`SHOW COLUMNS` 已确认 |
| 重命名表 | 通过 | `zz_ui_edit` → `zz_ui_edit_r`，树同步更新 |
| ORM 导出 | 通过（R2 补测） | 三份 ZIP 已解压；MyBatis-Plus、EF Core、GORM 均用真实依赖编译并连接 MySQL 查询验证（详见 R2 报告 4.1） |
| 转储文件 | 部分通过 | 对话框、对象范围、进度字段正常；内置浏览器文件选择器阻塞，文件未落盘校验 |
| 监控 | 通过 | MySQL、PostgreSQL、Redis、GreptimeDB、Oracle 指标和趋势正常 |
| 同步数据库 | 通过 | MySQL 8.4 → 8.0 检查通过，新建目标库并同步 5 表；行数 1000/5000/15000/100 一致，跳过 1 视图 |
| AI 模型配置 | 部分通过 | 模型发现、切换默认模型可用；编辑弹框出现“Key 无效”提示未清理（见 7.2） |
| AI SQL 补全 | 通过 | `/api/ai/assist` 返回 ` BY category` |
| AI SQL 优化 | 通过 | 界面弹框显示原 SQL、优化 SQL、思路和“应用到编辑器” |
| AI Agent 只读 | 通过 | 5 个工具调用后返回 `1000/999/998` 三行，表格结构正确 |
| AI Agent 写入确认 | 通过 | 允许后插入 1 行并回查；拒绝后 `stopped`，目标行不存在 |
| Agent 页面 | 通过 | 会话恢复、流式回答、思考与执行 5 项步骤、结果表正常 |
| Redis 键浏览/详情/编辑 | 通过 | 8 个键分组展示；修改 TTL=60s 和值后 Redis 实际生效 |
| Redis 命令行 | 通过 | `DBSIZE` 返回 8；历史/补全输入框正常 |
| Redis 发布订阅 | 通过 | 订阅 `test:channel` 后收到 `hello-sub` |
| 主题/字号/语言 | 通过 | 切换 light/16px/en-US 后界面变为英文、16px；恢复 dark/14px/zh-CN 生效 |
| 关闭连接/删除连接 | 部分验证 | 删除临时连接接口 200；未对已有业务连接做删除操作 |

## 4. 复杂 SQL 与版本兼容性

共执行 60+ 条 SQL、批次语句和 Redis 命令（含预期失败用例）。关键矩阵如下。

| 引擎/版本 | 覆盖语法 | 结果 |
| --- | --- | --- |
| MySQL 8.4.10 | 递归 CTE、窗口函数、`JSON_EXTRACT`/`->>`、多表聚合、CASE、LIMIT | 成功，10 行，约 267 ms |
| MySQL 8.0.46 | CTE、`ROW_NUMBER`、`JSON_TABLE`、`LATERAL`、JSON、聚合 | 成功，30 行 |
| MySQL 5.7.44 | 8.0 专有 `WITH RECURSIVE` | 预期失败：`Error 1064 ... near 'RECURSIVE'` |
| MySQL 5.7.44 | 派生表、`GROUP_CONCAT`、`JSON_EXTRACT`、`CAST`、CASE、HAVING | 成功，5 行；`only_full_group_by` 错误被正确展示 |
| PostgreSQL 17 | 递归 CTE、`jsonb_agg`/`jsonb_object_agg`、窗口、`GROUPING SETS`、`FILTER`、`STRING_AGG`、有序集聚合 | 成功，10 行；`json_query(... RETURNING int)` 成功 |
| PostgreSQL 13 | 同一复杂查询 | 成功，10 行 |
| PostgreSQL 13 | `json_query`（PG 17 新增） | 预期失败：函数不存在 |
| MariaDB 11.4 / 10.11 | CTE、窗口、`JSON_VALUE` | 均成功，10 行 |
| MariaDB 11.4 / 10.11 | `INSERT ... RETURNING` + 多语句批次 | 均成功，2 个结果集（RETURNING 2 行） |
| SQL Server 2025 | `GO` 批次、DDL/DML、CTE、窗口、`PIVOT`、`MERGE`、`TRY/CATCH`、`#临时表`、`FOR JSON` | 成功，5 个结果集，错误 0；测试库已删除 |
| Oracle Free 23.26.4 | CTE、窗口、`FETCH FIRST`、JSON | 成功，10 行，约 499 ms |
| Oracle Free 23.26.4 | `WITH FUNCTION` + PL/SQL 块（显式写入路径） | 成功：`v:42, 1`；PL/SQL 返回 affectedRows=1 |
| SQLite 3.x | 递归 CTE、窗口、`json_group_array`、`json_extract`、`json_valid` | 成功，3 行 |
| SQLite 3.x | STRICT 表 + `RETURNING` + 多语句批次 | 成功，2 个结果集 |
| GreptimeDB 1.3.0 | 聚合、窗口函数、SQL 批次 | 成功，2 个结果集，第二个 8 行 |
| GreptimeDB 1.3.0 | TQL（RFC3339 时间范围，`avg by`） | 成功，16 行 |
| Redis 7.4 / 6.2 | `GET`、`SCAN`、`DBSIZE`、发布订阅、键编辑、监控 | 均通过 |

预期失败但被正确处理的数据库限制（不计为应用缺陷）：

- MySQL 5.7：不支持 CTE/窗口函数；`only_full_group_by` 拒绝非聚合列。
- PostgreSQL：`PERCENTILE_CONT ... OVER ()` 不支持有序集聚合窗口；`ROUND(double precision, int)` 需先转 numeric。
- SQL Server：样例库初始化失败（环境配置问题，见 7.1）。

## 5. 代码规范静态检查

| 检查 | 结果 |
| --- | --- |
| `pnpm typecheck`（tsc -b） | 通过 |
| `npx oxlint`（348 文件，116 规则） | 0 errors，2 warnings |
| `prettier --check .` | 通过，所有文件符合格式 |
| 前端结构/Agent/AI/ORM 测试（45 项） | 全部通过 |
| SCSS 编译（`sass app.scss`） | 通过 |
| `gofmt -l .` | 列出 70 个文件；经核对为 Windows `core.autocrlf=true` 导致工作区 CRLF，Git blob 为 LF，LF 副本 gofmt 无差异 |
| `go vet ./...` | 通过 |
| `go test -count=1 ./...` | 通过 |
| `go build ./...` | 通过 |
| Compose 配置（7 个文件） | `docker compose config --quiet` 全部通过 |
| Electron JS 语法 | `node --check` 通过 |
| 颜色令牌抽查 | `src` 内未发现主题目录和 `app.scss` 之外的硬编码十六进制颜色 |
| 单一主操作抽查 | 工作台运行、连接/设置保存、AI 发送、同步当前步骤各 1 个 primary；`databaseSync/index.tsx` 有 2 个 primary，但分属“同步检查/开始同步”两个顺序步骤，未同时出现 |
| 表单布局抽查 | 新建/编辑连接、模型、表设计均为左标签右控件；尺寸、圆角、边框使用主题令牌 |

Oxlint 2 个 warning 均为有意的控制字符过滤正则，位于：

- `sql-studio-frontend/src/pages/workspace/utils/ormExport/templates/index.ts:24`
- `sql-studio-frontend/src/pages/workspace/utils/ormExport/index.ts:23`

若团队希望零 warning，可在对应表达式上按规则局部禁用并注明原因；本轮未修改。

## 6. 清理与状态变更

已清理：

- 本轮启动的 MySQL（8.4/8.0/5.7）、PostgreSQL（17/13）、MariaDB（11.4/10.11）、Redis（7.4/6.2）、SQL Server 2025、Oracle Free 23、GreptimeDB 1.3 容器及对应数据卷；`docker ps -a` 无本轮测试容器。
- 临时连接：MySQL 5.7、PostgreSQL 13、SQL Server 2025、SQLite 测试连接已通过 API 删除。
- 本轮创建的 2 个 Agent 测试会话已删除。
- SQLite 批次的 `zz_sqlite_rt`、SQL Server 的 `zz_sqlserver_test`、MySQL 临时表均在测试内删除。
- 外观已恢复 `dark / standard / zh-CN`；字号实测 14px。

保留/说明：

- 用户原有连接（包括“阿里云”、localhost、各 Docker 测试连接）未删除；Docker 测试连接指向的容器已停止/删除，需要时重新启动 Compose 即可。
- 旧测试项目遗留数据卷 107 个、约 22.26 GiB 可回收，属于本轮之前已存在的数据，**未清理**。
- 默认 DeepSeek 模型已写入用户提供的测试 Key（原 Key 经测试无效）。报告不记录 Key 明文。
- 工作区保留本轮产生的测试页签（查询 2、zz_ui_edit 等）；未主动删除用户页签。
- 仓库源码无改动（`git status` 为空）；本报告是唯一新增文件。

## 7. 问题与风险（未修复）

### 7.1 SQL Server 样例初始化失败（高，测试环境缺陷）

- 现象：`docker compose -f sql/sqlserver/docker-compose.yml up -d --wait sqlserver` 最终容器 `unhealthy`；初始化钩子退出 1。
- 错误：`CREATE TABLE failed because the following SET options have incorrect settings: 'QUOTED_IDENTIFIER'.`
- 影响：`sql_studio_demo` 库存在但样例表/视图未创建，SQL Server 回归样例不可用；SQL Server 引擎本身可用。
- 根因：`sql/sqlserver/initialize.sh` 使用 `sqlcmd -i init.sql`，未设置 `QUOTED_IDENTIFIER ON`，也未使用 `sqlcmd -I`；`init.sql` 中 `order_items.subtotal` 为 PERSISTED 计算列，创建时要求该选项为 ON。
- 验证：手动创建 SQL Server 连接 `sa/11433 -> master` 后，SQL 窗口执行自建 CTE/窗口/PIVOT/MERGE/临时表/JSON 批次成功，说明连接和查询链路正常，问题集中在样例初始化脚本。
- 建议：在 `initialize.sh` 的 sqlcmd 调用加 `-I`，或在 `init.sql` 开头显式 `SET QUOTED_IDENTIFIER ON;` 并补充初始化回归。

### 7.2 AI 模型编辑弹框：Key 刷新成功后仍显示“Key 无效”（中/低，UI 状态）

- 复现：系统设置 → 模型配置 → 编辑 `deepseek-flash` → 输入有效 Key → 点击“刷新模型列表”。
- 观察：模型列表成功加载、模型名更新、`应用` 按钮可用，但同一弹框仍显示旧文案“DeepSeek Key 无效，请重新配置”。
- 影响：误导用户以为 Key 仍无效；实际保存后 API 补全/优化/Agent 均可用。
- 说明：通过配置接口写入 Key 后，`/api/ai/assist` 连续成功，确认不是 Key 或后端问题。

### 7.3 Redis 键详情字节数未随保存刷新（低，展示一致性）

- 复现：键详情打开 `sqlstudio:demo:greeting`（24 字节）→ 修改值为更长文本并保存 → TTL 从永久变为 60 秒，但“字节数”仍显示 24。
- 影响：仅展示值滞后；Redis 实际值已更新（`redis-cli GET` 确认）。点击“刷新键详情”后应恢复，但本轮未复测刷新后的显示。
- 代码位置：`sql-studio-frontend/src/pages/workspace/components/redisQuery/components/keyEditor/index.tsx:73` 使用 `detail.size`。

### 7.4 对象树搜索时部分数据库不显示（低，待产品确认）

- 现象：搜索 `13306` 时连接可见，但 `sql_studio_demo` 不在树中，只显示系统库；清空搜索后恢复。搜索表名 `zz_ui_edit` 不展示表节点。
- 判断：可能是搜索仅匹配连接/库名、叠加虚拟滚动裁剪导致；与“按表名搜索”的预期可能不一致。未稳定复现为确定性缺陷，建议产品确认搜索范围与提示。

### 7.5 失效页签恢复后显示原始数据库错误（低，UX）

- 现象：表重命名/容器删除后刷新页面，旧数据/DDL 页签恢复时显示 `Error 1146 ... doesn't exist` 或 400 错误。
- 判断：范围失效本身合理（恢复不自动执行 SQL），但直接把后端原文展示给用户，缺少“对象已不存在/请关闭页签”的引导。

### 7.6 内置浏览器文件选择器阻塞转储（环境限制，已用无头补测）

- 现象：表右键 → 转储文件 → 仅结构，弹框停在“准备导出”，等待 10s 无进度；取消按钮未立即关闭。
- 判断：转储使用 File System Access API/文件选择器，内置浏览器不支持该交互；不能据此判定应用转储失败。
- 补充：无头 Chrome 中设置 `window.showSaveFilePicker = undefined` 强制走兼容下载分支后，数据库“仅结构”转储成功生成 `sql_studio_demo.sql`（3519 字节），包含 `CREATE DATABASE`、`CREATE TABLE customers` 等结构；说明转储链路本身正常。

### 7.7 预期错误与控制台噪音（非缺陷）

- 未配置有效 AI Key 前，`/api/ai/assist`、`/api/ai/models` 返回 400；配置后恢复。
- 容器删除后，树/旧页签继续请求旧连接，出现 `session` 400、DDL 400；属于失效范围，不是接口异常。
- MySQL 5.7、PostgreSQL 的语法/聚合限制错误均被正确识别并展示。

## 8. 未覆盖项

- SQL Server 2019/2022（未拉取镜像）；Oracle XE 21c；PostgreSQL 16（连接存在但未启动）；MySQL 8.4 的 `LATERAL` 未单独验证（8.0 已验证）。
- Excel/JSON 实际下载文件（CSV、SQL 导入/导出、结构转储和 ORM ZIP 已在 R2 通过无头 Chrome 校验；Excel/JSON 未做文件解析）。
- TLS/SSL、证书校验、错误凭据、30 秒超时、8 MiB 结果预算、超大结果、取消后已提交写入保留的细粒度验证。
- PostgreSQL/Oracle 数据网格编辑、Schema 新建/重命名/删除、连接分组 CRUD、Redis 哨兵/集群/TTL 过期/二进制键。
- Electron 桌面端、macOS 快捷键、未读通知、自动更新。
- AI 非 DeepSeek 供应商；Agent 对 PostgreSQL/Oracle/GreptimeDB 的数据库工具；SQL Server 监控/同步/Agent（文档声明暂未接入）。
- 本轮内置浏览器中段不可见，亮色主题未截图留证，仅通过 DOM/计算样式与外观配置验证。

## 9. 建议优先级

1. 修复 SQL Server 样例初始化（`QUOTED_IDENTIFIER`），并加入 `--wait` 健康检查回归。
2. 清理 AI 编辑弹框在 Key 刷新成功后的旧错误提示。
3. 保存 Redis 键值后同步刷新详情元数据（至少刷新字节数）。
4. 明确对象树搜索范围；对失效页签显示可操作的关闭/重试引导。
5. 如需覆盖 SQL Server 多版本，建议在 CI 或本机按需拉取 2022/2019 镜像并复用同一套 T-SQL 脚本。

## 10. 补充验证：无头 Chrome（CDP）

使用本机已安装的 Chrome 158（`--headless=new --remote-debugging-port=9222`）+ Node 24 自带 WebSocket 直接调用 CDP，无需 Playwright/Puppeteer，也未修改应用代码。下载目录固定到临时目录，文件写入后由 Node 读取校验。

| 验证项 | 方法 | 结果 |
| --- | --- | --- |
| 结果导出 CSV | 查询 `SELECT 1 AS a, '中文' AS b, NULL AS c, 3.14 AS d` → 导出查询结果 → CSV | 生成 `query-*.csv`（42 字节）；UTF-8 BOM、表头 `a,b,c,d`、中文 `中文`、NULL 为空列均正确 |
| SQL 导入 | 通过 CDP `DOM.setFileInputFiles` 选择隐藏的 `input[type=file][accept=".sql"]` | 编辑器载入 `SELECT 42 AS answer, '导入测试' AS label;`，内容与文件一致 |
| SQL 导出 | 设置 `window.showSaveFilePicker = undefined` 后点击工具栏“导出” | 生成 `.sql` 文件（46 字节），内容与编辑器一致 |
| 结构转储 | 对象树搜索 `sql_studio_demo` → 右键 → 转储文件 → 仅结构；同样禁用 picker | 生成 `sql_studio_demo.sql`（3519 字节），含 `CREATE DATABASE`、`CREATE TABLE customers` 等，结构完整 |

关键结论：

- 无头浏览器完全适合导入/导出/转储回归，且比内置浏览器更可控：可指定下载目录、直接设置文件输入、等待并解析落盘文件。
- `showSaveFilePicker` 是唯一需要处理的点：无头环境无法操作原生保存对话框，将其置空即可验证项目已有的兼容下载分支；原生保存对话框本身仍需 headed Chrome/Electron 人工验证。
- 可用 Playwright（`channel: 'chrome'` 或 `'msedge'`）+ `acceptDownloads`/`download.saveAs()`/`setInputFiles()` 将上述流程做成可重复脚本；本机 Chrome/Edge 已安装，不需要下载额外浏览器。
- 本轮无头脚本和下载文件位于临时目录（`%TEMP%\sqlstudio-downloads`），未写入仓库；无头 Chrome 进程在验证后关闭。
