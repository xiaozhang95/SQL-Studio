# useWorkspace

初始化读取 Go 布局，返回 state、ready、restoreError、retryRestore、saving、update、applyLatest 和 epoch。单次布局读取最多等待 15 秒。失败后沿用本次会话默认布局并在聊天页显示原因，可手动重试，窗口重新聚焦时也可再次读取。成功恢复前暂停保存布局。保存采用 400ms 防抖和单请求串行。409 后读取最新布局并暂停提交旧草稿，ChatPage 在会话空闲时调用 applyLatest，借助 epoch 重新初始化当前会话及草稿。pagehide 或卸载时尽力保存。
