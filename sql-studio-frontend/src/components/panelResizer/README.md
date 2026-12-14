# 面板伸缩手柄

[组件索引](../README.md) · [源码](index.tsx) · [交互样式](index.scss)

`PanelResizer` 需要相对定位的父面板。`orientation="vertical"` 在侧栏右沿显示竖条，`orientation="horizontal"` 在结果面板上沿显示横条。6px 拖动区内常驻居中手柄，长度 40px，厚度为两倍主题线宽。悬停、键盘聚焦与拖动时加深，手柄本身不拦截指针。

调用方传入翻译后的 `label`、像素范围 `minimum` 和 `maximum`、当前尺寸 `value` 与拖动状态 `resizing`。组件渲染可聚焦的分隔条，将指针、双击和键盘事件交给调用方。宽度调整使用 [useSidebarResize](../../hooks/useSidebarResize/README.md)，高度调整由 [ResultsDock](../../pages/workspace/components/resultsDock/README.md) 负责。
