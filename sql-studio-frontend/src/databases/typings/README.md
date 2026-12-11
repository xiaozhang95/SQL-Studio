# 数据库能力契约

[源码](index.ts)

DatabaseEngine 为 as const 的类型枚举，DatabaseType 由其值推导，与后端类型字符串保持一致；兼容项目 erasableSyntaxOnly，不引入运行时 TypeScript enum。

DatabaseProfile 约束只读类型、标签、说明、样式类、端口、图标地址。SQLCompletionContext 提供当前 database/table 和库→表→字段 schema。DatabaseAdapter 约束产品配置、分号切分、历史注释清理、限定库表查询生成及补全扩展工厂。

所有方法均不发起数据库请求。参数和返回值见各数据库功能 README；前后端请求响应仍由 typings/database 维护。

- [对象管理契约](objectManagement/README.md)：库表表单、目标范围与引擎能力。
- `storedFunctions` 是可选能力，`scope` 决定对象树展示于数据库或 Schema 下，`call` 使用详情生成该范围的查询草稿。
- `simpleObjects.canApply` 按对象范围筛选动作，`maxNameLength` 可覆写共享名称输入的默认长度。`createTableTemplate(schema?)` 提供在普通查询页打开的建表草稿。

databaseEditor? 独立声明 metadataSQL/definition/sql/Form：只读加载、运行时解码、基于原值生成单语句修改及引擎所属表单。dataDump? 声明 querySQL、可选 metadataSQL 和 dump；外层只负责显式目标读取、取消和下载，菜单按这两项能力展示编辑数据库/结构和数据，不再把它们绑定到 objects。

`DatabaseAdapter.dataEditing.updateRowSQL` 根据显式库表、字段元数据、原始结果行与 `RowCellChange[]` 生成单行更新。每项修改提供查询结果中的列索引和新值（字符串或 NULL）。有主键时附带完整主键及被修改字段的原值条件，无主键时校验原始整行。

DatabaseAdapter.insertRowSQL/canInsertColumn 提供新增行的引擎实现。

DatabaseAdapter.isSQLColumn(name:string):boolean 判断结果列是否明确承载 SQL；结果 UI 据此复用只读高亮与复制，具体列名由引擎维护。

DatabaseAdapter.useDatabase(statement):string|undefined 识别完整切库语句；仅在请求成功后应用返回库名。

`sessionBatch` 表示多条语句可以通过同一会话执行。`batchStatementRequiresSession` 为 true 时，结果工具栏禁止将该批中的一条语句单独重新执行。

`DatabaseAdapter.tableDataSQL` 默认生成带 `LIMIT 1000` 的表预览 SQL，传 `{ preview: false }` 时生成查询编辑器的普通 SELECT 草稿。

DatabaseProfile.database 为可选维护库默认值，PostgreSQL 为 `postgres`，GreptimeDB 为 `public`。optionalUsername 表示连接表单允许省略用户名。适配器以 objects、dataEditing 和 dumpFile 声明可视化对象管理、网格行编辑及 SQL 转储能力。exportDDL 提供结构定义文本。

databaseEditor.Form 接收 creating:boolean 和可选 definition:DatabaseDefinition，新建/编辑共用属性行；库名称字段由共享 ObjectManagementForm 注册。引擎组件按实际支持能力禁用属性，新建禁用字段不注册、不校验或提交；数据库 SQL、读取和提交能力保持原契约。

`DatabaseProfile.icon` 指定官方品牌图标。可选的 `closedIcon` 提供关闭态的白色线稿。未提供线稿时，`closedIconMaskFilter` 可将原图中需要保留的区域映为白色，其余区域映为黑色以透出灰底。

DatabaseAdapter.explorer? 提供 schema 引擎的 tableIdentity(table):{schema,name}，纯数据树接收该布局契约；省略则沿用 MySQL 数据库直下表/视图层级。

DatabaseAdapter.foreignKeys? 表示引擎支持读取外键元数据。启用的连接会在展开表时读取并展示外键。

tableLabel(table) 提供带 schema 的可读对象标签；tableListResult(tables,schema?) 提供引擎所属结构列表列/行，PostgreSQL 拆开 Schema 和表名列。SQLCompletionContext.namespace? 表示当前 schema，schema 字段仍是元数据 map。DatabaseExplorerAdapter.referencedTables? 根据所属方言识别 AI 上下文引用。

`EngineIcon` 统一为品牌图形添加圆角底板，未打开的连接在灰底上显示同一图形的白色版本。

DatabaseAdapter.dumpFile 提供 metadataSQL?/header(database,schemas,metadata?)/footer/prepare(database,table,ddl,columns,metadata,withData)。prepare 返回 DumpPlan(before/after/constraints?/data(chunk))，允许工作区先写所有结构、逐批数据、再补外键。支持占位的引擎通过可选 viewStandIn 生成占位语句及最终定义，用于恢复包含多个视图的转储。deleteRowSQL 根据完整主键或无主键表的原始整行生成单行删除。匹配所需的字段缺失或无法准确比较时，在提交前报告原因。

DatabaseEngine.MariaDB=mariadb，注册表必须提供独立 DatabaseAdapter；兼容协议能力可以显式组合，MariaDB 配置、方言与元数据差异由 mariadb 模块拥有。

DatabaseMonitorPanelProps 统一引擎专属监控展示的 snapshot:MonitorSnapshot 与 history:readonly MonitorSnapshot[]，由 getDatabaseMonitorPanel 对全部已支持引擎穷尽分派；组件只读消费采样，不携带连接凭据或执行 SQL。
