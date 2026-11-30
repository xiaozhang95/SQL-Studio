# RoundNavigation

界面固定文案通过共享 useTranslation 跟随已保存语言切换；SQL、用户输入和数据库返回内容按原文展示。

受控rounds/activeIndex/onJump；对话顶部最多 6 个刻度，悬停显示问题与助手回答摘要，点击切到对应轮。问题列表按钮提供可搜索的Ant Design虚拟Select，全部轮次可访问；当前刻度跟随阅读位置或待加载轮次，无总数。弹层打开状态属于本组件，无请求，无模型摘要生成。窄屏保留导航，弹层宽度受视口限制。
导航使用absolute定位到Transcript的relative容器左边缘；不再固定到屏幕232px位置，侧栏拖拽、窄屏隐藏侧栏和输入框高度调整时都随实际会话区域定位。

刻度按钮布局由 style 提供。当前项、悬停和键盘聚焦均使用加宽的主题色刻度，样式位于 app.scss。当前轮次通过 aria-current 标记，并遵循减弱动画偏好。
