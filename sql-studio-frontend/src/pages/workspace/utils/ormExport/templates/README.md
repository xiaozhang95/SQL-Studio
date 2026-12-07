# ORM 模板

`mybatisFiles`、`efFiles`、`gormFiles` 接收已解析的 `OrmModel` 和包名或命名空间，返回文件相对路径与源文本。`efContext` 生成 EF Core 的上下文和批量注册。模板保留原始库表身份、键及列名，生成范围内的类名和属性名已经由上层校验。
