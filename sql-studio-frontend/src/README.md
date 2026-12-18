# 前端源码

开发前阅读并遵守 [前端开发规范](../../docs/FRONTEND_STANDARDS.md)。全局控件约定统一使用 appearance；数据库能力通过 databases 入口分派，页面和公共组件不承载引擎专属实现。

进入后恢复本机工作区配置，没有记录时默认无查询标签；无查询标签时隐藏编辑器与执行工具栏，空白区展示操作提示，对象浏览结果独立展示；对象树双击数据库只展开/折叠，数据库右键可查看结构，双击表加载数据。业务表单复用 [horizontalForm](constant/appearance/README.md)，窄屏保留左侧标签和右侧控件。对象树和查询下拉统一使用线框数据库图标。树的普通行和未打开的库图标使用主题正文色，正在打开或已打开的数据库以蓝色图标标示，选中行使用主题选中底色与主题正文色。树高亮与查询下拉范围相互独立，连接根节点、选择器和弹窗统一使用带圆角底板的官方引擎图标。连接已打开时在白色圆角底板上显示品牌原色，亮色下底板带轻柔外阴影，未打开时在灰色底板上显示同一图标的白色版本。选中行保留上下留白。

- [页面](pages/README.md)：工作区与页面私有组件/hooks。
- [公共 hooks](hooks/README.md)：主题、语言、分页与共享状态。
- [上下文](contexts/README.md)：已应用的界面语言、亮暗模式、页面错误和导航锁。
- [配置](constant/README.md)、[契约](typings/README.md)、[服务](services/README.md)、[工具](utils/README.md)。
- [数据库图标资产](assets/databases/README.md)。
- [数据库实现与适配器](databases/README.md)。

App.tsx/main.tsx 为框架入口；App 组合全局 [DesktopTitleBar](components/desktopTitleBar/README.md)、[AppRail](components/appRail/README.md) 和页面内容。页面及组件布局使用 `style`、`styles` 和 `theme.useToken()`，Flex、Space、Divider 等组件提供通用布局。[app.scss](app.scss) 保留基础全局、跨模块交互和必要的 Ant Design 原生覆盖。局部交互与响应式规则由所属模块引入同目录 `index.scss`，使用业务类或组件语义类限定作用域。入口加载 antd/dist/reset.css 和 app.scss，SQL 编辑器与代码预览通过 EditorView.theme 继承系统默认字体并随界面字号偏好缩放。SQL 编辑器的当前行和行号栏共用由编辑区底色派生的浅灰高亮。每个操作面只设置一个 primary 主操作，其余使用 default/text/icon；普通标签使用中性色，信息提示沿用 Ant Design 信息色。表操作位于对象树右键菜单，主区域按页面标签切换，标签末尾的加号用于新建查询。

工作台、AI 助手、监控和同步的页面错误由共享 [PageErrorBanner](components/pageErrorBanner/README.md) 在内容上方以卡片显示，重复原因合并，长错误在消息区内滚动。打开已保存的数据库连接失败时，左侧对象树在对应连接下方显示原因和重试入口。弹框及抽屉在内容区使用 [ErrorNotice](components/errorNotice/README.md)。[request](utils/request/README.md) 提供请求体超限和服务连接错误的统一文案。

App 先读取界面偏好再挂载业务页面，确保业务请求携带已恢复的语言；偏好读取失败时使用当前默认值。JSON 与 SSE 请求统一发送 Accept-Language，后端按请求语言返回系统提示，响应 Content-Language 标明所选语言。SQL、数据库返回内容和用户命名不参与翻译。

Modal 共用主题浮层底色和外边框。标准弹框和确认框以留白分隔内容，连接与系统设置的分栏弹窗使用共享布局分隔线。常规确认按钮使用普通按钮配置。[查询结果导出](pages/workspace/components/resultExport/README.md)的格式选项复用文字按钮的圆角、边框和选中态。

删除数据行、Redis 键、AI 会话及清空执行历史使用 [DeleteDialog](components/deleteDialog/README.md) 确认目标与范围。库表对象使用业务弹框，模型和字段草稿使用 [DeleteConfirmation](components/deleteConfirmation/README.md) 气泡。

