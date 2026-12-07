# 用户状态配置格式

开发环境默认目录为用户主目录下的 `.sql-studio-dev/state/`，打包发行环境使用 `.sql-studio/state/`，对应环境的 Go 服务和 Electron 共用配置。直接 `go run main.go` 默认开发环境，桌面构建将后端默认环境设为 production；`SQLDESK_ENV=development|production` 可显式选择 Go 环境。`SQLDESK_STATE_DIR` 可指定状态目录，`SQLDESK_DATA_DIR` 可单独指定连接目录，默认与状态目录相同。Electron 的 `SQL_STUDIO_DATA_DIR` 覆盖桌面数据根。存储仅读写当前目录和最新格式，不在开发和发行目录之间自动迁移。每个目录由一个后端进程使用。

| 文件 | 当前内容 |
| --- | --- |
| workspace-index.json | v2 页面、内容引用、查询范围与布局轻量索引 |
| workspace-parts/<SHA256>.json | 按页保存的 SQL 草稿与结果 |
| history.json | 各连接最近50条执行历史 |
| appearance.json | theme/fontSize/language 界面偏好 |
| ai-models.json | 模型配置列表、使用处选择的记录和补全偏好 |
| connections.json | connections/groups 对象，数组顺序决定同组连接顺序，连接明确保存 type/group，密码为 AES-GCM 密文 |
| master.key | 连接加密密钥，不能缺失后覆盖已有连接 |
| agent/layout.json | 当前 mode/activeId/draft/expanded 布局 |
| agent/conversations/ | 当前 v2 manifest、轻量索引与消息/事件内容块 |

普通状态分区使用 {schemaVersion:1,revision,updatedAt,data,extensions?} 信封，业务内容只接受各自当前格式。GET/PUT /api/state/:section 以 revision 做 CAS，冲突409，不重试覆盖；连接、工作区与 Agent 使用各自专用接口。

首次文件缺失初始化当前默认值：空 v2 工作区、空历史、system/standard/zh-CN 界面偏好、空模型列表、只读 Agent 布局。外观仅应用包含有效主题、字号和语言的当前格式，语言支持 zh-CN/en-US。工作区首次创建当前索引。后台加载失败时使用本次会话默认值，保留磁盘文件。新建连接的空分组输入使用当前默认分组。

每个分区最多32MiB内容，状态文件最多33MiB；0600临时文件 Sync 后同目录原子替换，目录0700。Windows权限取决于当前目录 ACL。connections.json 与 master.key 须一起备份；公开连接接口不返回密码，模型配置接口逐行清除 Key，`ai-models.json` 含本机保存的明文 Key。普通状态接口禁止访问连接文件与废弃密钥分区。

工作区普通编辑和执行历史按防抖策略保存。每次执行结束时，工作台立即提交该页草稿和最终结果，提交成功后展示最终结果。若保存失败，结果区显示原因并保留当前页面的结果。冲突时重新读取服务端最新配置，丢弃基于旧修订的待保存内容。后台保存不在顶部展示 loading。强制关闭可能丢失尚未提交修改。恢复不执行 SQL、不写业务数据库；查询草稿、结果和对话文本可能包含敏感内容。

工作区索引保存对象树分组及已打开连接各层级的展开、选中和滚动位置。页面刷新后按原布局重新加载元数据，同时加载活动查询页绑定连接的库列表。SQL 草稿和结果从保存记录读取。展开或选中变化尚未落盘时，当前窗口会话可短暂保留节点键与连接 ID，以便立即刷新时恢复。

工作区内容按散列保存，提交先发布分片再提交索引，读取校验散列；未引用内容按当前回收策略清理，不删除仍被索引引用的内容。Agent 只读写当前 v2 分片会话，不转换其他会话格式。
