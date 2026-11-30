# 系统设置入口

加载及保存错误通过共享 ErrorNotice 展示，保留当前草稿。

SystemSettings 接收 AppearancePreferences（已应用主题、字号、语言、异步 onAppearanceSave 和可选 themeReady，默认 true）以及 AppRail 传入的 `updates`，由 AppRail 在全局导航底部挂载。`variant="rail"` 时使用 18px 滑块图标，点击区域复用 Dock 按钮外观，并提供可访问名称。默认 variant 使用齿轮图标加文字。界面文案通过 useTranslation 跟随已保存语言。

## 弹窗

- 点击入口打开标题为“系统设置”的 Ant Design Modal，使用模糊遮罩，宽度 920px。弹窗沿用 Ant Design 默认位置。正文在常规视口为 504px，较矮视口按布局规则收缩。分类栏和内容区独立滚动，切换分类时保持弹窗高度。弹窗根节点带 `sql-studio-theme` 作用域，保证门户内的自定义变量与亮暗主题一致。
- Header 至少 52px、Footer 至少 58px，左右使用主题内边距。内容区各区域独立滚动。
- 左侧导航包含模型配置、外观设置、语言设置、关于软件，常规宽度 208px，按“AI”和“通用”分组。Ant Design xs 断点收为 48px 图标栏，保留可访问名称。导航项按主题大号操作高度排列，当前项使用实色主题底板、白字和透明边框。导航、内容、标题和底栏共用弹窗底色 `colorBgElevated`，导航与内容以分隔线区隔。导航项、分组标题、卡片和说明文字的字号统一跟随全局界面字号。
- Footer 仅保留右侧的 default「取消」和 primary「保存」。
- 关闭按钮、遮罩或 Escape 放弃未提交草稿；保存成功后关闭并应用偏好。

## 内容

- AISettings 展示已添加模型卡片。添加/编辑通过横向子弹框依次选择供应商、输入 Key 自动加载模型，无已有选择时默认选中第一项，用户可另选，再合入设置草稿；编辑和刷新保留已有选择。同供应商可添加不同模型，相同供应商与模型 ID 不得重复。
- 首条已添加记录自动成为默认模型。[模型卡](../aiSettings/README.md)展示品牌图标、名称、模型 ID、测试连接、编辑和删除。测试结果在发起测试的卡片上显示。卡片共用二级卡片外观，点击卡片的模型信息区切换默认模型草稿，当前项使用主题蓝底和白字，保存后生效。移除默认记录后选用剩余首条。列表上方为「已添加模型」标题，下方为左对齐的中性填充「添加模型」。删除需确认。
- 主题提供 system/light/dark 三张带工作区缩略预览的卡片，依次为「跟随系统/亮色/暗色」，跟随系统预览并列展示亮暗两套；字号为 small/standard/large，对应「较小（11px）/标准（13px）/稍大（15px）」，字号预览使用对应字号的 Aa。
- 语言卡片使用「你好，世界 / 数据库工作区」和「Hello, world / Database workspace」预览，底部居中展示语言名称。主题、字号和语言卡片均可整张点击，保留原生 Radio 的键盘操作，并随宽度换行。主题、字号、语言和模型卡片共用淡阴影，当前选项的边框透明。主题、字号和语言的当前选项使用与导航一致的主题蓝底和白字。设置导航、单选卡片和操作按钮在可用时显示手型光标。选择只更新弹框草稿，切换左侧选项保留输入。
- [关于软件](components/about/README.md)展示当前版本，Electron 提供检查更新、手动下载和查看控制台。安装版下载时显示主题色圆形进度，关闭设置后可在侧栏继续查看并在校验完成后重启安装。
- 总保存仅提交有变化的分区，保存完成后关闭。冲突时读取对应分区最新设置。外观提交冲突或失败时保留弹窗与草稿，并显示失败提示。忙碌时禁用控件、关闭按钮、遮罩关闭和 Escape。

[useSystemSettings](hooks/useSystemSettings/README.md) 管理草稿、模型加载与统一提交；[settings](constant/settings/README.md) 集中导航类型和弹框布局尺寸。

[appearanceCards](components/appearanceCards/README.md) 提供共用的受控单选卡片；[themePreview](components/themePreview/README.md) 用原生主题 token 绘制装饰性工作区缩略图，不读取业务数据。

主题、字号、语言和模型卡片的按钮层级沿用全局规范：每个弹窗只有一个 primary「保存」，其余操作使用 default、text 或图标按钮。
