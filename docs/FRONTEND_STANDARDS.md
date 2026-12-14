# 前端开发规范

本文件记录用户确认的前端规范，适用于新增功能和维护现有模块。前端任务使用 [sql-studio-frontend skill](../.agents/skills/sql-studio-frontend/SKILL.md)，开发前与 [源码索引](../sql-studio-frontend/src/README.md) 和目标模块 README 一起阅读；用户最新明确要求优先。

## Ant Design 与样式

布局分隔线、弹窗与表格使用主题中性色。`colorBorder`、`colorBorderSecondary`、`colorBorderDisabled` 和 `colorSplit` 在同一主题下使用同一中性色。输入框、数字输入、下拉和日期时间字段沿用主题中性细边框，悬停或聚焦时增加柔和外阴影。校验状态使用对应语义色。填充式控件在错误和警告状态下持续显示对应语义色边框。Ant Design 组件通过主题令牌控制焦点外观。Button 的 `lineWidthFocus` 为 0。普通按钮、主按钮和工具按钮在键盘聚焦时共用主题色交互阴影。图标操作通过 `aria-label` 提供名称，需要补充错误或禁用原因时使用可访问说明。操作名称无需悬停、聚焦或点击文字浮层。单选和复选的空框与其他表单控件共用主题中性描边，禁用态沿用组件主题。焦点细线显示在可见控件上。同一边界由一处绘制。Dock 和外层卡片共用主题底板和 1px 外边框，亮色为实白，暗色为半透明。亮色主题用浅灰画布、白色卡片和浅灰内嵌面及控件表达层级。结果的表头为浅灰，表身为近白。静止卡片、按钮与展示型消息气泡依靠底色、留白和边框区分。Popover、Select 下拉等浮层共用主题色外阴影，交互阴影使用主题主色，亮色用 14%，暗色用 18%。主题蓝底控件的静止激活态无阴影。实体选中项的边框透明。项目的常规实体按钮、卡片页签、状态标签以及带边框的表单控件复用 Dock 主题的圆角和细边框。卡片、缩略预览、普通按钮和表单控件的中性描边共用 `colorBorderSecondary` 对应的实色。列表、下拉选项和轻量导航共用中性悬停底色。左侧 Dock 悬停时保留当前底色。页面与弹层内的可用按钮在支持悬停的设备上默认放大到 `1.03` 倍，过渡为 `160ms`。原生按钮、Ant Design Button 和按钮式单选项共用这项动效。系统设置和连接表单内的操作按钮悬停时保持原尺寸。文字和图标保持原尺寸，动效遵循系统的减少动态效果偏好。实体操作按钮和表单控件悬停时保持底板。悬停反馈沿用各控件的底色或缩放。主题色阴影用于焦点、部分控件的按下状态和浮层外框。普通按钮按下时保留中性边框，使用底色反馈。树节点与表格选中行共用淡色底板。亮色由画布底色混入 5% 的主题主色，暗色由容器底色混入 9% 的基础文字色。SQL 编辑器的当前行使用半透明高亮，固定行号栏使用实色主题底以遮住横向滚动的代码，选区沿用独立的主题蓝背景。树和可滚动页签在裁剪边界内保有各自的留白。Select 选项的焦点与按下阴影使用浮层已有的水平留白，浮层外框使用共享主题色外阴影。页签、Dock、会话、菜单、下拉选项、连接弹框与系统设置等沿用原有主题激活色。悬停时保留选中颜色。工作区与结果页签使用卡片内边界，其余 Tabs 沿用原生分隔线。

