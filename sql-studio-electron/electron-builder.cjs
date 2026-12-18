const { execFileSync } = require('node:child_process')
const { existsSync } = require('node:fs')
const { access, copyFile, rename } = require('node:fs/promises')
const path = require('node:path')
const { version } = require('../sql-studio-frontend/package.json')

const appIcon = 'build/icons/icon.png'
const macIcon = 'build/icons/mac-icon.icns'
const defaultOutput = 'release'

function setMediumIntegrity(target, label, recursive = false) {
  const icacls = path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'icacls.exe')
  const flags = recursive ? ['/T', '/C'] : ['/L']
  try {
    execFileSync(icacls, [target, '/setintegritylevel', label, ...flags, '/Q'], { windowsHide: true, stdio: 'pipe' })
  } catch (error) {
    throw new Error(`无法设置 Windows 打包产物的完整性级别：${target}，请从普通 Windows 终端运行 pnpm build。`, { cause: error })
  }
}

// electron-builder 的辅助工具与 Electron 本体分别下载，两个镜像都需要设置。
process.env.ELECTRON_BUILDER_BINARIES_MIRROR ||= 'https://npmmirror.com/mirrors/electron-builder-binaries/'

module.exports = {
  appId: 'com.sqlstudio.desktop',
  productName: 'SQL Studio',
  extraMetadata: { version },
  icon: appIcon,
  directories: { output: process.env.SQL_STUDIO_OUT || defaultOutput, buildResources: 'build' },
  files: ['src/**/*', 'package.json'],
  extraResources: [
    { from: 'build/runtime', to: 'runtime' },
    { from: appIcon, to: 'icon.png' }
  ],
  electronDownload: { mirror: process.env.ELECTRON_MIRROR || 'https://npmmirror.com/mirrors/electron/' },
  mac: {
    target: ['dmg'],
    icon: macIcon,
    category: 'public.app-category.developer-tools',
    identity: '-',
    forceCodeSigning: true,
    notarize: false,
    timestamp: 'none'
  },
  dmg: { icon: macIcon },
  win: {
    target: ['nsis'],
    icon: appIcon,
    publish: { provider: 'github', owner: 'xiaozhang95', repo: 'SQL-Studio', vPrefixedTagName: false }
  },
  async beforePack({ electronPlatformName }) {
    const windows = electronPlatformName === 'win32'
    const backend = windows ? 'sql-studio-backend.exe' : 'sql-studio-backend'
    const resources = ['build/runtime/web/index.html', `build/runtime/${backend}`, appIcon]
    if (windows) resources.push('build/launcher.exe')
    if (electronPlatformName === 'darwin') resources.push(macIcon)
    try {
      await Promise.all(resources.map((file) => access(path.join(__dirname, file))))
    } catch (error) {
      throw new Error(`无法读取打包资源。\n${error.message}`)
    }
  },
  async afterPack({ appOutDir, outDir, arch, electronPlatformName, packager }) {
    if (electronPlatformName !== 'win32') return
    const executable = path.join(appOutDir, `${packager.appInfo.productFilename}.exe`)
    const runtime = path.join(appOutDir, 'sql-studio-runtime.exe')
    // 保留安装器和快捷方式使用的入口名，Chromium 及其依赖仍位于同一目录。
    await rename(executable, runtime)
    await copyFile(path.join(__dirname, 'build', 'launcher.exe'), executable)
    // 任务管理器展示的是实际运行进程 sql-studio-runtime.exe 的文件描述和图标。
    // electron-builder 之后只会编辑入口启动器，这里为运行时补齐同样的资源。
    await packager.signAndEditResources(runtime, arch, outDir, 'sql-studio-runtime', packager.platformSpecificBuildOptions.requestedExecutionLevel)
  },
  afterSign({ appOutDir, electronPlatformName, packager }) {
    if (electronPlatformName === 'darwin') {
      const app = path.join(appOutDir, `${packager.appInfo.productFilename}.app`)
      execFileSync('/usr/bin/codesign', ['--verify', '--deep', '--strict', app], { stdio: 'inherit' })
      return
    }
    if (electronPlatformName !== 'win32') return
    // 工作区可能带 Low 完整性标签，发行程序需要以普通用户的 Medium 级别运行。
    setMediumIntegrity(appOutDir, '(OI)(CI)M', true)
  },
  artifactBuildStarted({ targetPresentableName, file }) {
    if (process.platform !== 'win32' || targetPresentableName !== 'nsis') return
    const output = path.dirname(path.resolve(file))
    if (output !== path.join(__dirname, defaultOutput)) return
    // NSIS 先在输出目录生成并执行临时 Setup 来写出卸载器。重试同一版本时，
    // 覆写已有文件可能保留上次的 Low 标签，因此也单独处理当前目标。
    setMediumIntegrity(output, '(OI)(CI)M')
    if (existsSync(file)) setMediumIntegrity(file, 'M')
  },
  nsis: {
    artifactName: 'SQL-Studio-Setup-${version}-${arch}.${ext}',
    oneClick: false,
    perMachine: true,
    allowToChangeInstallationDirectory: true,
    differentialPackage: false,
    useZip: true,
    include: 'scripts/windows/installer.nsh'
  },
  linux: { target: ['AppImage'], category: 'Development' }
}
