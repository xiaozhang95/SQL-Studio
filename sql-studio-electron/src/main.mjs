import { appendFileSync, mkdirSync } from 'node:fs'
import path from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import { fileURLToPath } from 'node:url'

import { app, BrowserWindow, clipboard, dialog, ipcMain, Menu, nativeImage, nativeTheme } from 'electron'

import { startBackend, waitForService } from './backend.mjs'
import { createClipboardWriter } from './clipboard.mjs'
import { desktopMessages } from './messages.mjs'
import { isAppURL, validTitleBarTheme } from './policy.mjs'
import { createQuitGuard } from './quit.mjs'
import { createSQLSaves } from './sql-save.mjs'
import { readStartupAppearance } from './startup/appearance.mjs'
import { createStartupScreen } from './startup/index.mjs'
import { createDesktopUpdates, desktopUpdateErrorCode } from './updates.mjs'

// 开发和发行使用独立目录，与对应环境的 Go 服务保持一致。
const dataOverride = process.env.SQL_STUDIO_DATA_DIR?.trim()
const dataDirectory = dataOverride ? path.resolve(dataOverride) : path.join(app.getPath('home'), app.isPackaged ? '.sql-studio' : '.sql-studio-dev')
app.setName('SQL Studio')
if (app.isPackaged && process.platform === 'win32') app.setAppUserModelId('com.sqlstudio.desktop')
const userDataDirectory = path.join(dataDirectory, 'electron')
const stateDirectory = path.join(dataDirectory, 'state')
// Chromium 只在默认路径下自建目录，自定义 userData 必须先落盘，否则单实例锁会因
// “路径不存在”创建失败，进程静默退出（双击没反应）。
let dataError = ''
try {
  mkdirSync(userDataDirectory, { recursive: true })
  mkdirSync(stateDirectory, { recursive: true })
  app.setPath('userData', userDataDirectory)
} catch (cause) {
  dataError = cause instanceof Error ? cause.message : String(cause)
}

function trace(message) {
  try {
    appendFileSync(path.join(stateDirectory, 'electron.log'), `[${new Date().toISOString()}] ${message}\n`)
  } catch {
    /* 诊断日志写不了就算了，不能影响启动。 */
  }
}

trace(`starting packaged=${app.isPackaged} data=${dataDirectory} ready=${!dataError}`)
let backend
let mainWindow
let quitting = false
let startupScreen
let startupTask
let shutdownTask
let saveCleanup
let allowQuit = false
let quitGuard
const startupAbort = new AbortController()
const developmentURL = 'http://127.0.0.1:15173'

async function currentDesktopMessages() {
  const { language } = await readStartupAppearance(stateDirectory, nativeTheme.shouldUseDarkColors)
  return desktopMessages[language]
}

function shutdown(afterStop = () => app.quit()) {
  quitting = true
  startupAbort.abort()
  startupScreen?.dispose()
  shutdownTask ??= (async () => {
    await startupTask?.catch(() => {})
    await Promise.all([backend?.stop(), saveCleanup?.()])
    allowQuit = true
    afterStop()
  })().catch((error) => {
    trace(`退出失败: ${error.stack ?? error.message}`)
    allowQuit = true
    app.quit()
  })
  return shutdownTask
}

const requestExit = (afterStop) => (quitGuard ? quitGuard.request(afterStop) : shutdown(afterStop))

async function checkDevelopmentServices(signal, messages) {
  const response = await fetch(`${developmentURL}/@vite/client`, {
    redirect: 'error',
    signal: AbortSignal.any([signal, AbortSignal.timeout(2000)])
  }).catch(() => null)
  void response?.body?.cancel().catch(() => {})
  signal.throwIfAborted()
  if (!response?.ok || !response.headers.get('content-type')?.includes('javascript')) {
    throw new Error(messages.viteUnavailable(developmentURL))
  }

  try {
    await waitForService(developmentURL, { signal, timeout: 2000 })
  } catch (error) {
    signal.throwIfAborted()
    throw new Error(messages.proxyUnavailable, { cause: error })
  }
}

