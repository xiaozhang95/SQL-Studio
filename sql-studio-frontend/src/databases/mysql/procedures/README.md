# MySQL 存储过程调用草稿

`procedureCall` 使用库名、过程名与顺序参数生成调用草稿。IN 和 INOUT 的 `?` 待人工替换，OUT 和 INOUT 通过会话变量在同批次读取。参数方向或序号不完整时不生成。MariaDB 共用本实现。