Ant Design 原生选择器覆盖集中在 app.scss；App 不覆盖 placeholder、文字和图标原色。运行工具栏右侧通过 useSQLImport 导入本地 SQL 文件，并可导出当前标签完整 SQL。查询页和对象页共用一层带图标的主页面页签。圆角按尺寸分层，标准表单控件、文字按钮和页签用 8px，工具栏图标按钮和标签用 6px，导航入口与内嵌区域用 10px，外层卡片和弹框用 15px。工作区编辑器与结果面板使用 Card + Dock 卡片。查询工作区、AI 助手、监控、同步和设置共用 Dock 控件样式。实体按钮、卡片页签、标签和带边框的表单控件共用细边框，语义颜色随主题配置。亮暗主题的卡片、按钮与 AI 提问气泡使用底色和边框分隔，Popover 与下拉等浮层使用共享主题色阴影。结果字段类型使用浅色文字，NULL 使用浅色斜体，除行号列外表格文字统一左对齐，数字使用等宽数字；这些文字与其他界面文本一样跟随全局字体和字号。结果栏显示毫秒耗时文本和成功或失败图标。等宽等高的结果集选择器和筛选框分别位于右侧状态和操作图标的左边。

对象栏、会话栏、Redis 键浏览和活跃频道共用 [SidebarControls](components/sidebarControls/README.md) 的标题行、搜索行和 16px 水平内边距，搜索行上下无分隔线。Redis 键和活跃频道随输入自动按名称模糊筛选。工作区页签栏、查询与表设计工具栏及正文共用 `paddingSM` 左右留白。页签到工具栏留 8px，SQL 工具栏到编辑区留 12px，其余工具栏到正文留 8px。消息及底部条数栏沿用 16px 左右留白。摘要统计、摘要表和结果表共用 `paddingSM` 左右留白，摘要表和结果表使用内嵌边框。树使用 28px 内容行与 2px 行间距，结果表和执行历史使用 Ant Design 标准表格尺寸、吸顶表头和水平分隔线。

工作台结果表用虚拟滚动连续显示全部返回行并在结果状态栏显示条数。AI 助手的数据结果也连续显示，超过 10 行启用虚拟滚动。执行历史、消息和摘要都使用连续虚拟滚动。左侧对象栏与Agent历史栏共用可拖动宽度（200–560px，默认272px），双击恢复默认，在任一页调整后切换页面保持一致，宽度随工作台轻量布局索引保存并恢复。

连接 Select 使用原生默认尺寸，工作台连接、数据库、Schema 范围选择的宽度上限为 240px，按编辑面板宽度收缩并换行；连接图标为 18px，避免撑高控件。输出区由 resultTabs 展示数据结果标签，无列执行回执归入消息/摘要，超过 8 个结果集时用下拉切换，SQL 在消息/摘要中高亮并支持复制。连接表单支持输入或选择分组，新建预选“默认分组”，留空时使用默认分组；分组随连接配置保存，左侧树以文件夹整理，组内连接可右键编辑更换分组。

没有保存记录时主页面为空；从数据库右键打开结构页，双击表创建独立数据页，查询页的 SQL 与最新结果共用一个标签。历史入口只在 SQL 页面，加载该页面连接的记录；载入追加到当前编辑器并标注历史来源。右键可执行选中 SQL，补全弹层沿用系统 Select 的视觉，树折叠按钮无背景。

完整草稿和选区支持多条 SQL。前端在引号和注释之外识别语句分隔符，MySQL 和 MariaDB 也识别 `DELIMITER`。MySQL、MariaDB、PostgreSQL、Oracle、达梦、SQL Server 和 SQLite 的多语句在同一会话执行。GreptimeDB 顺序调用单语句接口。每个数据集可在同页标签或下拉选择器查看，消息、摘要与执行历史按语句保存。同会话批次结果需通过原脚本重跑。失败或取消停止后续语句，保留已完成结果。

