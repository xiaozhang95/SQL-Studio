# 系统设置定义

SettingsSection 提供 model/appearance/language/about 导航项及对应联合类型；settingsSections 集中导航名称与 Ant Design 图标组件。settingsGroups 将模型配置归入“AI”，将「外观设置」「语言设置」「关于软件」归入“通用”；themeOptions 依次定义 system（跟随系统）/light/dark，fontSizeOptions 定义 small/standard/large 的「较小／标准／稍大」及示例字号 12／14／16px，显示值由主题的 `uiFontSizes` 提供；两组选项在同一外观页展示。languageOptions 定义 zh-CN/en-US 的原生名称、示例标题与说明文字。只读定义使用共享偏好类型约束，展示标签由消费组件按当前语言翻译，语言卡片保留各自原生文字。

settingsLayout 集中弹框宽度（920px）、侧栏宽度（常规 208px，Ant Design xs 断点为 48px）、卡片预览高度（88px）和卡片最小宽度（132px，窄内容区继续换行）。系统设置及其私有组件和状态 hook 使用这组只读定义。正文高度 `bodyHeight` 为 `clamp(180px, calc(100dvh - 216px), 552px)`，随视口高度收缩。全局导航设置图标使用 [appearance](../../../../constant/appearance/README.md) 的共享 20px 尺寸。