async function loadIcons() {
  const windows = process.platform === 'win32'
  if (app.isPackaged) {
    const icon = nativeImage.createFromPath(path.join(process.resourcesPath, 'icon.png'))
    const appIcon = windows ? nativeImage.createFromPath(path.join(process.resourcesPath, 'windows-icon.png')) : icon
    return { icon, appIcon }
  }
  const { renderAppIcon } = await import('../scripts/icons.mjs')
  const icon = nativeImage.createFromBuffer(renderAppIcon())
  const appIcon = windows || process.platform === 'darwin' ? nativeImage.createFromBuffer(renderAppIcon(process.platform)) : icon
  return { icon, appIcon }
}

function createWindow(dark, appIcon, updates, messages) {
  let origin = ''
  const background = dark ? '#000000' : '#e8ecf0'
  // 原生按钮透出渲染层背景，弹窗遮罩出现时也与标题栏连成一体。
  const titleBarOverlay = { color: 'rgba(0, 0, 0, 0)', height: 32 }
  mainWindow = new BrowserWindow({
    title: 'SQL Studio',
    width: 1440,
    height: 960,
    minWidth: 960,
    minHeight: 640,
    show: false,
    ...(process.platform === 'darwin' ? {} : { icon: appIcon }),
    backgroundColor: background,
    titleBarStyle: 'hidden',
    ...(process.platform === 'darwin'
      ? { trafficLightPosition: { x: 12, y: 6 } }
      : {
          autoHideMenuBar: true,
          titleBarOverlay: { ...titleBarOverlay, symbolColor: dark ? '#ffffff' : '#000000' }
        }),
    webPreferences: {
      preload: fileURLToPath(new URL('./preload.cjs', import.meta.url)),
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: true,
      webSecurity: true
    }
  })
  const window = mainWindow
  let reportThemeReady
  const themeReady = new Promise((resolve) => {
    reportThemeReady = resolve
  })
  // 发行版使用应用包图标，让 Dock 在启动和退出前后都由 macOS 渲染。
  if (process.platform === 'darwin' && !app.isPackaged && !appIcon.isEmpty()) app.dock?.setIcon(appIcon)
  const contents = mainWindow.webContents
  const isWorkbench = (event) => event.sender === contents && event.senderFrame && event.senderFrame === contents.mainFrame && isAppURL(event.senderFrame.url, origin)
  quitGuard = createQuitGuard({
    send: (id) => contents.send('sql-studio:prepare-quit', id),
    shutdown,
    confirmForce: async () => {
      const copy = await currentDesktopMessages()
      const result = await dialog.showMessageBox(window, {
        type: 'warning',
        title: copy.quitTitle,
        message: copy.quitQuestion,
        detail: copy.quitDetail,
        buttons: [copy.cancel, copy.forceQuit],
        defaultId: 0,
        cancelId: 0,
        noLink: true
      })
      return result.response === 1
    }
  })
  const exitReady = (event, ready) => {
    if (isWorkbench(event)) quitGuard.setReady(ready)
  }
  const exitReceived = (event, id) => {
    return isWorkbench(event) ? quitGuard.received(id) : false
  }
  const exitPrepared = (event, id, allowed) => {
    if (isWorkbench(event)) quitGuard.respond(id, allowed)
  }
  ipcMain.on('sql-studio:quit-ready', exitReady)
  ipcMain.handle('sql-studio:quit-received', exitReceived)
  ipcMain.on('sql-studio:quit-prepared', exitPrepared)
  window.on('close', (event) => {
    if (allowQuit) return
    event.preventDefault()
    void requestExit()
  })
  const syncTheme = (event, value) => {
    if (!isWorkbench(event) || !validTitleBarTheme(value)) return
    mainWindow?.setBackgroundColor(value.background)
    if (process.platform !== 'darwin') mainWindow?.setTitleBarOverlay({ ...titleBarOverlay, symbolColor: value.foreground })
    reportThemeReady()
  }
  ipcMain.on('sql-studio:titlebar-theme', syncTheme)
  const desktopActions = {
    'sql-studio:open-console': () => contents.openDevTools({ mode: 'detach' }),
    'sql-studio:check-updates': updates.check,
    'sql-studio:get-update-state': updates.getState,
    'sql-studio:download-update': updates.download,
    'sql-studio:open-release': updates.openRelease,
    'sql-studio:install-update': () => updates.install(requestExit)
  }
  for (const [channel, action] of Object.entries(desktopActions)) {
    ipcMain.handle(channel, async (event) => {
      if (!isWorkbench(event) || quitting) throw new Error('桌面操作不可用')
      try {
        const value = await action()
        return channel === 'sql-studio:open-console' ? value : { ok: true, value }
      } catch (error) {
        trace(`${channel}: ${error.stack ?? error.message}`)
        if (channel !== 'sql-studio:open-console') return { ok: false, errorCode: desktopUpdateErrorCode(error) }
        throw new Error('桌面操作失败')
      }
    })
  }
  const unsubscribeUpdates = updates.subscribe((state) => {
    if (!contents.isDestroyed() && isAppURL(contents.mainFrame?.url, origin)) contents.send('sql-studio:updates-changed', state)
  })
  const saves = createSQLSaves((options) => dialog.showSaveDialog(window, options))
  ipcMain.handle('sql-studio:pick-sqlite-file', async (event) => {
    if (!isWorkbench(event) || quitting) throw new Error('桌面操作不可用')
    const result = await dialog.showOpenDialog(window, {
      properties: ['openFile'],
      filters: [
        { name: 'SQLite', extensions: ['sqlite', 'sqlite3', 'db', 'db3'] },
        { name: '*', extensions: ['*'] }
      ]
    })
    return result.canceled ? null : result.filePaths[0] ?? null
  })
  ipcMain.handle('sql-studio:write-clipboard-text', createClipboardWriter((text) => clipboard.writeText(text), (event) => isWorkbench(event) && !quitting))
  saveCleanup = () => saves.reset()
  const saveActions = {
    'sql-studio:save-begin': saves.begin,
    'sql-studio:save-append': saves.append,
    'sql-studio:save-commit': saves.commit,
    'sql-studio:save-discard': saves.discard
  }
  for (const [channel, action] of Object.entries(saveActions)) {
    ipcMain.handle(channel, async (event, ...args) => {
      if (!isWorkbench(event) || quitting) throw new Error('桌面操作不可用')
      try {
        return await action(...args)
      } catch (error) {
        trace(`${channel}: ${error.stack ?? error.message}`)
        throw new Error('桌面操作失败')
      }
    })
  }
  const resetSaves = () => void saves.reset()
  contents.on('did-start-navigation', ({ isMainFrame, isSameDocument }) => {
    if (isMainFrame && !isSameDocument) {
      quitGuard.reset()
      resetSaves()
    }
  })
  contents.on('render-process-gone', () => {
    quitGuard.reset()
    resetSaves()
  })
  contents.once('destroyed', () => {
    ipcMain.removeListener('sql-studio:titlebar-theme', syncTheme)
    ipcMain.removeListener('sql-studio:quit-ready', exitReady)
    ipcMain.removeHandler('sql-studio:quit-received')
    ipcMain.removeListener('sql-studio:quit-prepared', exitPrepared)
    quitGuard.reset()
    for (const channel of Object.keys(desktopActions)) ipcMain.removeHandler(channel)
    for (const channel of Object.keys(saveActions)) ipcMain.removeHandler(channel)
    ipcMain.removeHandler('sql-studio:write-clipboard-text')
    ipcMain.removeHandler('sql-studio:pick-sqlite-file')
    unsubscribeUpdates()
    resetSaves()
  })
  contents.setWindowOpenHandler(() => ({ action: 'deny' }))
  contents.on('will-navigate', (event, target) => {
    if (!isAppURL(target, origin)) event.preventDefault()
  })
  contents.on('will-redirect', (event, target) => {
    if (!isAppURL(target, origin)) event.preventDefault()
  })
  contents.on('will-attach-webview', (event) => event.preventDefault())
  contents.session.setPermissionRequestHandler((_contents, _permission, callback) => callback(false))
  contents.session.setPermissionCheckHandler(() => false)
  mainWindow.on('closed', () => {
    mainWindow = undefined
  })
  return {
    window,
    async loadWorkbench(url) {
      origin = new URL(url).origin
      const timeout = new AbortController()
      try {
        await Promise.race([
          Promise.all([window.loadURL(url), themeReady]),
          delay(20000, undefined, { signal: AbortSignal.any([timeout.signal, startupAbort.signal]) }).then(() => {
            throw new Error(messages.workbenchTimeout)
          })
        ])
        startupAbort.signal.throwIfAborted()
      } finally {
        timeout.abort()
      }
    }
  }
}

