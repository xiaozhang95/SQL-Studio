# 表格视口尺寸

[源码](index.ts)

查询结果、执行历史和摘要共用 `useTableViewportLayout(layoutKey?, tableVisible = true)`，返回 `viewport` 容器引用和 `bodyHeight` 表体高度。表格显示时立即测量容器和当前表头，扣除表头与边界空间后将剩余高度交给虚拟表体。ResizeObserver 跟踪两者的尺寸变化。

布局标识变化、表格隐藏或组件卸载时断开旧观察。加载提示替换表格期间，调用方传入 `false`。即使批次和容器尺寸未变，表格重新显示时也会绑定新表头并重新测量。
