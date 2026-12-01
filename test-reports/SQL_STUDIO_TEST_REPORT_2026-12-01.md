# SQL Studio 功能与复杂 SQL 回归

2026-12-01 · macOS arm64 · 初测 `556a165` / 1.6.74 · 修复复测 1.6.75

## 结果

内置浏览器访问独立 Go 服务提供的生产构建，走查了工作台、连接、对象与数据管理、Redis 工具、监控、同步、AI 和设置。**6 种引擎、11 个 Docker 实例的主接口矩阵通过 183 项断言**。其中九个非 Oracle 实例使用初测 Go 后端，两个 Oracle 实例在修复后的 Go 后端复测。前端修复在 1.6.75 浏览器构建中复测。浏览器功能下方逐项附图。接口断言、浏览器操作和测试运行器计数各自独立。

## 修复与复测

| 缺陷 | 起因与影响 | 修复后验证 |
| --- | --- | --- |
| MySQL / MariaDB 合法 SQL 被误报引号未闭合 | 工作台切分器识别了 `NO_BACKSLASH_ESCAPES`，但启用 `ANSI_QUOTES` 后仍以字符串规则处理双引号标识符中的反斜线。合法脚本在发送前被拒绝。同一语句列表经批次接口可执行。 [修复前](2026-12-01-screenshots/mysql-ansi-before.jpg) | 跟踪脚本内独立的字面量 SQL mode 设置，启用 `ANSI_QUOTES` 或 `ANSI` 后按标识符处理双引号，并保留单引号字符串原有的转义规则。四个版本均显示列 `trail\` 的结果 17 和下一条查询的结果页。 [MySQL 8.4](2026-12-01-screenshots/mysql84-ansi-fixed.jpg) · [MySQL 8.0](2026-12-01-screenshots/mysql80-ansi-fixed.jpg) · [MariaDB 11.4](2026-12-01-screenshots/mariadb114-ansi-fixed.jpg) · [MariaDB 10.11](2026-12-01-screenshots/mariadb1011-ansi-fixed.jpg) |
| Oracle 内联 PL/SQL 查询无法执行 | `WITH FUNCTION` 的声明内含分号，浏览器切分器会把它拆开。即使将完整 SQL 直接提交，旧 Go 接口也会返回「Oracle 请求每次只能执行一条 SQL 或一个 PL/SQL 块」。 | 编辑器把声明和查询一起发给数据库，混合脚本使用独立一行的斜杠划分。两版都返回 12，后续 SELECT 返回 23。省略 `allowWrite` 的 Oracle XE 接口仍拒绝内联 PL/SQL。 [Free 23](2026-12-01-screenshots/oracle23-inline-fixed.jpg) · [XE 21](2026-12-01-screenshots/oracle21-inline-fixed.jpg) · [后续查询](2026-12-01-screenshots/oracle23-batch-continuation.jpg) |
| CSV 改写纯负数 | 下载的 CSV 将数据库返回的 `-12345.1234` 写成 `'-12345.1234`，下游按文本解析时值不同。 | 保留合法带符号数值，继续为公式样式的文本加保护前缀。下载复测得到 `"-12345.1234","'-text","9007199254740993"`。 [导出入口](2026-12-01-screenshots/result-export-fixed.jpg) · [下载原文](2026-12-01-screenshots/csv-export-verified.csv) |
| 修正草稿后仍显示上次切分错误 | 解析失败写入全局操作错误，成功执行后旧提示还在，切到其他查询时也可见。 | 解析错误归属发起页，重新开始执行后自动清除。先输入未闭合字符串触发，再原地运行一条成功查询。 [解析失败](2026-12-01-screenshots/parse-error-current.jpg) · [成功后清除](2026-12-01-screenshots/parse-error-cleared.jpg) |
| 连接失败原因在折叠树中不可见 | 从 SQL 或 Redis 查询工具选择不可用连接时，错误详情依赖对象树展开状态或图标的可访问说明。 | SQL 和 Redis 查询工具复用页面错误通栏。关闭本轮 Oracle 兼容实例后，从查询页选择它时，通栏显示具体拨号错误。启动容器后同一连接可执行。 [初测折叠树表现](2026-12-01-screenshots/sql-mysql80-initial-error.jpg) · [修复后原因可见](2026-12-01-screenshots/connection-error-fixed.jpg) |

最小 MySQL / MariaDB 复现脚本

```sql
SET SESSION sql_mode='ANSI_QUOTES';
SELECT 17 AS "trail\";
SELECT 23 AS next_value;
```

最小 Oracle 复现脚本

```sql
WITH FUNCTION qa_double(x NUMBER) RETURN NUMBER IS
BEGIN
  RETURN 2*x;
END;
SELECT qa_double(6) AS answer FROM dual
/
SELECT 23 AS next_value FROM dual;
```

