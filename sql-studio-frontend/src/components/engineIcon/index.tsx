import { theme } from 'antd'

import { getDatabaseProfile } from '@/databases'
import type { DatabaseType } from '@/databases/typings'

const engineIconSize = 18

/** 图形及展示方式由引擎 profile 提供，状态与尺寸由此统一渲染。 */
export default function EngineIcon({ type, connected = true, size = engineIconSize }: { type?: DatabaseType; connected?: boolean; size?: 18 | 24 | 40 }) {
  const { token } = theme.useToken()
  const engine = getDatabaseProfile(type)
  const closedIcon = connected ? undefined : engine.closedIcon
  const useClosedFilter = !connected && !closedIcon
  const closedMask = useClosedFilter ? engine.closedIconMaskFilter : undefined
  // 18px 底板内使用 14px 图形，四边均留 2px，避免小尺寸出现半像素偏移。
  const glyphSize = size === engineIconSize ? 14 : '80%'
  return (
    <span
      className={`engine-symbol ${engine.className} ${connected ? 'is-connected' : 'is-closed'}`}
      aria-hidden="true"
      style={{
        flex: 'none',
        width: size,
        height: size,
        display: 'inline-grid',
        placeItems: 'center',
        isolation: closedMask ? 'isolate' : undefined,
        borderRadius: size === engineIconSize ? token.borderRadiusSM : token.borderRadius,
        boxShadow: connected ? `0 1px 5px light-dark(color-mix(in srgb, ${token.colorTextBase} 15%, transparent), transparent)` : undefined,
        background: connected ? token.colorTextLightSolid : `color-mix(in srgb, ${token.colorBgContainer} 55%, ${token.colorTextBase})`
      }}
    >
      <img
        src={closedIcon ?? engine.icon}
        alt=""
        style={{
          display: 'block',
          width: glyphSize,
          height: glyphSize,
          objectFit: 'contain',
          filter: useClosedFilter ? (closedMask ?? 'brightness(0) invert(1)') : undefined,
          // 滤色保留白色图形，黑色区域透出已隔离的灰底。
          mixBlendMode: closedMask ? 'screen' : undefined
        }}
      />
    </span>
  )
}
