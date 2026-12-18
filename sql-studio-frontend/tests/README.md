# 前端回归

`node --test tests/stored-functions.test.mjs` 覆盖函数节点按库或 Schema 放置、懒加载、签名搜索、重载身份、与同名表的隔离，以及带类型转换的调用草稿。

`node --test tests/desktop-updates.test.mjs` 执行真实桌面更新 hook 与替身桥接，覆盖下载进度同步、迟到初始快照隔离、注销与重开恢复、后台失败原因及普通浏览器边界。不下载真实安装包，不启动安装器。

monitor-lifecycle.test.mjs 使用真实 useDatabaseMonitor 与替身请求、React 状态及可控计时器，覆盖进入即采样、1 秒补齐速率基线、后续默认 5 秒刷新、慢请求不重叠、连接列表延迟到达、相同连接对象重建、首次失败重试、切换范围取消及迟到响应隔离、关闭自动刷新和手动刷新。不访问业务数据库，不代表浏览器或 Electron 实测。

desktop-exit.test.mjs 覆盖从当前标签逐页确认、未常驻草稿按真实内容判断、空白查询和干净对象页跳过、按页原文及标题独立导出、先持久化关闭再移除并切到下一项、后续取消保留剩余标签但不恢复已关闭项、运行页取消边界、对象页未提交修改、读取/保存失败保留当前页，以及全部标签处理后才统一释放连接。默认和自定义分组展开/收起、连接关闭失败继续尝试、去重及最多 4 个并发亦覆盖。workspace-split.test.mjs 检查退出时暂停自动保存，防止旧快照覆盖空工作区，并验证重新打开得到无标签、无已打开连接而分组展开状态保留的工作区，以及失败后可恢复自动保存。Electron 的 quit.test.mjs 验证握手控制器的重复关闭、取消、迟到回执、无响应及更新回调顺序。接口使用替身，不访问业务数据库；原生窗口与提示需另作隔离验证。

query-output.test.mjs 使用受控 DOM 和 ResizeObserver 替身验证同一批次保存前后结果表重新绑定表头、面板伸缩时扣除表头高度，以及连续消息追加、测量高度变化后跟随底部、滚轮/滚动条/键盘向上阅读暂停、返回底部恢复、新批次挂载、静态记录从顶部阅读及卸载清理。真实虚拟列表的末行可见性和展开效果需在浏览器中检查。

agent.test.mjs的会话列表刷新回归覆盖当前项缺失、空列表、列表重排、草稿/展开与正文保留、最新响应优先、迟到失败与手动改选隔离；后台不创建默认会话、不读取其他正文。显式删除当前项仍确保并激活默认会话，删除其他项不自动切换。请求使用受控替身，不删除真实会话或访问数据库。

共享侧栏宽度的浏览器检查使用真实App、useSidebarWidth和两页组件，全部API由隔离虚构配置替换；覆盖旧工作台宽度恢复、工作台到Agent同步、Agent拖拽到工作台同步、双击重置、Home/方向键调整、保存后两页直接刷新恢复及亮暗主题。隔离配置保存验证不代表真实后端磁盘写入实测。

agent.test.mjs覆盖裸JSON/围栏JSON与文字混排、多个表格、字段顺序、字符串转义、重复列、精确数值及truncated保留；校验未闭合流式表格、行列错误与代码示例边界。实际AnswerMarkdown服务端渲染验证加粗、行内代码、列表、安全链接及HTML/图片不执行；浏览器另检查实时/结束状态、亮暗主题和窄窗口。不请求真实模型或数据库。

使用 Node 原生测试运行器，不保留根目录 scripts 包装入口。

真实集成测试通过 `integration-steps.mjs` 的 `step(context, name, run)` 等待每个子测试回调实际完成，再继续依赖该结果的步骤或进入 finally 清理。当前 Node 24.2 环境中，单独 await context.test 不能保证这一顺序；不得在子测试仍运行时删除临时库或连接。回调失败同时标记子测试失败并终止依赖流程，finally 仍清理本轮对象。

`node --test tests/table-navigation.test.mjs` 执行实际对象页面导航及 WorkspaceStore 保存逻辑，覆盖 MySQL/PostgreSQL 表与视图双击后的页面复用、保存请求契约，以及查询/结构/DDL/设计页范围隔离。view 只用于对象管理，不进入页面与执行范围；使用虚构元数据和请求替身，不访问业务数据库。

