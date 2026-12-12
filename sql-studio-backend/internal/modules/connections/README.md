# 连接管理模块

`New(repository Repository, database Database) *Service` 注入连接仓库和连通性测试能力。`ports.go` 定义本模块消费的最小接口，`service.go` 实现策略，测试与实现同包目录。

- `NewSQLitePicker(open)` 接收 `func(context.Context) (string, error)`。同一实例的 `Pick(ctx)` 同时只允许一个请求，继承超时和取消，校验绝对路径。取消选择返回空字符串，系统错误只返回通用提示。
- `ListConnections() []model.Connection`：按保存顺序列出支持类型的连接，归一化分组。
- `SaveConnection(model.Connection) (model.Connection, error)`：按连接类型校验名称、主机、凭据和端口。TCP 端口为 1–65535。SQL Server LocalDB 端口归零，认证方式缺省为 `windows`，显式选择 `password` 时校验用户名。分组留空归入默认分组。空密码保留由仓库负责，返回值不得含明文密码。
- `DeleteConnection(id string) error`：删除显式目标连接，仓库错误原样返回。
- `ListGroups/CreateGroup/RenameGroup/MoveGroup`：共享分组列表、新建、原子重命名及连接移动；RenameGroup 返回 GroupState（groups、脱敏 connections），其余返回 string[] 或脱敏连接。分组及成员持久化由仓库负责，失败不返回成功；不调用 Database 或重置会话。
- `SetPosition(id, model.ConnectionPosition)`：持久化相对于同组锚点或组尾的连接顺序，返回可用连接的有序脱敏列表。
- `TestConnection(ctx context.Context, input model.Connection) (string, error)`：编辑时可复用已存密码，限制为 7 秒并继承调用者取消，返回数据库版本或错误。

仅服务端使用 `Repository.Get` 取凭据；不把凭据放入日志或响应，不访问 HTTP、文件系统或其他业务模块。app 创建模块并将其交给 HTTP 层；用临时仓库和测试替身验证，不连接业务数据库。

SetSession(ctx,id,database *string,open bool) 读取原始连接凭据，库名指定时不得为空，7 秒超时继承取消，调用引擎实际打开/关闭。nil 库表示整个连接；关闭必须等待资源释放，错误不转换为成功。

连接保存、测试和列表按 [model](../../model/README.md) 校验支持的类型，空类型兼容 mysql。达梦从实例获取库名，保存和测试时清空 database 并拒绝 tls=true。PostgreSQL database 字段表示维护库，密码加密与空密码保留逻辑共用原存储。未支持类型留盘且不返回列表。

DeleteGroup(name) 返回 GroupState（最新分组与脱敏连接）；只更新本地归属，不关闭数据库会话、不删除连接。默认分组禁止删除。
