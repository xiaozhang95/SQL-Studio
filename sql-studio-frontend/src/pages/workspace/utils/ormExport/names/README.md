# ORM 源码命名

`validPackage(value, go)` 校验生成目标。每次调用 `nameAllocator(excluded?)` 创建独立命名范围，允许保留框架方法或类型名称，然后分配语言标识符和大小写不敏感的唯一文件名。`literal(value)` 生成适用于源码的双引号字面量。