页面/范围/布局由 Go 保存为配置目录下的轻量索引，草稿和结果按页独立保存并按需读取，已保存的非活动内容释放内存。历史和界面偏好（主题、字号、语言）使用独立配置分区。工作区存储不使用 IndexedDB，也不保存连接密码。恢复不自动执行 SQL，后台保存不在顶部展示 loading，后台配置保存冲突后重新读取服务端最新快照。执行成功或失败在当前页面的结果和消息中展示。

- [AI 服务商适配器](ai/README.md)：品牌配置、模型发现和调用入口。

MySQL 和 MariaDB 对象树按“数据库 → 表 → 表名 → 字段/索引”组织；PostgreSQL 在数据库下增加 schema 层，再展示表/视图分类和对象名，展开表按需读取元数据，主键用钥匙图标。索引悬停显示唯一性、类型和组成字段；视图维持既有功能，独立分组。

- [数据库Agent](agent/README.md)：Ant Design X 聊天、工具调用及逐次写入确认；SQL 卡片与回答操作可通过 [openQuery 服务](services/openQuery/README.md) 打开到工作区查询页。
- [公共组件](components/README.md)：工作区和Agent共用的展示能力。

工作台、AI 助手、监控和同步直接展示业务内容。全局 [AppRail](components/appRail/README.md) 提供页面切换、主题切换与系统设置入口。监控、同步和 AI 页的会话加载/执行通过 [navigationLock](contexts/navigationLock/README.md) 暂停 Rail 页面切换。

Electron 退出由工作区的 useDesktopExit 接入原生关闭事件，从任一功能页回到工作区，按当前标签逐项处理。非空查询分别提示“取消 / 不保存 / 保存”，空白查询直接关闭，每次仅保存该页内容，关闭后切到下一页；未提交对象修改按页确认。准备阶段暂停自动保存并通过 inert 锁定工作区交互，标签保持可见；全部标签处理完后，App 使用统一 ContentLoading 挂起页面并释放全部连接，提交空工作区。取消或失败保留当前和未处理标签，已关闭项不恢复。默认及自定义连接分组保留原展开/收起状态，只收起连接、数据库及后代。普通 Web 不增加退出确认或清理逻辑。

工作区、监控、AI 助手、弹窗和普通控件的边框与分隔线共用主题中性色。Typography 正文、标题、次级说明和 Statistic 指标标签共用主题的全局正文色 `colorText`。亮色主题的正文、辅助说明及普通图标使用实色黑 `#000`，占位与禁用状态使用实色灰。

页面导航由 useAppSection 通过 History API 管理，工作区使用 `/`，AI 助手使用 `/agent`，监控指标使用 `/monitor`，同步数据库使用 `/sync`。pushState 切换不刷新整页，popstate 同步前进、后退，工作区保持挂载。开发时由 Vite SPA 入口提供页面，发布时 Go 显式注册这些页面路径，资源缺失及未知 API 仍返回各自的 404。

系统设置入口固定在全局 Rail 底部，弹框采用左侧图文导航（208px，AI/通用分组），包含「模型配置」「外观设置」「语言设置」「关于软件」，宽 920px，正文高度上限 552px，切换分类时保持高度，较矮视口下按布局规则收缩。右侧模型配置展示模型卡片和左对齐的中性填充添加按钮。点击模型卡片的信息区可切换默认模型草稿，当前项使用主题蓝底。添加或编辑时选择供应商，输入 Key 后加载模型，未选择时默认选中列表第一项。编辑和刷新保留已有选择，同供应商可添加不同模型。外观页展示主题与字号卡片，语言页展示简体中文与 English 卡片。关于页显示当前版本，检查更新和查看控制台仅在 Electron 中提供。设置草稿由底部统一保存，取消或关闭放弃未提交修改。保存冲突时应用服务端最新外观，弹窗保留未提交草稿并显示失败提示。App 使用 LanguageContext 与 XProvider 同步业务文案、Ant Design 和 Ant Design X 控件语言，日期语言同步 dayjs。英文案集中在 constant/translations，组件与 hooks 经 useTranslation 订阅已应用语言。SQL、数据库内容、模型回答和未知错误原因保留原文。

系统设置在 Ant Design xs 断点使用带可访问名称的图标分类栏。新建连接左侧选择数据库类型、右侧填写表单，窄视口把类型列表收为顶部下拉框。编辑连接保持原引擎。连接和系统设置共用模糊遮罩。连接弹窗居中，系统设置沿用 Ant Design 默认位置。

