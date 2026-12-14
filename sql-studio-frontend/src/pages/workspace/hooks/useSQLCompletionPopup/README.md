# SQL 补全候选展示

`useSQLCompletionPopup()` 返回 extensions、update(ViewUpdate)、popup、choose(index)、close，供 SQL 编辑器、Redis 多行编辑器及命令行共享。CodeMirror 继续维护补全来源、筛选、排序、上下键、Enter、Escape 及插入范围；扩展通过 `EditorView.theme` 隐藏标记过的原生候选列表，由 Ant Design Select 替代展示。光标布局在 requestMeasure 的读取阶段计算。光标离开可见编辑区域时隐藏浮层，视口下方空间不足时使用光标上方空间，并按包含阴影留白的选项高度限制候选列表。

鼠标通过 setSelectedCompletion/acceptCompletion 应用候选并保留编辑焦点；滚动和窗口变化重新定位。失焦、关闭或无候选时隐藏，卸载后的测量不再更新 React 状态。

popup.typography 在测量阶段读取当前 CodeMirror contentDOM 的实际 fontFamily/fontWeight/lineHeight。字体变化参与状态比较，由候选组件应用到弹层和每项。编辑区与候选文字均直接读取全局字号变量。
