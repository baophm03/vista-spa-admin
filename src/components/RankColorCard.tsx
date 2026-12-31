import { useState } from 'react'
import dayjs from 'dayjs'
import { useBrandRuntime } from '@/themeRuntime'
import { objectKeySrc } from '@/hooks/useFileUrl'
import { hexLuminance, normalizeHex } from '@/pages/Points/components/constants'

interface RankColorCardProps {
  name?: string | null
  code?: string | null
  color?: string | null
  customerCode?: string | null
  /** Chế độ hiệu lực: PERMANENT ("Vô thời hạn") hoặc ONE_YEAR (4 ô From: MM-YY To: MM-YY). */
  validityMode?: 'PERMANENT' | 'ONE_YEAR'
  achievedAt?: string | null
  expiresAt?: string | null
  /** Ví dụ: "Vô thời hạn" (dùng khi PERMANENT hoặc không truyền validityMode) */
  validityText?: string | null
  metaText?: string | null
  className?: string
}

const DEFAULT_COLOR = '#4A6FA5'
/** 4 tâm ô ngày theo đúng tọa độ thẻ gold-front-template.png sau khi cắt lề (2490×1501). */
const DATE_BOX_CENTERS = [44.2, 50.1, 63.21, 69.1] as const

function shiftHex(hex: string, factor: number): string {
  const clamp = (v: number) => Math.max(0, Math.min(255, Math.round(v)))
  const to2 = (v: number) => clamp(v).toString(16).padStart(2, '0')
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
  if (factor >= 0) {
    return `#${to2(r + (255 - r) * factor)}${to2(g + (255 - g) * factor)}${to2(b + (255 - b) * factor)}`
  }
  const keep = 1 + factor
  return `#${to2(r * keep)}${to2(g * keep)}${to2(b * keep)}`
}

/**
 * Thẻ hội viên màu — mọi tọa độ, tỉ lệ thẻ (2490×1501) và cỡ chữ (cqw)
 * được quy đổi chính xác từ `rankCardArt.ts` & ảnh thật `gold-front-template.png`.
 *
 * Lớp chữ phóng 4× rồi thu scale(0.25) để tránh giới hạn cỡ chữ tối thiểu của trình duyệt.
 */