`node --test tests/export-availability.test.mjs` 执行实际 useDataExport 发起逻辑，以替身文件选择器检查不可用目标在数据库、Schema、表及两种内容模式下均不创建导出状态或文件；发起时再次判断，重新打开后允许导出。浏览器另核对菜单禁用、摘要两列及窄窗口单列，不代表真实数据库导出验证。

- `pnpm test:sql`：MySQL 标识符、表预览、语句拆分、引号/注释边界、历史标记去重，以及结果 SQL 定义/语句列识别和普通元数据列排除。
- `node --test tests/structure.test.mjs`：检查模块入口、README、原生样式归属及本地文档链接。通过 TypeScript 语法树检查业务 Form 是否复用 horizontalForm、表单项布局、共享 Switch 导入、标准控件的显式尺寸及直接声明图标的自闭合 Button 的可访问名称。已纳入 `pnpm lint`。不扫描 data、凭据、依赖或构建目录；后端依赖边界由原生 Go 架构测试独立检查。

`pnpm test:storage` 执行当前服务端用户配置测试，覆盖缺失文件初始化、串行保存、修订与冲突。

页面恢复、主题、树布局、SQL 补全与结果状态联动另用虚构接口做浏览器验证。

query-output.test.mjs 验证 104 条批量执行回执不生成数据结果导航、混合查询保留原语句索引、空结果/RETURNING、失败默认消息与当前对象单结果。浏览器另检查摘要的连续虚拟滚动、超过 8 个结果集的下拉切换与结果内容。

- `pnpm test:objects`：库表操作 SQL 目标转义、默认值/SQL mode、类型与表达式注入拒绝、特殊字段保护及差异 ALTER；无数据库访问。

数据编辑回归使用 `node --test tests/data-editing.test.mjs`，覆盖精确主键、联合主键、NULL 与空字符串、标识符和值转义、生成列限制，以及无主键的单行多字段更新。使用固定数据构造 SQL。

用户配置回归：node --test tests/user-state.test.mjs，覆盖服务端优先、当前格式读写、串行修订及冲突，不访问真实用户文件。

对象树回归：node --test tests/object-tree.test.mjs，验证数据库及分类节点双击只展开/折叠且不打开页面、Schema/表的原始双击入口、多连接及特殊名称节点身份、复合索引顺序、前缀、降序和表达式说明；浏览器使用独立端口和虚构数据检查，不连接真实数据库。

连接恢复回归：`node --test tests/connection-recovery.test.mjs`，执行真实元数据 hook、菜单生成和已打开列表计算，使用替身请求验证恢复失败不再持久化为已打开、失败可关闭/重试、加载中关闭取消及迟到响应隔离、关闭失败保留状态和多连接隔离；不访问真实数据库或用户配置。

scope-close.test.mjs 覆盖同名库跨连接隔离、所有关联查询汇总、库级取消及新请求代、保存 SQL 成功等待、取消与写入失败。浏览器用虚构接口检查保存/取消/关闭及关闭失败保留窗口。

workspace-transitions.test.mjs 验证新增对象不修改布局、删库按连接及数据库隔离；成功刷新库列表会清理已消失库的全部展开/选中记录，空列表、特殊名称、同名库重建和其他连接隔离均覆盖。explorer-tree.test.mjs 验证万表数据的折叠分支不生成后代、字段/索引按自身展开生成、首次滚动恢复等待元数据。浏览器另验证外部删库后刷新、同名库重建仍收起和布局恢复，使用隔离临时库；万表验证使用独立虚构接口。

对象树收起动画回归需在动画仍挂载旧节点时读取可见行：反复收起/展开字段、索引、表和数据库，标题应始终保留名称与图标，不能出现 JSON 内部 key；同时检查亮暗主题及操作后的最终展开状态。

history-completion.test.mjs 覆盖旧历史每连接截取最新 50 条、删除归属隔离、AI 万表上下文选择与限长、原生 SQL 库前缀/别名字段补全、全部 SQL 方言关键字的完整前缀替换，以及 Tab 在行尾插入和选区缩进。浏览器使用虚构连接和模拟 AI，检查历史追加/删除落盘、输入防抖、Tab 优先本地补全、AI 接受/取消和继续输入中止请求，不调用真实模型。

切库回归：`node --test tests/use-database.test.mjs` 执行实际 executeSQL 编排、替换请求和状态，验证多次 USE 的后续请求/历史/结果范围、页面隔离、失败停止和取消不切库；不连接业务数据库。

PostgreSQL 回归使用 `node --test tests/postgresql.test.mjs`，覆盖美元引号、E 字符串、嵌套注释、历史保护、schema 同名表、SQL 转义、精确主键与 NULL 数据编辑，以及无主键的单行多字段更新。使用固定数据构造 SQL。