## 内置浏览器功能检查

| 功能 | 观察结果 | 截图 |
| --- | --- | --- |
| 首次启动 | 独立状态显示空工作台，可新建连接或查询 | [空工作台](2026-12-01-screenshots/01-workspace.jpg) |
| 连接配置 | 六种类型表单切换，核对端口、字段排列、维护库和 Redis 连接模式 | [MySQL](2026-12-01-screenshots/connection-mysql.jpg) · [MariaDB](2026-12-01-screenshots/connection-mariadb.jpg) · [PostgreSQL](2026-12-01-screenshots/connection-postgresql.jpg) · [Oracle](2026-12-01-screenshots/connection-oracle.jpg) · [GreptimeDB](2026-12-01-screenshots/connection-greptimedb.jpg) · [Redis](2026-12-01-screenshots/connection-redis.jpg) |
| SSL 设置 | SSL 标签可打开，核对字段布局 | [SSL 设置](2026-12-01-screenshots/connection-ssl.jpg) |
| 连通性、保存及搜索 | 表单实际测试 Redis 7.4.12，保存后对象树可按名称找到 | [测试成功](2026-12-01-screenshots/connection-verification.jpg) · [保存及搜索](2026-12-01-screenshots/connection-save-search.jpg) |
| 对象树和表菜单 | 展开同步后的库和表，显示字段、索引和外键分类。右键显示对应操作 | [对象树](2026-12-01-screenshots/object-tree.jpg) · [表菜单](2026-12-01-screenshots/object-menu.jpg) |
| 表数据和筛选 | 双击表读取三行，按「样例」筛选得到一行，清空恢复三行 | [数据](2026-12-01-screenshots/object-table-data.jpg) · [筛选](2026-12-01-screenshots/object-table-filter.jpg) |
| 表数据新增和更新 | 在同步目标表新增 ID 120101，保存后为四行。双击修改 label 并保存，回读为「网格已更新」 | [新增草稿](2026-12-01-screenshots/object-grid-draft.jpg) · [新增回读](2026-12-01-screenshots/object-grid-saved.jpg) · [更新回读](2026-12-01-screenshots/object-grid-updated.jpg) |
| 表结构、DDL、设计 | 查看字段结构及 CREATE TABLE，打开设计器并验证现有字段表单可见 | [结构](2026-12-01-screenshots/object-structure.jpg) · [DDL](2026-12-01-screenshots/object-ddl.jpg) · [设计器](2026-12-01-screenshots/object-design.jpg) |
| SQL 选区和快捷键 | MySQL 8.4 与 PostgreSQL 17 先用键盘选第一行，再按 Command+Enter，仅出现结果 11，三行草稿保留 | [MySQL](2026-12-01-screenshots/mysql-selected-shortcut.jpg) · [PostgreSQL](2026-12-01-screenshots/pg17-selected-shortcut.jpg) |
| SQL 执行失败 | MySQL 查询临时库中不存在的表，第二条返回 1146，第一组结果保留，第三条未执行 | [失败回执](2026-12-01-screenshots/mysql-failure-stops.jpg) |
| SQL 取消和历史 | MySQL 第一条返回后取消休眠语句，结果及历史保留取消状态。随后成功重跑 | [取消](2026-12-01-screenshots/mysql-cancel-stops.jpg) · [取消历史](2026-12-01-screenshots/mysql-cancel-history.jpg) · [正常历史](2026-12-01-screenshots/execution-history.jpg) |
| 工作区恢复和页签导航 | 刷新前后 `NOW(6)` 返回值均为 `2026-12-01 12:07:51.958720`，恢复范围、草稿和结果。用「更多」搜索被折叠的页签后切回 | [恢复](2026-12-01-screenshots/workspace-restored.jpg) · [页签搜索](2026-12-01-screenshots/workspace-tab-search.jpg) |
| SQL 写入和事务 | PostgreSQL 在指定 Schema 建表，执行 INSERT/UPDATE RETURNING，回滚保存点后提交。末条结果仍包含「测试;😀」，被回滚的属性为 false | [事务与返回值](2026-12-01-screenshots/pg17-returning-transaction.jpg) |
| 精确值及导出 | MySQL 显示重复列名、精确 BIGINT、负 DECIMAL、NULL、空串及 Unicode。打开 CSV/Excel/JSON 格式选择，实际下载并读取 CSV | [精确值](2026-12-01-screenshots/sql-mysql84-precise.jpg) · [导出选项](2026-12-01-screenshots/result-export.jpg) |
| Redis 脚本、命令行 | 7.4 执行三行命令和 Lua 嵌套结果，终端返回 PONG。6.2 先完成 PING，再拒绝 `EXPIRETIME`，后续未执行 | [7.4 脚本](2026-12-01-screenshots/redis74-editor.jpg) · [命令行](2026-12-01-screenshots/redis-console.jpg) · [6.2 回执](2026-12-01-screenshots/redis62-compat.jpg) |
| Redis 键详情 | 展开 `sqlstudio:demo`，读取 greeting 的详情 | [键详情](2026-12-01-screenshots/redis-keys.jpg) |
| Redis 发布订阅 | 订阅本轮独立频道，切到命令行发布虚构消息，返回订阅面板收到 `browser-loopback-1201`，随后停止 | [开始订阅](2026-12-01-screenshots/redis-subscription.jpg) · [收到消息](2026-12-01-screenshots/redis-subscription-message.jpg) |
| 数据库监控 | PostgreSQL 16.16 显示数据库概览、实时采样和趋势 | [监控](2026-12-01-screenshots/monitor-postgresql.jpg) |
| 跨版本结构和数据同步 | MySQL 8.4 → 8.0，预检通过后新建目标库，复制 1 表、3 行。打开目标页，读回精确金额、大整数、NULL、空串和中文 | [表单](2026-12-01-screenshots/sync-form.jpg) · [预检](2026-12-01-screenshots/sync-preflight.jpg) · [完成](2026-12-01-screenshots/sync-complete.jpg) · [目标回读](2026-12-01-screenshots/sync-target-values.jpg) |
| DeepSeek Agent | 真实模型以只读模式对 Docker 样例表执行 COUNT 查询，显示结果表与答案 5,000 | [实库回复](2026-12-01-screenshots/ai-readonly-live.jpg) |
| DeepSeek SQL 优化 | 编辑器提交只读样例查询，收到 SQL 建议和索引前提说明，显示应用入口 | [优化建议](2026-12-01-screenshots/ai-sql-optimization.jpg) |
| 系统设置 | 打开模型配置、外观、语言及关于，关于页核对修复版号 | [模型](2026-12-01-screenshots/settings-models.jpg) · [外观](2026-12-01-screenshots/settings-appearance.jpg) · [语言](2026-12-01-screenshots/settings-language.jpg) · [关于](2026-12-01-screenshots/settings-about.jpg) |
| 统一样式及窄窗 | 检查表单横向标签、工具栏一致性、主操作和共享错误通栏。工作台亮暗主题可切换，亮色 864 × 831 像素时页面文档宽度为 864，宽表在自身区域横向滚动 | [亮色](2026-12-01-screenshots/light-workspace.jpg) · [暗色](2026-12-01-screenshots/dark-workspace.jpg) · [亮色结果](2026-12-01-screenshots/oracle21-light.jpg) |

