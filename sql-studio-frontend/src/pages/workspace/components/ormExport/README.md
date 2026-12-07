# ORM 导出弹窗

`OrmExport({ model })` 由工作区挂载，使用 [useOrmExport](../../hooks/useOrmExport/README.md) 打开、提交和取消。范围以右键时的节点为准。表单左侧为标签，右侧选择框架并填写 Java 包名、C# 命名空间或 Go 包名。默认选择 MyBatis-Plus，切换框架会填入对应初始名称。生成 ZIP 是唯一主操作。

生成期间可取消，完成后显示成功数量。可展开查看无法映射的表及原因。