export default function RankColorCard({
  name,
  code,
  color,
  customerCode,
  validityMode,
  achievedAt,
  expiresAt,
  validityText,
  metaText,
  className = '',
}: RankColorCardProps) {
  const brand = useBrandRuntime()
  const logoSrc = objectKeySrc(brand.logoUrl)
  const [logoError, setLogoError] = useState(false)

  const hex = (color && normalizeHex(color)) || DEFAULT_COLOR
  const isLight = hexLuminance(hex) > 0.62
  const textColor = isLight ? '#111111' : '#FFFFFF'
  const mutedColor = isLight ? '#18181B' : 'rgba(255, 255, 255, 0.94)'
  const deepCorner = shiftHex(hex, -0.42)
  const edgeShade = shiftHex(hex, -0.18)
  const centerGlow = shiftHex(hex, isLight ? 0.42 : 0.28)

  const displayName = name?.trim() || 'Hạng thẻ'
  const displayNumber = customerCode?.trim() || '999 888 444'
  const brandLabel = (brand.name || 'NEWSKY VISTA').trim().replace(/®$/, '').toUpperCase()
  const showDateBoxes = validityMode === 'ONE_YEAR'
  const fromDate = achievedAt && dayjs(achievedAt).isValid() ? dayjs(achievedAt) : null
  const toDate = expiresAt && dayjs(expiresAt).isValid() ? dayjs(expiresAt) : null
  const dateValues = [
    fromDate?.format('MM') ?? '',
    fromDate?.format('YY') ?? '',
    toDate?.format('MM') ?? '',
    toDate?.format('YY') ?? '',
  ]
  const displayValidity = validityText || 'Vô thời hạn'

  return (
    <div
      className={`relative aspect-[2490/1501] w-full overflow-hidden rounded-[6px] select-none [container-type:inline-size] ${className}`}
      style={{
        backgroundImage: [
          `radial-gradient(ellipse 68% 72% at 50% 42%, ${centerGlow} 0%, ${hex} 50%, ${edgeShade} 82%, ${deepCorner} 100%)`,
          'linear-gradient(125deg, rgba(255,255,255,0.08) 0%, transparent 40%, rgba(255,255,255,0.12) 55%, transparent 72%)',
        ].join(', '),
        color: textColor,
      }}
      role="img"
      aria-label={`Thẻ màu hạng ${displayName}`}
    >
      {/* Lớp chữ & logo phóng 4× rồi thu scale(0.25): 1% tọa độ giữ nguyên, fontSize nhân 4× so với cqw thật */}
      <div className="pointer-events-none absolute top-0 left-0 h-[400%] w-[400%] origin-top-left scale-[0.25]">
        {/* Thương hiệu: khớp y ≈ 9.4%..12.8% trên thẻ VIP */}
        <div
          className="absolute left-[7.13%] top-[10.8%] max-w-[60%] -translate-y-1/2 truncate uppercase tracking-[0.04em]"
          style={{
            fontFamily: '"Card Bodoni", "Bodoni MT", Georgia, "Times New Roman", serif',
            fontSize: '15.5cqw',
            fontWeight: 700,
            lineHeight: 1,
          }}
        >
          {brandLabel}
        </div>

        {/* Tagline: khớp y ≈ 18.2%..19.7% trên thẻ VIP */}
        <div
          className="absolute left-[7.13%] top-[19%] -translate-y-1/2 whitespace-nowrap font-bold"
          style={{
            color: mutedColor,
            fontSize: '8.2cqw',
            lineHeight: 1,
            letterSpacing: '0.01em',
          }}
        >
          Nâng Tầm Giá Trị - Tự Tin Tỏa sáng
        </div>

        {/* Logo góc phải trên + nhãn ưu đãi nhỏ */}
        <div className="absolute right-[6.5%] top-[5.2%] flex flex-col items-center">
          {logoSrc && !logoError ? (
            <img
              src={logoSrc}
              alt=""
              draggable={false}
              onError={() => setLogoError(true)}
              className="w-auto object-contain"
              style={{
                height: '62cqw',
                filter: isLight ? 'brightness(0)' : 'brightness(0) invert(1)',
                opacity: 0.94,
              }}
            />
          ) : (
            code && (
              <div
                className="uppercase tracking-[0.08em]"
                style={{
                  color: mutedColor,
                  fontFamily: 'Georgia, "Times New Roman", serif',
                  fontSize: '10cqw',
                  fontWeight: 700,
                }}
              >
                {code}
              </div>
            )
          )}
          {metaText && (
            <div
              className="mt-[3cqw] whitespace-nowrap font-bold"
              style={{
                color: mutedColor,
                fontFamily: '"Card Bodoni", "Bodoni MT", Georgia, "Times New Roman", serif',
                fontSize: '10cqw',
                lineHeight: 1.1,
              }}
            >
              {metaText}
            </div>
          )}
        </div>

        {/* Tên hạng: khớp y ≈ 32%..39% (tâm 35.5%) trên thẻ VIP */}
        <div
          className="absolute left-[7.13%] top-[35.5%] max-w-[66%] -translate-y-1/2 truncate font-bold uppercase tracking-[0.08em]"
          style={{
            fontFamily: '"Card Bodoni", "Bodoni MT", Georgia, "Times New Roman", serif',
            fontSize: `min(24.5cqw, ${(330 / Math.max(displayName.length, 1)).toFixed(2)}cqw)`,
            lineHeight: 1,
          }}
        >
          {displayName}
        </div>

        {/* Số thẻ: chính xác theo rankCardArt.ts (codeLeft 7.13%, codeTop 69.36%, font 5.15 * 3281/2490 = 6.79cqw × 4 = 27.15cqw, mỗi ký tự 0.68em) */}
        <div
          className="absolute left-[7.13%] top-[69.36%] -translate-y-1/2 whitespace-nowrap font-bold leading-none"
          style={{
            fontFamily: '"Card Bodoni", "Bodoni MT", Georgia, "Times New Roman", serif',
            fontSize: `min(27.15cqw, ${(410 / Math.max(displayNumber.length, 1)).toFixed(2)}cqw)`,
          }}
        >
          {displayNumber.split('').map((char, index) => (
            <span key={index} className="inline-block w-[0.68em] text-center">{char}</span>
          ))}
        </div>

        {/* Dòng VALID THROUGH: khớp tâm y = 83.5% trên thẻ VIP */}
        <div
          className="absolute left-[7.13%] top-[83.5%] -translate-y-1/2 whitespace-nowrap font-bold uppercase"
          style={{
            color: mutedColor,
            fontFamily: 'Arial, sans-serif',
            fontSize: '9.4cqw',
            lineHeight: 1,
            letterSpacing: '0.01em',
          }}
        >
          Valid Through{showDateBoxes ? '' : ' :'}
        </div>

        {showDateBoxes ? (
          <>
            {/* Nhãn From: / To: căn phải sát trước ô MM */}
            <div
              className="absolute top-[83.5%] -translate-y-1/2 -translate-x-full whitespace-nowrap font-bold"
              style={{
                left: '39.6%',
                color: mutedColor,
                fontFamily: 'Arial, sans-serif',
                fontSize: '9.4cqw',
                lineHeight: 1,
              }}
            >
              From:
            </div>
            <div
              className="absolute top-[83.5%] -translate-y-1/2 -translate-x-full whitespace-nowrap font-bold"
              style={{
                left: '58.6%',
                color: mutedColor,
                fontFamily: 'Arial, sans-serif',
                fontSize: '9.4cqw',
                lineHeight: 1,
              }}
            >
              To:
            </div>
            {/* Dấu nối mảnh giữa MM và YY */}
            <span
              aria-hidden
              className="absolute top-[83.5%] -translate-x-1/2 -translate-y-1/2"
              style={{ left: '47.15%', width: '1.1%', height: '0.4%', background: 'rgba(110, 152, 156, 0.9)' }}
            />
            <span
              aria-hidden
              className="absolute top-[83.5%] -translate-x-1/2 -translate-y-1/2"
              style={{ left: '66.15%', width: '1.1%', height: '0.4%', background: 'rgba(110, 152, 156, 0.9)' }}
            />
            {/* 4 ô trắng đặt đúng tọa độ tâm [44.2, 50.1, 63.21, 69.1]% — rộng 4.9%, cao 8.3% */}
            {DATE_BOX_CENTERS.map((left, index) => (
              <span
                key={left}
                className="absolute top-[83.5%] grid -translate-x-1/2 -translate-y-1/2 place-items-center bg-white font-bold text-[#111] tabular-nums"
                style={{
                  left: `${left}%`,
                  width: '4.9%',
                  height: '8.3%',
                  borderRadius: '3cqw',
                  border: '1.4cqw solid rgba(110, 152, 156, 0.85)',
                  fontFamily: 'Arial, sans-serif',
                  fontSize: '11.85cqw',
                  lineHeight: 1,
                }}
              >
                {dateValues[index]}
              </span>
            ))}
          </>
        ) : (
          <div
            className="absolute left-[39.6%] top-[83.5%] -translate-y-1/2 whitespace-nowrap font-medium"
            style={{
              color: mutedColor,
              fontFamily: 'Arial, sans-serif',
              fontSize: '9.4cqw',
              lineHeight: 1,
            }}
          >
            {displayValidity}
          </div>
        )}

        {/* Dòng CARDMEMBER: khớp y ≈ 91.1%..93.6% (tâm 92.4%) trên thẻ VIP */}
        <div
          className="absolute left-[7.13%] top-[92.4%] -translate-y-1/2 whitespace-nowrap font-bold uppercase"
          style={{
            color: mutedColor,
            fontFamily: 'Arial, sans-serif',
            fontSize: '9.4cqw',
            letterSpacing: '0.16em',
            lineHeight: 1,
          }}
        >
          CARDMEMBER
        </div>
      </div>
    </div>
  )
}
