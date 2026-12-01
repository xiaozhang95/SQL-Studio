# 监控图表尺寸

chartLayout 定义所有引擎共用的 640 × 190 SVG 画布和绘图区边距，不持有状态。图表随容器伸缩，颜色沿用主题 token，坐标文字继承全局字号。参见 [monitorTrendChart](../../components/monitorTrendChart/README.md)。

`overviewGrid` 供通用监控面板与 Redis 概览使用。根据视口使用一列、两列或四列，间距取 Ant Design 主题变量。
