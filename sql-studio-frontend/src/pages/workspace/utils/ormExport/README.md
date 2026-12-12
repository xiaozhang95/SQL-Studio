# ORM 源码生成

`generateOrmFiles(tables, engine, options)` 接收表的原名、Schema、字段、主键列顺序和 SQLite rowid 标记，以及框架与包名，返回相对路径、源码、成功表数和跳过原因。输入是已读取的元数据，生成器不发起请求或写文件。`ormFormats` 提供框架、包名默认值和模板，`validOrmName` 校验导出所用的包名。

MyBatis-Plus 3.x 生成 Java 实体和 Mapper，EF Core 8+ 生成 C# 模型、映射注册与 DbContext，GORM v2 生成 Go 模型。原始表名和列名与生成的语言标识符分开处理，输出文件名在大小写不敏感的文件系统上也互不覆盖。依赖和使用说明随包导出。参见 [字段映射](columnTypes/README.md)、[命名规则](names/README.md) 和 [模板](templates/README.md)。

字段声明之间使用空行，字段注释采用 JavaDoc、C# XML 文档注释或 Go 行注释。缺少可用主键时生成查询用模型。MyBatis-Plus 单主键继承原生 CRUD，复合主键生成按完整键定位的显式 Mapper。EF Core 和 GORM 保留复合主键并沿用框架 CRUD。Schema、表名或列名含 Unicode 控制字符（Cc），或存在无法映射的列时，整表跳过并报告原因。生成结果面向已有结构，不包含迁移、关系导航、凭据或表数据。
