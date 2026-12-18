# SQL 页面编辑器

界面固定文案通过共享 useTranslation 跟随已保存语言切换；SQL、用户输入和数据库返回内容按原文展示。

打开连接失败时，内容顶部和已展开的左侧连接节点显示原因。查询工具栏提供「重试连接」，可访问说明包含完整原因，点击后展开对应连接并重试。表列表、SQL 导入和 AI 偏好保存错误通过共享 ErrorNotice 展示。

补全配置由 useSQLCompletion 按当前连接组织元数据，并调用数据库适配器 completion 构造；组件不导入具体 MySQL 方言。局部 contextSQL 只保留本区域右键菜单的选区快照。

编辑器 basicSetup 与 onUpdate 桥接保持稳定身份，桥接在布局 effect 更新最新回调；避免每次输入、loading 更新或树状态变化都触发 UIW 全量 reconfigure，同时保持当前页面的 SQL 和布局回调正确归属。

[组件索引](../README.md) · [源码](index.tsx)

仅在 kind=query 的主页面内展示，页面导航与关闭行为由 workspaceTabs 管理。本组件负责连接/库选择器、运行/取消、导入/导出、历史工具栏和 CodeMirror。

每页范围由 model 管理，SQL 由当前 CodeMirror 实例持有并批量同步至 model；切页恢复草稿。左侧树与选择器独立，仅共用元数据缓存。连接必须成功加载结构才允许运行，切连接清库表，切库清表；没有表下拉。补全保留主题，编辑器使用系统默认字体，工具栏距编辑区留出 12px，正文底板在亮色使用浅灰底，在暗色透出微蓝的近黑画布，当前行叠加半透明灰底，固定行号栏使用实色主题底以遮住横向滚动的代码。双击或拖选时显示主题蓝选区。支持 Ctrl+Enter，结果页快捷键不会执行旧 SQL。

工具栏和编辑区共同保留 280px 高度。工具栏多行折返时，代码区至少保留三个控件的高度，面板内可滚动。查询结果在同一页面编辑器下方展示，重复执行替换该页最新结果，不创建额外标签。当前页执行时显示取消，其他页面执行时只应用全局操作锁。请求不传行数；MySQL/PostgreSQL SQL 窗口均显式传 allowWrite=true，支持 DDL/DML；PostgreSQL 支持 RETURNING。

补全与优化使用共享的默认模型，可在系统设置的模型列表或 AI 助手模型菜单切换。后续操作为导入、导出、执行历史。导入本地 UTF-8/BOM SQL 并新建查询页，不上传、不自动执行；导出当前页完整 SQL，空白时禁用。历史读取当前查询页连接，打开时重置搜索。

工具栏左侧为连接/数据库（及 Schema）选择器；「运行」使用中性底板的播放图标按钮，平台快捷键通过可访问属性提供。执行中使用红色图标按钮取消执行。右侧依次为 AI 补全与优化、导入、导出、执行历史。AI 补全使用闪光图标、文字与小号的 [共享 Switch](../../../../components/switch/README.md)。优化、导入、导出和执行历史使用同一组 [ToolbarButton](../toolbarButton/README.md) 图标按钮，按钮之间统一留 4px。AI 补全开关位于图标组左侧，并与按钮垂直居中。连接失败时的重试入口位于运行操作组。编辑器与代码预览使用系统默认字体并随界面字号偏好缩放。功能名称通过 `aria-label` 提供，保留键盘、禁用、加载和危险语义；普通按钮和选择器共用 Dock 的主题细边和主题色交互阴影。

编辑区右键菜单操作仅针对打开菜单时捕获的选区，空选区、未连接或执行中时禁用运行。MySQL 和 MariaDB 提供带代码图标的「作为单条 SQL 运行」，供选中完整存储程序时使用。带有序列表图标的「在事务中运行 INSERT」用于选中两条以上以 INSERT 开头的语句。普通运行按引擎切分，三种操作共用当前页面范围和工作区执行接口。

SQL 补全浮层跟随光标，并在底部空间不足时向上展开。候选列表复用工作台的半透明卡片与主题蓝选中态，字体、字号、字重和行高与当前编辑区一致。关键字与数据库对象等类型使用 Ant Design SVG 图标，不使用 emoji 或斜体详情。

外层容器与工具栏布局使用组件 style。页签到工具栏、工具栏到编辑区均留 8px，与 Redis 和表设计对齐。编辑器、行号和 AI 建议外观由 [editorAppearance](../../utils/editorAppearance/README.md) 的 EditorView.theme 扩展提供。补全展示由 sqlCompletionSelect 提供，[useSQLCompletionPopup](../../hooks/useSQLCompletionPopup/README.md) 通过 CodeMirror 扩展隐藏被替代的原生列表。

运行按钮、Ctrl+Enter 与右键选区执行共用多语句流程：只切分选中的 SQL（未选中则为完整草稿），依次执行，在本页结果选择器查看每条输出；失败或取消后停止后续语句。

执行快捷键由 useWorkspace 在捕获阶段接管，不触发 CodeMirror 的插入空行命令；原选区和 SQL 文本保持不变。

页面重新挂载时通过 getEditorHistory(activeTab) 初始化该页撤销/重做字段，当前主题和补全仍采用新页面配置。切页不丢撤销；关闭页释放历史，浏览器刷新不恢复撤销。

补全 schema 仅使用当前连接的数据库命名空间；选库自动加载表/视图，以 defaultSchema 提供无前缀表名补全，并复用缓存字段。扩展通过 useMemo 稳定配置，输入 SQL 不反复重建语言扩展。编辑器选区与滚动通过 onEditorReady/onEditorUpdate/rememberEditor 随工作区索引保存，恢复不执行 SQL。

保存可用模型后，范围选择右侧显示代码补全开关和优化按钮，优化统一使用 BulbOutlined 灯泡图标，与选区右键菜单保持一致；组末用竖线与导入/导出/历史分隔。共享配置尚未返回可用默认项时，控件禁用并提示到系统设置保存默认模型。优化沿用整页优化及预览/应用逻辑，选区优化仍在右键菜单。补全开关即时保存到共享配置，加载时禁用，请求完成后刷新当前偏好。请求中在编辑器右下角显示 loading，续写可用 Tab 接受、Esc 关闭。生成的 SQL 由用户自行执行。

Schema 选择通过 selectObject 的第四参数传入显式连接/库范围；AI 接收实际连接类型，补全和执行共用该页面 schema。

编辑器挂载身份仅绑定页面，不绑定全局 running。关闭无关库/连接、打开对象弹框及执行状态切换只更新控件状态，保留 CodeMirror 实例、选区、滚动与撤销。

编辑器value仅提供挂载初始SQL，后续输入由CodeMirror持有；不注册逐字onChange全文序列化，onUpdate提交不可变文档和布局到useWorkspaceEditor缓冲。hasSQL只在空/非空之间变化，按钮使用当前实例执行/导出。历史和AI应用继续走事务；失焦、卸载及切页同步草稿。组件仅按页面ID重挂载，连接/库变化只更新补全扩展，保留当前文本和撤销。

SQL 语法候选使用 sqlCompletionSelect 的 Ant Design Select；useSQLCompletionPopup 将 CodeMirror 候选、当前项及光标位置同步给下拉，保留 Ctrl+Space、上下键、Enter、Escape 和鼠标选择；不会替换补全来源或编辑器焦点。Tab 的普通编辑行为由 [editorKeymap](../../utils/editorKeymap/README.md) 提供，空选区在光标处插入制表符，有选区时缩进所选行。
