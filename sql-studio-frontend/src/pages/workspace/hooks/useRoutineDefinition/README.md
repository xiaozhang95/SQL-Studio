# 例程定义读取

`useRoutineDefinition(page, available, load, loadError)` 使用连接、库、Schema 和对象身份读取泛型定义。返回定义或错误、加载状态及 `reload`。页签范围变化、连接不可用或组件卸载时取消对应读取，旧回执不覆盖新范围。函数以目录返回的 ID 取详情，存储过程通过现有适配 hook 传入过程名。
