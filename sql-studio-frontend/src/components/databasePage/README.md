# 数据库功能页布局

`DatabasePage` 为监控和同步页面提供共享的错误通栏与可滚动内容区。全局 Rail 承载页面切换和系统设置。

## 参数

- `title`：已翻译的页面名，作为正文区域的可访问名称。
- `children`：页面内容。
- `errors`：当前页面业务错误，与连接错误合并展示。
- `connectionError` / `retryConnections`：连接读取失败时的错误与重试操作。
- `onBack`：供同步页的返回工作区操作使用。

`DatabasePageTitle({ title, icon })` 提供工具栏内的页面标题。正文置于共享渐变画布上，子区块以卡片呈现并使用共享间距。错误通栏位于正文上方，正文独立滚动。
