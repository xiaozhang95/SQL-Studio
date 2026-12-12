# 对象管理生命周期

`pageError` 提供引擎不支持当前操作的提示或操作生效后的刷新失败原因。表设计页将当前页错误登记至页面通栏，弹窗打开时在表单中展示，关闭后由工作区 PageErrorBanner 展示。`clearPageError()` 清理该提示。

[源码](index.ts) · [hooks 索引](../README.md)

useObjectManagement 接收 connections、blocked（普通查询运行锁）、onBusyChange 和异步 onChanged(change)。可选 beforeDrop(action,target,signal) 在删除数据库或表提交前确认关联页签的草稿处理，返回 false 时终止提交。返回受控 form/dialog、加载、保存、就绪、错误、字符集选项、原字段、SQL 预览及 open/close/preview/save 等方法。open 使用明确的 ObjectAction 和 ObjectTarget。

加载库表单时读取实际排序规则及库默认值。设计已有表读取字段和 DDL，MySQL 协议库表适配器另读取 SQL mode。数据库范围的新建表按引擎加载可选 Schema。表单拆分字段参数，预览和保存经同一生成器还原类型。保存显式使用写入请求，支持对象批次的引擎可提交多条语句。危险对象操作要求完整名称。AbortController 绑定本次动作，防重复提交，取消和卸载后忽略过期结果。

保存成功后关闭弹窗或保留设计页，通过 onChanged 更新标签页及缓存，使用最终选定的 Schema 作为新表范围。刷新失败提示操作已生效。提交失败保留表单，提交阶段断连时提示核对实际状态。界面提示分别翻译，未知的驱动错误保留原文。元数据和写入期间通过 onBusyChange 回报忙碌状态。

可选 initial 提供页面首次打开操作，等待连接可用后初始化；keepOpen=true 用于表设计页，提交成功不销毁表单，刷新后重新打开 EditTable；onDirtyChange 回报用户修改及成功重载后的清理。dirty 标识只在本页存活，reload 重读当前对象。页面模式保存前比对原始 DDL，防止长时间停留后静默覆盖已改变结构；MySQL 忽略仅自增计数的变化。StrictMode 重放及卸载清理先释放旧请求引用，迟到请求不能覆盖新页。

库编辑优先使用独立 databaseEditor 能力，返回 databaseDefinition 并填充所属表单；PostgreSQL 的所有者/连接上限/注释在一个 DO 事务内修改，原值变化拒绝旧预览，失败保留输入。其余操作继续按 objects、tableDesign、simpleObjects 分派。SQL Server 的编辑数据库使用名称表单重命名。GreptimeDB 对象操作使用当前连接协议的适配器。

数据转储按 engine.dataDump 读取目标表数据及可选元数据，再复查 DDL 未变化后生成文件。MySQL 复用原有实现，PostgreSQL 补充自有序列元数据、生成列和类型编码；无能力或被截断时不下载。只读读取使用 API 默认限制与取消，结果不进入 SQL 页、历史或工作区持久化；不保证并发写入下的事务快照。

转储失败使用 Ant Design 错误弹窗显示具体原因，避免工作区隐藏 message 浮层后超限/不支持等错误不可见；请求取消不弹错误。

结构和数据导出迁入 useDataExport，表单管理不再持有导出请求或普通查询截断数据。
