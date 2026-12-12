# 数据库实现

[统一入口](index.ts) · [契约与类型枚举](typings/README.md) · [MySQL](mysql/README.md)

getDatabaseAdapter(type?) 接收 DatabaseType，省略时使用 MySQL，返回 DatabaseAdapter。入口仅按类型分派实际实现，注册表通过 satisfies Record<SQLDatabaseType, DatabaseAdapter> 做穷尽校验。

页面、组件和 hooks 通过适配器获取 profile、completion、splitStatements、cleanHistory 和 tableDataSQL。MySQL、MariaDB、PostgreSQL、Oracle、达梦、SQL Server 和 GreptimeDB 各自在本目录维护品牌、端口、方言及专属 SQL。

[SQLite](sqlite/README.md) 提供本地文件连接、单一库范围和 SQLite 方言。

`getDatabaseAdapter(type, greptimeProtocol?)` 按引擎分派 SQL 适配器，GreptimeDB 的可选协议用于选择预览 SQL 与补全使用的标识符规则。

SQL 方言通过 [SQL 关键字补全](sqlCompletion/README.md) 共用关键字接受行为，原生候选继续按各引擎的方言和元数据生成。

支持表数据编辑的适配器生成单行更新和删除。无主键时共用[原始行校验](originalRow/README.md)，由各引擎生成匹配条件。

HTTP 仍统一通过 services/database 请求后端，数据库模块不保管凭据、不发起网络请求，不扩大只读权限。数据库间存在实际不同的请求/表单/组件时，将实现放到对应数据库目录并经此入口暴露。

- [PostgreSQL](postgresql/README.md)：独立配置、脚本、补全、schema 查询与数据编辑。
- [Oracle](oracle/README.md)提供服务名、Schema、PL/SQL、对象、数据编辑、转储和监控。
- [SQL Server](sqlserver/README.md)提供 Schema 浏览、右键对象管理、T-SQL 补全、`GO` 批次和数据预览。
- [达梦](dameng/README.md)提供实例和 Schema 浏览、常用右键操作、DMSQL 批次与数据预览。

databaseProfiles 导出已实现引擎 profile 列表。库表操作可由 objects 提供，或由 tableDesign、databaseEditor 和 simpleObjects 分别实现。表设计器通过[字段类型处理](tableDefinition/README.md)拆分类型参数，具体 SQL 与已有字段的可编辑范围由各引擎维护。exportDDL 独立提供结构参考导出。

- [MariaDB](mariadb/README.md)：独立类型、MariaSQL 补全、默认值及排序规则适配，显式复用 MySQL 协议通用能力。
- [GreptimeDB](greptimedb/README.md)：独立连接配置、语句切分与库表浏览。

Redis 连接资料通过 [redis](redis/README.md) 提供，操作位于[工作区查询标签](../pages/workspace/components/redisQuery/README.md)。getDatabaseMonitorPanel(type?) 通过 DatabaseType 穷尽注册表分派各引擎监控：[MySQL](mysql/monitor/README.md)、[MariaDB](mariadb/monitor/README.md)、[PostgreSQL](postgresql/monitor/README.md)、[Oracle](oracle/monitor/README.md)、[GreptimeDB](greptimedb/monitor/README.md) 和 [Redis](redis/monitor/README.md)。SQL 引擎组合共享 MonitorPanel，Redis 保留键空间专属详情，趋势和格式化共用；监控不依赖 SQL 能力分派。
