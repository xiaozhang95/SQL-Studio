# 应用线性图标

[源码](index.tsx)

`StudioIcon` 提供 24 × 24 视区的线性 SVG 图标，使用 `currentColor`，在不同显示尺寸下共享形状与描边。

## 用法

```tsx
<StudioIcon name="database" size={20} />
<StudioIcon name="play" size={14} />
```

## 名称

`database`、`bot`、`activity`、`swap`、`play`、`folder`、`table`、`eye`、`key`、`sun`、`moon`、`settings`、`sliders`、`download`、`restart`、`spinner`、`progress`、`sparkle`、`zap`。

普通图标使用 1.7px 圆角描边；`play` 为实心三角形。图标默认 `aria-hidden`，按钮和状态容器负责提供可访问名称。`progress` 通过同名参数接收 0–100 的百分比，进度弧使用主题主色。亮色使用浅灰轨道，进度弧描边加粗至 3 个视区单位。暗色使用正文色轨道和 1.7 个视区单位的进度弧。`spinner` 在系统允许动画时旋转。

全局 Rail 和连接右键菜单共用 [数据库页面图标映射](../../constant/databaseSectionIcons/README.md)。Rail 使用 20px，右键菜单使用默认 16px。

## 使用范围

- 全局 Rail 页面入口、主题图标、系统设置齿轮、下载更新和重启安装。加载和下载进度与齿轮使用同一视区和描边，轮廓留白定义在 SVG 路径中。
- 工作台空态的新建连接，以及连接右键菜单的监控与同步入口。
- 编辑器主「运行」按钮。

品牌 Logo、数据库引擎图标和 AI 服务商图标继续使用各自资源，不使用本组件。
