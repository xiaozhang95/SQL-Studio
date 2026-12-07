# SQL Studio ORM 导出编译与运行验证 2026-12-07

## 结论

**未发现问题。** 基于当前 HEAD（`7c3ecf6`，含 ORM 修复提交 `2ca47b3`）重新生成 MyBatis-Plus、EF Core、GORM 三套源码，均使用真实依赖编译通过，并连接真实 MySQL 完成读取与复合主键增删改查验证。

## 验证范围与方法

- 直接调用前端导出函数 `generateOrmFiles`（`src/pages/workspace/utils/ormExport`），与 UI 下载使用同一实现，不经过浏览器触发。
- 元数据取 `sql_studio_demo` 的 4 张表（customers、orders、order_items、products），另加 1 张复合主键临时表 `zz_composite`（tenant_id + scope_id，含多行字段注释）。
- 覆盖本次修复重点：字段注释与排版、MyBatis 复合主键 CRUD、MySQL enum/json 列从 queryOnly 改为可映射。
- 样例库只读；写操作仅作用于临时库，验证后已删除。

## 环境

| 项 | 版本 |
| --- | --- |
| OS | Windows 10.0.26200 |
| MySQL | 8.4.10（Docker，127.0.0.1:3306） |
| Java | JDK 17.0.19；MyBatis-Plus 3.5.7、MyBatis 3.5.16、mysql-connector-j 8.0.33 |
| .NET | SDK 11.0.100；EF Core 8.0.22、Pomelo 8.0.3 |
| Go | 1.26.0；GORM v1.31.2、go-sql-driver/mysql v1.8.1 |

## 自动化测试

`node --test tests/orm-export.test.mjs`：6/6 通过（仅文本断言与 ZIP 校验，不编译）。

## 生成结果

三套导出均为 models=5、files 完整、skipped=[]：

| 框架 | 产物 |
| --- | --- |
| MyBatis-Plus | 5 实体 + 5 Mapper + README |
| EF Core | 5 模型 + SqlStudioDbContext.cs + README |
| GORM | 5 模型 + README |

enum（orders.status）、json（products.attributes）在 MySQL 下均生成 `String/string` 字段，不再整表跳过。

## 编译结果

| 框架 | 命令 | 结果 |
| --- | --- | --- |
| MyBatis-Plus | `javac -Xlint:all` | exit 0，0 警告 |
| EF Core | `dotnet build` | 0 错误；2 个 NU1902 告警，来自验证项目 Pomelo 8.0.3 传递依赖 MySqlConnector 2.3.5，非 SQL Studio 源码依赖 |
| GORM | `go vet ./...`、`go build`、`gofmt -l models` | 全部 exit 0，gofmt 无输出 |

## 运行结果（真实 MySQL）

读取 `sql_studio_demo`：

| 验证点 | MyBatis-Plus | EF Core | GORM |
| --- | --- | --- | --- |
| customers 前两行 | 1000 行，首行 id=1、张三、100.50、notes 正确 | 2 行，首行字段一致 | 2 行，首行字段一致 |
| 主键读取 | selectById(1) 正确 | FindAsync(1) 正确 | 一致 |
| orders.status（enum） | `paid` | `paid` | `paid` |
| products.attributes（json） | 原始 JSON 文本 | 原始 JSON 文本 | 原始 JSON 文本 |
| order_items.subtotal（生成列） | 41.72 | 41.72 | 41.72 |
| orders.total_amount | 293.23 | 293.23 | 293.23 |

复合主键临时表 `zz_orm_verify.zz_composite`：

| 操作 | MyBatis-Plus | EF Core | GORM |
| --- | --- | --- | --- |
| 插入 (7,3,初始化,12.34) | insert=1 | SaveChanges=1 | Create 成功 |
| 按键查询 | label/amount 正确 | 正确 | 正确 |
| 更新为 (已更新,56.78) | updateByKey=1 | SaveChanges=1 | Updates 成功 |
| 更新后回读 | 已更新 / 56.78 | 已更新 / 56.78 | 已更新 / 56.78 |
| 删除 | deleteByKey=1，剩余 0 | Remove 后剩余 0 | Delete 后剩余 0 |

字段注释：JavaDoc、C# XML 注释、Go 行注释均保留多行内容，`*/` 已转义或置于行注释中，字段声明间有空行，编译无告警。

## 覆盖限制

- 运行时仅验证 MySQL 8.4；PostgreSQL、Oracle、SQL Server、SQLite、GreptimeDB 本轮只有生成层文本断言，无等价编译运行证据。
- UI 下载 ZIP 流程本轮未走浏览器，验证在函数层完成；下载文件名与 ZIP 封装沿用 R2 既有结论。
- 编译运行验证仍是一次性人工流程，未纳入 CI；现有自动化测试只能发现文本回归。

## 清理

- 临时库 `zz_orm_verify` 已删除；`sql_studio_demo` 全程只读，数据未改动。
- 验证产物位于 `%TEMP%\ormv2`，不在仓库内。
