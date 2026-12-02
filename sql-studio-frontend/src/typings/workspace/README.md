# 工作区契约

[源码](index.ts)

QueryScope 保存连接/库/表；WorkspaceTab 保存页面 kind/id/title/sql。RunState/StatementRun 描述一批执行和各条结果。ResultView 保存语句索引与筛选，可选的 resultSetIndex 选择语句内的数据集，缺省取首个。HistoryItem 保存发起连接、SQL、时间、耗时和错误。

WorkspaceSnapshot 是运行时组合视图：页面、范围、当前常驻SQL/结果、编辑位置、树布局、结果高度、打开连接ID与执行标识；不包含连接密码或表单对象。持久化使用services/workspace的v2索引及独立内容；未加载页sql为空仅代表占位，不能作为空草稿写回。EditorLayout/ExplorerLayout 只保存视图状态，恢复不触发 SQL。

WorkspaceSnapshot.sidebarWidth 为工作台连接栏与Agent历史栏共用的可选偏好宽度，沿用原字段兼容旧快照；缺少或无效时使用默认272px，新保存的轻量布局索引记录用户在任一页调整后的宽度。

StatementRun.durationMs 为可选语句请求耗时（失败时仍记录）；RunState.startedAt/endedAt 为可选 ISO 时间，durationMs 为前端批次运行耗时。成功语句显示后端 QueryResult.durationMs，失败显示语句请求耗时；旧快照没有字段时显示未记录。只记录实际执行，不为未执行语句创建输出，刷新中断不伪造结束时间。

`workspacePageKinds` 包含表设计、视图设计、函数及存储过程定义页。设计页复用连接、库、Schema、对象范围，草稿由各页组件持有。过程定义页以 `table` 字段存放过程名称，函数定义页以该字段存放目录返回的函数 ID。各自页面类型解释对应身份。快照保存这些页面的描述与范围，恢复时仅加载定义。

RunState.scope 可选记录实际执行范围，用于刷新。旧快照缺少该字段时 SQL 刷新禁用。

StatementRun.database 可选保存该条语句实际请求的数据库，刷新优先使用它；旧结果回退批次范围。

HistoryItem.databaseType? 保存执行时引擎，用所属方言清理历史来源标记；旧记录缺少类型时兼容 MySQL。

QueryScope.schema?、StatementRun.schema?、HistoryItem.schema? 分别保存页面、已执行语句和历史的 PostgreSQL schema。旧快照缺字段兼容默认搜索路径；刷新优先使用已执行语句记录，切换库或连接清空 schema。

WorkspaceTab.resultStatus/resultSource 为轻量结果摘要，非活动结果释放后仍保留标签状态与来源；完整结果仅来自按页加载的RunState。