## 复杂 SQL 与引擎版本

| 引擎及实际版本 | 主矩阵 | 浏览器内代表性证据 |
| --- | ---: | --- |
| MySQL 8.4.10、8.0.46 | 40 | [8.4 递归 CTE 和滚动窗口](2026-12-01-screenshots/sql-mysql84-cte.jpg) · [8.0 同脚本](2026-12-01-screenshots/sql-mysql80-cte.jpg) |
| MariaDB 11.4.13、10.11.20 | 40 | [11.4 同脚本](2026-12-01-screenshots/sql-mariadb114-cte.jpg) · [10.11 同脚本](2026-12-01-screenshots/sql-mariadb1011-cte.jpg) |
| PostgreSQL 17.12、16.16 | 36 | [17 JSONB/LATERAL、数组路径及递归窗口](2026-12-01-screenshots/sql-pg17-cte.jpg) · [16 同脚本](2026-12-01-screenshots/sql-pg16-cte.jpg) |
| Oracle Free 23.26.4、XE 21.3 | 38 | [Free 23 内联函数](2026-12-01-screenshots/oracle23-inline-fixed.jpg) · [XE 21 内联函数](2026-12-01-screenshots/oracle21-inline-fixed.jpg) |
| GreptimeDB 1.3.0 | 7 | [按设备分区和按时间排序的移动平均](2026-12-01-screenshots/sql-greptimedb-window.jpg) |
| Redis 7.4.12、6.2 系列 | 22 | [7.4 Lua 结果](2026-12-01-screenshots/redis74-editor.jpg) · [6.2 方言差异](2026-12-01-screenshots/redis62-compat.jpg) |
| **合计** | **183** | |