if (dataError) {
  const copy = await currentDesktopMessages()
  const message = copy.dataDirectoryError(dataDirectory, dataError)
  console.error(`[electron] ${message}`)
  trace(`fatal: ${dataError}`)
  dialog.showErrorBox(copy.startupFailed, message)
  app.exit(1)
} else if (!app.requestSingleInstanceLock()) {
  // 锁失败既可能是“已有实例在运行”，也可能是数据目录不可写，都写进日志便于排查。
  trace('single instance lock 获取失败，退出')
  app.quit()
} else {
  app.on('web-contents-created', (_event, contents) => {
    contents.on('before-input-event', (event, input) => {
      if (input.alt) return
      const key = input.key.toLowerCase()
      // Shift 用于强制刷新；保留 macOS 的 Command+F5 辅助功能快捷键。
      if ((key === 'r' && (input.control || input.meta)) || (key === 'f5' && !input.meta)) event.preventDefault()
    })
  })
  app.on('second-instance', () => {
    if (mainWindow?.isMinimized()) mainWindow.restore()
    mainWindow?.show()
    mainWindow?.focus()
  })
  app.on('window-all-closed', () => app.quit())
  app.on('before-quit', (event) => {
    if (allowQuit) return
    event.preventDefault()
    void requestExit()
  })
  startupTask = app
    .whenReady()
    .then(async () => {
      for (const { submenu } of Menu.getApplicationMenu()?.items ?? []) {
        for (const item of submenu?.items ?? []) {
          const role = item.role?.toLowerCase()
          if (role === 'reload' || role === 'forcereload') item.enabled = false
        }
      }
      const appearance = await readStartupAppearance(stateDirectory, nativeTheme.shouldUseDarkColors)
      const messages = desktopMessages[appearance.language]
      if (!app.isPackaged) await checkDevelopmentServices(startupAbort.signal, messages)
      const { icon, appIcon } = await loadIcons()
      startupAbort.signal.throwIfAborted()
      const updates = createDesktopUpdates(trace)
      const desktop = createWindow(appearance.dark, appIcon, updates, messages)
      startupScreen = await createStartupScreen(desktop.window, {
        icon,
        dark: appearance.dark,
        followSystem: appearance.preference === 'system',
        language: appearance.language
      })
      startupAbort.signal.throwIfAborted()
      if (app.isPackaged) {
        backend = await startBackend(
          path.join(process.resourcesPath, 'runtime'),
          dataDirectory,
          async () => {
            if (quitting) return
            const copy = await currentDesktopMessages()
            if (!quitting) {
              dialog.showErrorBox(copy.serviceExited, copy.reopen)
              app.quit()
            }
          },
          { signal: startupAbort.signal, language: appearance.language }
        )
      }
      startupAbort.signal.throwIfAborted()
      startupScreen.setStage('workspace')
      await desktop.loadWorkbench(backend?.url ?? developmentURL)
      await startupScreen.complete()
      if (!quitting && !desktop.window.isDestroyed()) {
        desktop.window.webContents.focus()
        void updates.check().catch((error) => trace(`启动后检查更新失败: ${error.stack ?? error.message}`))
      }
    })
    .catch(async (error) => {
      trace(`启动失败: ${error?.stack || error?.message || error}`)
      if (!quitting) {
        startupScreen?.setStage('error')
        if (!app.isPackaged) console.error(`[electron] ${error.message}`)
        const copy = await currentDesktopMessages()
        if (quitting) return
        dialog.showErrorBox(copy.startupFailed, error.message)
        if (!app.isPackaged) {
          startupScreen?.dispose()
          app.exit(1)
          return
        }
      }
      app.quit()
    })
}
