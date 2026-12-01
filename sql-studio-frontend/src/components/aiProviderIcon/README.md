# AI 服务商图标

`AIProviderIcon` 通过 `provider` 从适配器 profile 读取品牌 SVG。默认图标为 22×18px，适合 Select。可选 `size` 指定图标的等宽高尺寸，SVG 按比例缩放。图标为装饰，名称由调用者展示。

`badge="standard"` 为模型设置列表提供标准控件高的底板（默认 30px），图标默认 18px。`badge="compact"` 供聊天输入区的模型按钮和下拉选项使用，底板默认 22px，图标跟随界面基础字号。两种底板在亮暗主题下使用白色、主题边框及对应圆角，以保持品牌颜色在选中项中的对比度。`className` 传给可见外层，有底板时由底板承接 Ant Design 的图标间距。