1. 以 Ant Design 组件为底座，使用 [主题 token](../sql-studio-frontend/src/constant/theme/README.md) 和项目设计令牌统一颜色、字号、间距与状态。亮暗主题共用 Logo 放大镜的蓝色 `#2569DF` 作为主色，主题算法派生交互色。信息色沿用 Ant Design 默认令牌。全局页面切换、主题切换和系统设置由浮动 AppRail 承载。业务上下文与操作位于本页工具栏、页签栏或侧栏。主页面沿用 [Card + Dock 设计](../design/card-dock/README.md)，画布由 `studioCanvasStyle` 派生，卡片材质由 `cardDockStyles` 派生。
2. 能通过组件参数、`style`、语义化 `styles` 表达的布局和受控状态样式，放回所属组件，不集中堆进全局文件；组件内的颜色、圆角、间距和尺寸优先读取 `theme.useToken()`，简单排版优先使用 Flex、Space 等原生组件；样式对象用 `CSSProperties` 或组件公开类型约束。Ant Design 原生覆盖仅放 [app.scss](../sql-studio-frontend/src/app.scss)。全局基础规则及跨模块共用的控件状态保留在该文件。单个模块专用的媒体查询、容器查询、伪元素和悬停等选择器放同目录 `index.scss`，由使用方直接引入，以模块专属类名限定范围。优先使用组件的语义化 `classNames` 定位内部元素。第三方控件有原生样式 API 时优先使用，例如 CodeMirror 的 EditorView.theme。
3. Ant Design 组件统一继承全局标准尺寸 `middle`。唯一的默认尺寸例外是开关，业务界面统一使用 [共享 Switch](../sql-studio-frontend/src/components/switch/README.md)，默认 `small`。同类组件使用相同的尺寸、边框、圆角与颜色令牌。全局约定放 [appearance](../sql-studio-frontend/src/constant/appearance/README.md)，页面专用尺寸放对应页面 constant；优先使用 Ant Design token，不另造颜色体系。
4. 成功/失败语义色、Alert 的状态底色和描边、表格外观等已确认要求集中配置后复用。标准表单控件、文字按钮和页签使用 Ant Design 的 8px 基础圆角，方形图标按钮使用派生的 6px 圆角。导航入口、二级卡片和内嵌区域用 10px，外层卡片和弹框用 15px。按钮式单选项与文字按钮共用完整圆角和边框，一体式输入控件沿用原生接缝，独立的刷新按钮使用标准圆角和紧凑间距。标准弹窗以留白分组，分栏弹窗使用 `layoutDividerBorder` 表达结构边界。共享配置同时核对亮暗主题和所有使用者。
5. **每个操作面只设置一个 primary 主操作。** AI「发送」、同步当前步骤的「同步检查」或「开始同步」、设置与连接「保存」使用 primary。工作台「运行」沿用 Dock 中性图标按钮。其余操作使用 default、text 或图标按钮。Modal/AntApp 确认按钮默认为 default，桌面退出时的查询「保存」使用 primary，写入确认可使用 warning。
6. **业务表单统一左侧文本标签、右侧输入控件。** 业务 Form 通过 [horizontalForm](../sql-studio-frontend/src/constant/appearance/README.md) 设置标签列和控件列，标签右对齐并按内容选择列宽。窄屏标签最多占 45%，长标签在列内换行。标准字段沿用 Ant Design Form 默认间距，单行校验提示使用输入下方的空间。新建/编辑连接、AI 配置、数据库/Schema/表管理及引擎专属属性表单均遵守。帮助说明和长名称放右侧内容区，表格内无标签单元格沿用紧凑布局。
7. **普通界面文本沿用系统和 Ant Design 默认字体。** Typography 正文、标题、次级说明与 Statistic 指标标签共用全局正文色 `colorText`。亮色主题的正文、辅助文字和普通图标统一使用实色黑，输入占位和禁用状态使用实色灰，链接及状态文字使用语义色。提示、错误详情、消息、摘要、表单及表格使用组件默认字体和文字层级。基础字号默认 14px，外观设置提供 12、14、16px。页签、按钮、输入控件、表格、结果状态及分组标题跟随 `--ant-font-size`，标题与次级文字使用同源的字号层级。多行说明用普通文本容器配合 whiteSpace/overflowWrap，不能为了保留换行使用自带等宽字体的 pre/code。SQL 编辑与预览沿用现有统一配置，不因局部提示调整字体。

同一引擎的新建/编辑数据库表单保持相同字段顺序、标签宽度和控件列位置。编辑时库名行保留并禁用；PostgreSQL 不可修改字段使用 disabled，不能只用 readOnly。新建尚不支持设置的属性显示默认值提示并禁用，不注册校验或提交这些字段。

## 单一功能模块

删除数据行、Redis 键、AI 会话及清空执行历史使用 [DeleteDialog](../sql-studio-frontend/src/components/deleteDialog/README.md) 展示目标和影响范围。涉及库表对象的删除与清空使用所属业务弹框，保留完整名称校验。移除模型或表设计草稿字段使用 [DeleteConfirmation](../sql-studio-frontend/src/components/deleteConfirmation/README.md) 气泡。模型和字段草稿在对应设置或表结构保存后生效。确认按钮使用 default 类型，提交期间避免重复操作，失败原因在所属弹框或气泡中展示。

