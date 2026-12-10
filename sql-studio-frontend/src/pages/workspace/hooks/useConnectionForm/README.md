# 连接表单生命周期

[源码](index.ts)

## 调用与返回

`({ open, connection?, groups, onSaved })`

返回 form、groups、engine、busy/saving/testing、section、status、测试/保存回调及面板状态设置器。groups 直接消费工作区统一分组列表，包含默认分组、自定义分组及空分组；不在表单中另行从连接派生选项。

## 生命周期与边界

数据库类型通过 getDatabaseProfile 读取，支持已注册引擎。空密码保留交给服务端按 ID 处理；不回显凭据。测试状态在关闭后清理，避免动画结束覆盖成功反馈。

engine 读取 getDatabaseProfile，类型、标签和端口的唯一来源为所属数据库配置；表单不重复写死 MySQL 或 3306。

请求错误、取消和持久化失败沿用实现中的边界，组件不重复维护同一份业务状态。

## 当前交互

新建表单预填数据库类型对应端口及“默认分组”；不自动填入名称、主机或账号。编辑已有连接继续回显脱敏信息，缺少分组的旧连接回显默认分组，空密码保留旧凭据。

SQL Server 的 `sqlServerAuth` 可选 `password` 或 `windows`。未显式选择时，LocalDB 默认 `windows`，TCP 默认 `password`。已保存或当前选定的认证方式优先。选择 `windows` 时隐藏用户名和密码。

输入 `(localdb)\实例名` 时，测试和保存提交端口 0。切回 TCP 时从表单读取端口。

GreptimeDB 的 `greptimeProtocol` 缺省为 `mysql`，可切换为 `postgresql`。切换时端口字段为空或仍是原协议默认值，才填写新协议的默认端口。测试和保存均传递已选协议。

group 可自由输入或选择已有值，提交前去除首尾空白；清空后保存仍归入默认分组。不因仅输入或取消表单而创建分组。

selectEngine(type:DatabaseType) 仅允许新建且非 busy 时切换，忽略重复选择。切换先重置字段生命周期，清除旧引擎的校验错误、触碰状态及在途校验，再恢复共用输入；引擎 profile 提供默认端口及维护库，名称、分组、主机、用户名、密码与 TLS 输入继续保留。初始化不依赖当前所选 engine。PostgreSQL 维护库默认 postgres，保存与测试传给后端。