PostgreSQL 属性与数据转储：`node --test tests/postgresql-management.test.mjs` 覆盖元数据解码、属性范围/原值核对/注入拒绝、序列精度、IDENTITY、生成列、BYTEA及截断拒绝。`postgresql-management.integration.test.mjs` 复用 `SQLDESK_SQL_WINDOW_INTEGRATION`、`SQLDESK_TEST_API`、`SQLDESK_PG_PASSWORD` 与 `SQLDESK_PG_PORT`（默认 5432），建立两个随机 `sqldesk_feature_` 临时库，真实执行属性修改与跨库还原、对比数据并检查后续自增，最终清理临时库和连接。浏览器另验证实际编辑入口、预览、保存、下载内容及亮暗主题。

真实 SQL 窗口回归：`node --test tests/sql-window.integration.test.mjs` 默认跳过。先用独立 SQLDESK_STATE_DIR/SQLDESK_DATA_DIR 启动本地后端，再设置 SQLDESK_SQL_WINDOW_INTEGRATION=1、SQLDESK_MYSQL_PASSWORD、SQLDESK_PG_PASSWORD；SQLDESK_TEST_API 可覆盖接口地址（默认 http://127.0.0.1:18080/api）。SQLDESK_SQL_WINDOW_ENGINE 可选 mysql 或 postgresql；SQLDESK_MYSQL_PORT 和 SQLDESK_PG_PORT 可分别指定两个临时服务的映射端口。测试执行实际 executeSQL 编排和引擎切分器，经 HTTP 访问本机默认 3306/root 与 5432/postgres；只创建随机 sqldesk_window_ 临时库/schema、临时连接，finally 清理。覆盖精确值、多结果、错误停止、取消后重跑、行数限制、MySQL USE/SET/建表/重建表/INSERT/UPDATE/DELETE/ALTER/RENAME/TRUNCATE/DROP、同会话变量与外键开关、事务提交与取消回滚、写入失败停止和 API 默认读取边界、PostgreSQL DDL/DML/RETURNING 与美元引号。它替换 React 状态并断言请求、逐条结果及历史，不替代浏览器点击、选区或快捷键检查。凭据只从环境变量读取，勿把真实密码写入测试文件或报告。

MySQL 真实窗口编排另覆盖连续 160 条写入回执，核对语句、历史、同会话变量与成功通知。浏览器大脚本回归同时核对控制台、页面可操作性及完成数量。MySQL/MariaDB/PostgreSQL 切分器测试覆盖同一脚本改变字符串转义再恢复。真实窗口编排对 MySQL 和 PostgreSQL 核对字面量值，并验证 PostgreSQL 的事务内局部设置和批次末未完成事务的连接复核。

SQL Server 使用同一个真实窗口回归文件。设置 `SQLDESK_SQL_WINDOW_INTEGRATION=1`、`SQLDESK_SQL_WINDOW_ENGINE=sqlserver`、`SQLDESK_MSSQL_PASSWORD`，按需设置 `SQLDESK_TEST_API`、`SQLDESK_MSSQL_PORT`（默认 1433）和 `SQLDESK_MSSQL_USER`（默认 sa）。测试账号须能新建和删除随机临时库。可用 `SQLDESK_MSSQL_MAJOR` 断言服务器主版本，用 `SQLDESK_MSSQL_COMPATIBILITY` 覆盖临时库兼容级别。用例覆盖 2 MiB 单批、130 个 `GO` 批次、CTE 与窗口函数、系统版本化表与历史行、MERGE、APPLY、PIVOT、XML、存储过程多结果、版本限定语法、切库、结果上限、写入和取消，以及编译和执行计划模式。

SQLite 文件回归使用 `SQLDESK_SQLITE_INTEGRATION=1` 和可选的 `SQLDESK_TEST_API`，在 Node.js 24 中执行 `node --test tests/sqlite.integration.test.mjs`。回环后端须能访问当前用户的临时目录。用例使用 Node.js 创建 WAL 文件，经 HTTP 验证 STRICT、生成列、触发器、FTS5、R-Tree、JSONB、精确类型、2 MiB 以上 SQL、130 个同会话语句、取消回滚和文件回读，最终删除临时连接和文件。

explorer-tree.test.mjs 额外验证空连接分组、数据库/Schema 列表及表、视图、字段、索引、外键的文本提示与非交互边界，区分未加载、加载中、失败和空数据；覆盖 PostgreSQL 相邻空 Schema 的 key 隔离、同名表的短标题/完整操作目标和搜索，MySQL 万表按展开构建的行为保持不变。Redis 键树只从实际键生成分组，不会产生空文件夹；空扫描页的提示由 KeyBrowser 提供。