独立内容区的加载提示统一复用 [ContentLoading](../sql-studio-frontend/src/components/contentLoading/README.md)，沿用 Ant Design 的默认指示器、颜色、尺寸和字体。共用布局和必要的样式覆盖集中在 `app.scss`。

页面操作错误由 [PageErrorBanner](../sql-studio-frontend/src/components/pageErrorBanner/README.md) 在内容顶部使用带主题圆角和错误色描边的卡片，重复原因合并，长错误在消息区独立滚动。弹框和抽屉在所属区域展示。打开已保存的数据库连接失败时，对象树在该连接下方展示具体原因和重试入口。查询输出、对象树及聊天记录保留对应状态。HTTP 请求由共享 request 处理，413 展示请求体超限原因，网络或响应读取失败使用服务连接提示。

组件、hooks、常量/枚举、类型/接口、服务方法和工具按功能独立组织。每个实际功能使用一个目录，`index.ts` 或 `index.tsx` 为实现入口，旁边必须有 `README.md`，而非把多个无关功能堆进一个文件。

README 至少说明职责、导出接口、参数类型/可选值/默认值、返回值、调用方式及有影响的边界；异步模块补充错误、取消、缓存和状态归属，UI 模块补充受控值及回调。变更实现时同步文档和父级索引。App/main 为框架入口例外，不保留旧路径转发壳。

页面入口和外层组件只组合组件、传递 props、调用明确接口。请求、表单生命周期、业务状态和补全组织进入独立 hook；纯方法进入所属功能模块；展示组件不直接拼协议 SQL 或读取其他连接的可变状态。

仅页面使用的实现放该页面的 components/hooks/constant/typings 等目录；已有多个使用者的通用能力再进入共享层。模块内的相关私有 helper 保留在本功能内，避免为每个局部变量建立文件或创建无使用者的空模块。

## TypeScript 与共享定义

有业务含义且会复用的状态、枚举、默认值、尺寸、类型和配置应有明确名称并集中维护，使用只读常量，避免在组件中重复字符串和数值，也避免扩大为可变全局状态。

项目启用 `erasableSyntaxOnly`，使用 `as const` 常量对象加值联合类型表达枚举；使用 `interface`/`type`、泛型、判别联合、`Record`、`Pick`、`Omit`、`Readonly` 和 `satisfies` 描述契约及做穷尽校验。不用 `any`、双重断言或强行类型转换掩盖边界错误；网络和存储输入仍需运行时校验。

共享 API 契约维护在 [typings/database](../sql-studio-frontend/src/typings/database/README.md)，引擎枚举及能力契约在 [databases/typings](../sql-studio-frontend/src/databases/typings/README.md)。组件只消费需要的字段，不把整个业务层任意传递。

## 数据库按引擎拆分

[databases](../sql-studio-frontend/src/databases/README.md) 是统一分派入口；[MySQL](../sql-studio-frontend/src/databases/mysql/README.md)、[MariaDB](../sql-studio-frontend/src/databases/mariadb/README.md) 和 [PostgreSQL](../sql-studio-frontend/src/databases/postgresql/README.md) 分别维护各自的适配能力，每个实际模块都有独立 README。

数据库专属的配置、类型、接口、SQL 方法、补全、组件或 hooks 放到对应引擎内；存在实际专属样式对象时也归该功能。外部只通过 DatabaseAdapter 调用，不在通用组件中硬编码 MySQL 标签、3306、图标资源、方言或引号规则。新增引擎按同一契约注册，注册表做类型穷尽检查，不提前创建未支持引擎的空实现。

连接分组、HTTP 传输、SQL 文件下载和通用结果 UI 不依赖数据库方言，保留在通用层。只有确实存在引擎差异的行为才下沉到数据库目录，避免复制同一套请求接口和公共组件。数据库模块不能自行绕过后端的只读、权限、超时与数据限制。

## 验证

交付遵循 [项目交付前检查](../.agents/skills/sql-studio/SKILL.md#交付前检查)。格式化仅处理改动文件。功能迁移同步调用方、README、目录索引和回归入口。用户要求自动化检查时按范围运行 `pnpm lint`、`pnpm build` 或对应测试，`pnpm lint` 包含模块结构和本地文档链接检查。用户要求界面实测时，使用隔离数据核对亮暗主题、字体、长名称、换行、尺寸和伸缩布局。

新增连接、数据库和表只更新对应列表，不自动切换查询范围、选中或展开节点；对象变更仅刷新目标缓存，其他连接的展开/折叠保留。对象树使用虚拟滚动，滚动位置延迟保存，避免逐帧更新整个工作区。
