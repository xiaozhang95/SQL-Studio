import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { Resvg } from '@resvg/resvg-js'

const logoSource = new URL('../../sql-studio-frontend/public/studio.svg', import.meta.url)

function renderPNG(svg, width) {
  return new Resvg(svg, { fitTo: { mode: 'width', value: width } }).render().asPng()
}

function appIconSVG(platform) {
  const logo = readFileSync(logoSource, 'utf8')
  if (platform !== 'darwin') return logo
  // macOS 保留 1024 画布内的 832px 图形区域，直接复用 Logo 自带的圆角底板。
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024">
    <g transform="translate(96 96) scale(0.8125)">${logo}</g>
  </svg>`
}

export function renderAppIcon(platform) {
  return renderPNG(appIconSVG(platform), 1024)
}

function writeMacIcon(outputPath) {
  const svg = appIconSVG('darwin')
  const temporary = mkdtempSync(path.join(tmpdir(), 'sql-studio-mac-icon-'))
  try {
    const iconset = path.join(temporary, 'mac.iconset')
    mkdirSync(iconset)
    for (const size of [16, 32, 128, 256, 512]) {
      const name = `icon_${size}x${size}`
      writeFileSync(path.join(iconset, `${name}.png`), renderPNG(svg, size))
      writeFileSync(path.join(iconset, `${name}@2x.png`), renderPNG(svg, size * 2))
    }
    execFileSync('/usr/bin/iconutil', ['--convert', 'icns', '--output', outputPath, iconset])
  } finally {
    rmSync(temporary, { recursive: true, force: true })
  }
}

export function writeAppIcons() {
  const directory = fileURLToPath(new URL('../build/icons/', import.meta.url))
  mkdirSync(directory, { recursive: true })
  writeFileSync(path.join(directory, 'icon.png'), renderAppIcon())
  if (process.platform === 'darwin') writeMacIcon(path.join(directory, 'mac-icon.icns'))
}
