# 表格列宽操作

`useColumnResize(container, key, prepare)` 为[可调列宽表格](../../components/resizableTable/README.md)和[查询结果](../../pages/workspace/components/queryResults/README.md)提供共用的表头事件。传入容器的 React ref、表格或结果集标识字符串，以及 `prepare(index, startWidth)`。返回的函数接收列索引，生成 Ant Design 列的 `onHeaderCell` 所需属性。

每次按键或拖动开始时，调用方按实际像素宽度记录表头布局并返回更新指定列的回调。左右键每次移动 16px，最小宽度 80px。拖动只跟随发起指针，结束、取消、窗口失焦、标识变化或组件卸载时清理监听和光标状态。列宽与总宽由调用方管理。