[主题配置](constant/theme/README.md) 使用 Ant Design 的亮暗算法，主色种子取自 Logo 底板的蓝色 `#2569DF`。基础字号 small/standard/large 为 12/14/16px，默认 14px。全局控件使用 Ant Design `middle` 标准尺寸，标准按钮和输入框高 30px。[共享 Switch](components/switch/README.md) 默认使用 `small`。普通文本、页签、按钮、输入控件、表格及编辑器跟随全局字号，Tag 和 Badge 的小号文字沿用组件默认比例。Tag 全局使用 `solid` 实色变体。输入框、数字输入、下拉和日期时间字段在默认、悬停及聚焦状态下共用主题中性边框。普通布局及重复卡片和图标分别归组件 style/styles 与公共组件，app.scss 保留基础、原生结构与共享交互覆盖。

Ant Design Alert 的亮暗色底色和描边共用 [主题配置](constant/theme/README.md)。转储和同步的说明使用无可见描边的信息提示。

滚动条横纵统一 6px、圆角滑块、透明轨道；亮色灰色滑块、暗色半透明白色滑块，悬停加深。原生滚动条及虚拟表格、对象树的模拟滚动条在 app.scss 统一适配。

Electron 标题栏、Dock 与主页面共用同一画布。暗色使用微蓝的近黑底色，亮色在四角与中心叠加淡蓝渐变。亮色模式的中心渐变在面板及工作区内嵌底板上按窗口坐标连续绘制。外侧留白随窗口宽度缩放，基础值为 `clamp(8px, 1vw, 16px)`。桌面内容的顶部留白在此基础上收紧，Windows/Linux 减 10px，macOS 减 4px，最少留 4px，使标题下方的视觉间距接近卡片底部。SQL、Redis 和表设计的页签、工具栏与正文位于同一面板，结果区和对象栏各自独立。Redis 工具、AI 会话、监控与同步按操作面使用卡片。Ant Design Card 通过 [ContentCard](components/contentCard/README.md) 复用外观。复杂面板用 `cardDockStyles(theme.useToken().token)` 将样式应用到原有滚动与交互容器。AI 正文与输入区使用同一左右内边距，过程、代码和确认使用二级卡片。

树节点和表格选中行共用比 SQL 编辑器当前行更明显的[主题选中底色](constant/theme/README.md)。当前 AI 会话、监控页签和普通下拉选项的激活项为蓝底白字。Dock 当前项使用主题蓝底、白色线性图标和蓝色状态点。工作区和结果页签使用 30px 控件。顶部工作区的激活页签使用由中心向外渐暗的半透明主题蓝，结果导航的激活项使用实色主题蓝，两处均使用白字。结果导航与右侧状态在窄面板中自动换行。设置选项保留原生 Radio 的键盘语义，勾选图标显示当前选项。选中前后共用底色和边框。

Radio、Checkbox 与 Switch 沿用 Ant Design 的主题主色。侧栏标题、查询工具栏和表单弹窗复用 appearance 与组件令牌。工作台「运行」使用中性图标按钮。AI「发送」、同步当前步骤的「同步检查」或「开始同步」、设置与连接「保存」分别是各操作面的唯一 primary 主操作。

根 Provider 使用 [appearance](constant/appearance/README.md) 统一浮层卡片与 Modal、Drawer 的 14px 背景模糊遮罩。原生 Modal 和 AntApp 确认按钮默认为 default。桌面退出时的查询保存使用 primary，写入确认可使用 warning 按钮。主按钮颜色由主题算法派生。按钮沿用 Ant Design 的交互状态，并通过组件主题关闭焦点描边。亮色使用浅灰画布、白色卡片和浅灰控件形成层级。工作台的灰底编辑区与近白结果表身独立于各自的工具栏。亮暗主题的交互阴影用于焦点、部分控件的按下状态和保留投影的选中态，亮色强度更轻。蓝底激活项静止时无阴影。校验沿用 Ant Design 语义色。工具栏保留 text/link 类型及危险和禁用语义。
