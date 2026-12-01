# SQL Studio · Card + Dock UI

卡片与左侧 Dock 的早期交互原型。下方截图和交互说明对应此目录中的归档原型。应用当前的选中态、控件尺寸和弹窗布局以[前端开发规范](../../docs/FRONTEND_STANDARDS.md)及[前端源码索引](../../sql-studio-frontend/src/README.md)为准。

## 查看

- 直接打开 [index.html](index.html)。
- 或在当前目录运行 `python3 -m http.server 4174`，访问 `http://127.0.0.1:4174/`。
- 页面参数：`?screen=workspace|agent|monitor|sync|redis-keys|redis-pubsub&theme=light|dark&modal=connection|settings&settings=model|appearance|language|about`。

## 设计变化

- **左侧菜单去掉 Logo**：Dock 从页面顶部直接开始，不再放应用 Logo。
- **去掉顶部工作台区域**：没有全局标题/面包屑 Header；每页第一张卡片承载自己的模块信息。
- **主题色切换为当前代码主题蓝 `#2569df`**：主按钮、活动页签状态点、Dock 激活点、图表主线、同步检查等统一使用主题蓝。
- **颜色对齐当前代码**：
  - 亮色：画布 `#eeeeee`、容器 `#f2f2f2`、边框 `#e2e2e2`、选中 `#e6e6e6`、纯黑正文。
  - 暗色：画布 `#000000`、容器 `#141414`、边框 `#242424`、选中 `#303030`。
  - 控件高度 30px；普通界面沿用系统和 Ant Design 默认字体。
- **每一块都是卡片**：Dock、对象栏、SQL 编辑、结果区、AI 会话、监控指标、同步步骤都使用独立圆角卡片和背景间隙，不再用连续边框切块。
- **主题色阴影**。亮暗主题依靠底色和细边框区分卡片与普通控件。已有的选中、悬停和焦点阴影使用 18% 主题主色。
- **原型的设置选中态**：外观、字号、语言和默认模型使用勾选标记。当前应用的选项使用主题蓝底和白字，详见[系统设置](../../sql-studio-frontend/src/components/systemSettings/README.md)。
- **Dock 使用单色线性图标**：四个入口统一使用中性色线性图标；选中项切换为主题蓝实心底板 + 白色图标，并保留蓝色状态点，悬停使用中性灰。

## 页面

| 页面 | 亮色 | 暗色 |
| --- | --- | --- |
| 工作台 | [preview-workspace-light.png](preview-workspace-light.png) | [preview-workspace-dark.png](preview-workspace-dark.png) |
| Redis · 键详情 | [preview-redis-keys-light.png](preview-redis-keys-light.png) | [preview-redis-keys-dark.png](preview-redis-keys-dark.png) |
| Redis · 发布订阅 | [preview-redis-pubsub-light.png](preview-redis-pubsub-light.png) | [preview-redis-pubsub-dark.png](preview-redis-pubsub-dark.png) |
| AI 助手 | [preview-agent-light.png](preview-agent-light.png) | [preview-agent-dark.png](preview-agent-dark.png) |
| 监控指标 | [preview-monitor-light.png](preview-monitor-light.png) | [preview-monitor-dark.png](preview-monitor-dark.png) |
| 同步数据库 | [preview-sync-light.png](preview-sync-light.png) | [preview-sync-dark.png](preview-sync-dark.png) |
| 新建连接 | [preview-connection-light.png](preview-connection-light.png) | [preview-connection-dark.png](preview-connection-dark.png) |
| 系统设置 · 模型配置 | [preview-settings-model-light.png](preview-settings-model-light.png) | [preview-settings-model-dark.png](preview-settings-model-dark.png) |
| 系统设置 · 外观设置 | [preview-settings-appearance-light.png](preview-settings-appearance-light.png) | [preview-settings-appearance-dark.png](preview-settings-appearance-dark.png) |
| 系统设置 · 语言设置 | [preview-settings-language-light.png](preview-settings-language-light.png) | [preview-settings-language-dark.png](preview-settings-language-dark.png) |

### 工作台

对象树、SQL 编辑器和结果区各自独立成卡片；查询和结果页签使用主题蓝实心选中态，运行按钮使用无边框中性底板样式。SQL 编辑器使用独立行号槽、当前行高亮和更清晰的工具栏分隔；结果区保留表格状态与筛选，不显示分页和结果数量徽标。

### Redis · 键详情

沿用工作台对象栏，主区保留查询页签、连接/数据库选择器和 Redis 工具页签；下方由键浏览卡片和键详情卡片组成。键树按冒号命名空间分层；详情区展示类型、字节数和 TTL，支持编辑键名、过期秒数与键值，并保留刷新、删除、取消和保存操作。

### Redis · 发布订阅

主区保留与工作台一致的查询页签、范围选择器和 Redis 工具页签；下方由订阅栏、活跃频道卡片和消息流卡片组成。支持频道或模式输入、按模式订阅、开始/停止订阅、频道搜索、自动滚动、暂停消息和清空消息；消息按时间、频道和内容三列展示。

### AI 助手

左侧为会话列表卡片，右侧为对话卡片；执行过程、SQL、结果表和写入确认都是对话卡片内的二级卡片；对话内容与输入区共同铺满卡片宽度，输入区使用细边框，并在可输入时于悬停和聚焦显示主题色阴影，底部工具按钮采用卡片式样式。

### 监控指标

监控工具栏、四张指标卡、2 × 2 趋势图卡和底部活动指标卡全部独立；主趋势使用主题蓝，延迟和慢查询使用警示色。

### 同步数据库

步骤卡、源端/目标端卡、同步选项与检查结果卡、同步对象列表卡、底部操作卡依次排列；主操作为主题蓝。

## 交互

- 左侧 Dock 切换四个页面。
- 亮/暗主题切换（Dock 底部）。
- 工作台页签、结果页签、树节点展开/选中、AI 补全开关均可交互。
- Redis 键详情与发布订阅通过顶部工具页签互相切换。
- 对象栏顶部 `+` 打开新建连接；Dock 底部设置图标打开系统设置；Esc 或点击遮罩关闭。
- 新建连接弹窗可切换数据库类型；系统设置左侧导航可切换模型配置、外观设置、语言设置和关于软件，主题卡片可预览亮暗。

## 未包含

- 不包含真实连接、SQL 执行、AI 回复、监控采样或同步执行。
- 字体为系统字体；数据库图标使用项目当前品牌资源，界面图标为原型内联 SVG。