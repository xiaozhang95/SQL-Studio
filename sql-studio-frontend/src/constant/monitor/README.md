# 监控图表尺寸

chartLayout 定义所有引擎共用的 640 × 190 SVG 画布和绘图区边距，不持有状态。图表随容器伸缩，颜色沿用主题 token，坐标文字继承全局字号。参见 [monitorTrendChart](../../components/monitorTrendChart/README.md)。

`overviewGrid` 供通用监控面板与 Redis 概览使用。根据视口使用一列、两列或四列，间距取 Ant Design 主题变量。

`trendGrid` 供通用监控面板与 Redis 的活动趋势使用。实际内容宽度可容纳两张 440px 卡片和主题间距时使用等宽双列，空间较窄时使用单列。
