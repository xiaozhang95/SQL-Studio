# 对象树数据构建

`buildExplorerTree(connections,snapshots,expanded,search)` 返回 nodes、loadedKeys、expandedKeys 与 byKey。仅构建已展开层级的纯数据，折叠分支不创建字段/索引/外键节点，不生成 React 元素或菜单。titleRender 只渲染可见节点，右键时才创建菜单。空连接分组、已加载的数据库/Schema 列表和表、视图、字段、索引、外键分类使用 `empty-*` 叶节点提示，统一不可选中；未加载与失败状态继续等待请求或保留重试。空视图分类始终保留，外键分类仅在引擎返回外键元数据或对应错误时提供。空态 key 包含父分支的连接、数据库、表或 schema，避免相邻空 Schema 的提示互相覆盖。

`explorerQueryScope(node,connected,layout?)` 从已连接的连接节点提取连接，或从数据库及下级可见节点提取连接、库及 schema；无有效目标返回 undefined，表不作为查询预选项。

所有身份包含原始连接/库/表/字段。搜索匹配分组、连接名、主机与端口、SQLite 文件路径及已加载对象。expandedKeys 结合有效的已保存展开项与本次搜索的匹配路径。输入关键词不会自动读取折叠的未加载分支，清空搜索恢复保存的展开状态。pendingLoads 为显式展开且尚未加载的分支提供请求入口，缓存仍由 useDatabaseObjects 管理。

第八参数 groupLabel 可选，缺省原样返回名称。调用方提供当前语言的分组显示标签后，搜索同时匹配原名和标签。节点 title、owner 与 key 仍保存原始名称。可选的第九参数 t 翻译库状态、主键和索引悬停提示中的应用文案，缺省显示中文。库名、字段名、索引名及数据库注释原样展示。新建查询取选中节点范围时沿用相同的搜索匹配方式。

连接为 error 时也加入 loadedKeys，表示本次加载结束，避免 Tree 对已展开失败节点自动重复加载。错误子节点携带快照中的失败原因及显式重试入口，供对象树在连接下方直接显示。连接状态和操作门禁仍使用 snapshots.status。

第七参数 closedDatabases 传入各连接显式关闭的库名；数据库节点 databaseState 使用共享 databaseOpenState，包含未打开、正在打开、已打开、打开失败。状态来自该库元数据生命周期，独立于父连接与折叠状态；tooltip 展示状态，失败原因由对象树登记到页面顶栏。仅列出库名时默认未打开，成功加载空库同样已打开。

索引节点接受 primary? 主键标志，不以 PostgreSQL 实际索引名推断主键；schema/table 完整身份由元数据原样传递。外键只在返回该元数据的表下显示，叶节点悬停展示引用对象、列映射及更新删除规则。

第五参数 layouts 按 connectionId 提供可选 DatabaseExplorerAdapter。带布局的连接使用 snapshots.schemas 的真实 schema 列表与已加载表分组，空 schema 仍保留；schema 与类别 key 包含 schema，表 key 保留原完整身份。仅展开 schema/类别创建下级节点，搜索支持空 schema 名称。无布局引擎保持原层次。

第十参数 `functionScopes` 按连接提供可选的 `database` 或 `schema` 函数范围。函数分类随父节点展开，函数叶节点 key 包含连接、库、函数 ID 及可选 Schema。列表尚未请求时加入 `pendingLoads`，空列表和读取失败各自显示空态或重试。搜索匹配已经加载的函数名和签名。