- 八个关系型实例均核对四张样例表及视图的行数 `1000 / 100 / 5000 / 15000 / 5000`。相关子查询验证每张订单对应三条明细，CTE + JOIN + EXISTS + DENSE_RANK/LAG/滚动聚合返回 1,000 行。另执行 96 段 UNION ALL、约 180 KiB 的注释脚本、重复别名、空值、精确大整数和小数、两行预览上限及错误停止。
- MySQL 8.4 通过 `SHOW BINARY LOG STATUS`，8.0 通过 `SHOW MASTER STATUS`。MySQL 和 MariaDB 四版通过嵌套路径 `JSON_TABLE`、16 层递归加滚动窗口、同会话预编译 `EXECUTE` 和 `ANSI_QUOTES`。
- MariaDB 11.4 的 `JSON_SCHEMA_VALID` 返回 1，10.11 返回 1305。PostgreSQL 17 的 `JSON_TABLE` 聚合返回 6，16 返回 42601。两版均通过递归 CTE + JSONB LATERAL 和局部字符串规则切换、保存点回滚。
- Oracle Free 23 的 SQL BOOLEAN 表达式得到 7，XE 21 返回数据库错误。两版均通过 CONNECT BY 层级查询、Q 引号、匿名块与内联声明。
- GreptimeDB 核对指标 8 行、事件 4 行、视图 2 行、移动平均 8 行，以及 TQL 每 2 秒一个点的 6 行结果。
- Redis 两版分别验证 SCAN、DBSIZE、Lua、版本差异，再补测 Stream 长度、Hash、List、Set 和 ZSet 共 10 个真实值断言。主矩阵之外另验证 Oracle XE 仍拒绝默认只读接口中的内联 PL/SQL。

较复杂的 PostgreSQL 浏览器主查询

```sql
/* nested /* ; */ comment */
WITH RECURSIVE r(n, trace) AS (
  VALUES (1, ARRAY[1])
  UNION ALL SELECT n+1, trace || (n+1) FROM r WHERE n<7
), z AS (
  SELECT n, trace, item->>'k' AS k
  FROM r
  CROSS JOIN LATERAL jsonb_array_elements(
    jsonb_build_array(jsonb_build_object('k', n*n))
  ) item
)
SELECT current_setting('server_version') AS server_version, n, k, trace,
       SUM(k::int) OVER (
         ORDER BY n ROWS BETWEEN 2 PRECEDING AND CURRENT ROW
       ) AS moving_square_sum
FROM z ORDER BY n;
SELECT $qa$引号';--分隔符$qa$ AS literal,
       9007199254740993::bigint AS precise,
       decode('00ff','hex') AS bytea;
```

## 静态、构建与自动化

| 层 | 验证结果 |
| --- | --- |
| 前端 | TypeScript、Oxlint、结构与文档链接测试、改动代码 Prettier、生产构建通过。全量 Node 243 通过、3 跳过、0 失败。Vite 报告部分构建分块超过 500 KiB |
| 工作台真实编排 | 独立启用 MySQL 8.4 / PostgreSQL 17 的 HTTP 与实库测试，55 通过，含 53 个子项和 2 个父项。覆盖 DDL/DML、数据范围、行数、默认只读、事务、错误与取消 |
| 后端 | Go 全量测试、vet、build 通过。单独启用 MySQL、MariaDB、GreptimeDB 和两个 MySQL 同步用例，五项真实集成通过。独立 PostgreSQL Go 用例使用固定 5432，本轮 PostgreSQL 证据来自 15432/25432 的 HTTP、编排和浏览器 |
| Electron 与 Docker | Electron 源码和构建脚本通过 Node 语法检查。六份 Compose 含兼容 profile 通过配置检查。原生桌面安装包和标题栏未运行 |

## 覆盖边界和环境记录

- GreptimeDB 使用仓库唯一的 1.3.0 测试版本。本轮覆盖表设计器打开与字段显示，表结构保存与删除、重命名功能主要沿用既有用例，未逐一进行浏览器写入。连接 SSL 实测至界面，TLS 握手、Redis Sentinel/Cluster、原生 Electron、跨 Schema 权限组合未覆盖。
- 文件选择器调试会话中断，SQL 导入端到端没有完成。Excel 和 JSON 检查到导出选择，CSV 实际下载。AI 实测只读 Agent 与 SQL 优化，未测试完全访问的真实模型写入确认或自动续写。同步在浏览器覆盖 MySQL 两代的结构及数据复制，其他同步引擎未逐项点验。截图仅覆盖实际操作或查看的功能。
- 矩阵试跑同时打开过多实例导致 Docker 内存不足，两个 MySQL 测试容器退出 137。恢复原有 MySQL 测试容器，并将两代 Oracle 分时运行。接口断言分两路执行以适应应用四槽并发限制，试跑环境故障与 429 未计入最终通过项。
- 浏览器测试页已关闭。MySQL 源库和同步目标库、PostgreSQL Schema 均按本轮名称删除，查询确认计数为 0。隔离后端的测试连接已全部移除，连接列表为 0，DeepSeek 临时模型已清除。隔离 Go 服务已停止，临时状态目录和本轮 Docker 容器、网络及数据卷已清理。原有 MySQL、PostgreSQL 和 Redis 测试容器均已核对仍在运行。