Schema 回归覆盖结构列表拆列、同名/特殊标识符、指定 schema 下补全、AI 引用与历史/刷新请求范围；后端用同一物理连接的替身检查 search_path 参数化及只读边界。

export-stream.test.mjs 覆盖 SSE UTF-8 跨块/心跳/完成和失败、原生文件提交/放弃、两种引擎复合主键和无主键单行删除，以及 PostgreSQL 外键延后/引号表达式。后端 mysql/postgresql export_test.go 通过 database/sql 扫描流程和替身驱动覆盖 6001 行分批、数值精度、二进制、只读及资源释放。HTTP export_test.go 覆盖 SSE 事件和显式目标。

workspace-split.test.mjs 覆盖100页轻量索引、仅活动页读取、布局/草稿更新不传结果、只读范围草稿不常驻、持久化成功后释放基线，以及冲突、取消和损坏页面保护。workspace-performance.test.mjs 继续验证保存队列背压；原全量工作区序列化实现已移除。Go 索引初始化、CAS 和提交失败保留测试见后端statefile/workspace_test.go及httpapi/workspace_test.go。

workspace-performance.test.mjs 还验证编辑缓冲的延迟全文读取、连续更新截止提交、切页/导出同步、位置更新不读SQL、关闭取消及分页原始行key/NULL搜索/全量CSV。浏览器另验证立即运行、选区快捷键、切页保留和历史事务，替身不代表真实数据库执行。

MariaDB：`node --test tests/mariadb.test.mjs` 检查 MariaSQL 扩展、可执行注释、USE、默认字符串/NULL/表达式及排序规则别名，均不访问数据库；真实驱动/HTTP 回归见后端 tests/integration/mariadb_test.go。

agent.test.mjs中的内联写入确认测试执行真实useWriteConfirmation控制逻辑，替换React状态与fetch，覆盖等待不提交、一次性ID/决定请求、重复提交、失败重试/取消、中止/结束/卸载清理和迟到响应隔离。浏览器另以真实hook、Transcript和WriteConfirmation组合验证卡片、SQL只读预览、按钮禁用、错误、确认/取消/停止与亮暗/窄窗口；确认接口使用隔离替身，不访问真实数据库。

Agent历史切换回归使用真实useChat控制逻辑与替身接口，覆盖连续选择取消、迟到响应、卸载、失败重试、重复选择和首次内容加载时改选；restoreEvents覆盖12,000条事件、分批取消、输入不可变及工具/增量/错误语义。这些属于控制逻辑测试，不代表真实浏览器性能或数据库验证。

单轮对话切换测试覆盖滚动到边界后留在当前轮、手动切换及加载时卸载旧轮、最新回复跟随、连续导航替换、新提问/写入确认回到最新轮和卸载清理；浏览器另核对实际滚动及视觉效果。

workspace-pages.test.mjs验证提交前标签校正：未知/空/有效schema、对象操作期、连接隔离、非查询页保护、SQL保留、标题迁移和幂等引用。

page-title.test.mjs 验证查询页标题随所属数据库/Schema 变化、清空范围回退、多页与恢复隔离、导入文件名及原始 title/SQL 保留、旧执行来源不覆盖当前标题，以及非查询页标题保持原值。不执行 SQL，不访问用户配置。

desktop-title.test.mjs 转译真实 DesktopTitleBar 并检查渲染内容与 document.title：切页/切库使用最新标题，空工作区默认显示 SQL Studio、可显式隐藏，AI 助手、监控和同步等二级页使用功能名称，后台工作台不覆盖，浏览器不改写。主题 token 和 effect 调度使用替身，不代表原生 Electron 窗口视觉检查。

review-fixes.test.mjs 覆盖快捷键可见性、目标、模态框与组合键边界，以及历史分页。workspace-split.test.mjs 覆盖 CAS 连续冲突保留内容、批次最终结果一次上传及过期运行标记提交。SQL 编排测试读取 useQueryExecution 的实际 executeSQL。这些检查使用测试替身，CodeMirror、HTTP、数据库与下载仍需分别验证。

AI 配置回归：node --test tests/ai-settings.test.mjs。覆盖仅新配置格式、模型显示名称、行内连接测试、列表不提供启用选择、多模型去重、发现不自动选择，以及使用处选择和配置保存保留补全偏好。使用真实 hook 与替身请求，不访问 DeepSeek 或数据库；测试代码随行为同步不代表已执行。
