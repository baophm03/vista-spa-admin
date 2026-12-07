import { useEffect, useMemo, useRef, useState } from 'react'
import { Button } from 'antd'
import {
  CloseOutlined,
  GiftOutlined,
  RightOutlined,
  SyncOutlined,
} from '@ant-design/icons'
import links from '@/configs/links'
import { useBrandRuntime } from '@/themeRuntime'
import { PRIZE_TYPE_META } from './constants'

/** 5 giải thưởng mẫu chuẩn y đúc 100% hình thiết kế */
export const DEFAULT_DESIGN_PRIZES: SpinWheelPrize[] = [
  { id: 'design-1', name: 'Voucher\nGiảm 50%', prize_type: 'VOUCHER' },
  { id: 'design-2', name: 'Liệu trình\nChăm sóc da', prize_type: 'SERVICE' },
  { id: 'design-3', name: 'Voucher\nGiảm 30%', prize_type: 'VOUCHER' },
  { id: 'design-4', name: 'Quà tặng\nxinh xắn', prize_type: 'PRODUCT' },
  { id: 'design-5', name: 'Voucher\nGiảm 20%', prize_type: 'DISCOUNT' },
]

export interface SpinWheelPrize {
  id?: string
  name?: string
  prize_type?: string
}

export interface WheelSpinResult {
  prize?: SpinWheelPrize | null
  spin?: { is_win?: boolean }
}

interface WheelSpinModalProps {
  open: boolean
  prizes: SpinWheelPrize[]
  wheelName?: string
  customerName?: string
  spinsLeft?: number
  waiting: boolean
  result: WheelSpinResult | null
  error?: string | null
  onSpin: () => void
  onClose: () => void
}

/** Kiểu vòng quay đồng bộ với mini app: múi tím neon / kem, viền chia múi vàng */
const WHEEL_SLICE_STYLES = [
  { fill: '#FFF8FD', text: '#561B69', icon: '#5A176B' },
  { fill: '#D9A9E8', text: '#561B69', icon: '#5A176B' },
]
/** Múi cuối khi tổng số múi lẻ dùng tím nhạt riêng để không trùng màu với múi đầu */
const WHEEL_ODD_LAST_STYLE = { fill: '#EBCBF4', text: '#561B69', icon: '#5A176B' }
const WHEEL_SIZE = 260
const WHEEL_CENTER = WHEEL_SIZE / 2
const WHEEL_RADIUS = 126
const BULB_COUNT = 24

const wheelPolar = (angle: number, r: number) => {
  const rad = ((angle - 90) * Math.PI) / 180
  return [WHEEL_CENTER + r * Math.cos(rad), WHEEL_CENTER + r * Math.sin(rad)]
}

function wheelSlicePath(from: number, to: number) {
  const [x1, y1] = wheelPolar(from, WHEEL_RADIUS)
  const [x2, y2] = wheelPolar(to, WHEEL_RADIUS)
  return `M${WHEEL_CENTER} ${WHEEL_CENTER} L${x1} ${y1} A${WHEEL_RADIUS} ${WHEEL_RADIUS} 0 ${to - from > 180 ? 1 : 0} 1 ${x2} ${y2} Z`
}

/** Tách tên giải thành tối đa 2 dòng ngắn để vừa trong múi */
function wrapLabel(text: string, max: number, maxLines = 2): string[] {
  const words = text.replace(/\n/g, ' ').trim().split(/\s+/)
  const lines: string[] = []
  let cur = ''
  for (const word of words) {
    if (!cur) cur = word
    else if (`${cur} ${word}`.length <= max) cur += ` ${word}`
    else {
      lines.push(cur)
      cur = word
    }
  }
  if (cur) lines.push(cur)
  const out = lines.slice(0, maxLines).map((line) => (line.length > max ? `${line.slice(0, max - 1)}…` : line))
  if (lines.length > maxLines) out[maxLines - 1] = `${out[maxLines - 1].replace(/…$/, '')}…`
  return out
}

/** Loại giải → nhóm icon (cùng tên nhóm với mini app) */
function prizeTier(prize: SpinWheelPrize): string {
  switch ((prize.prize_type || '').toUpperCase()) {
    case 'VOUCHER':
    case 'DISCOUNT':
      return 'Voucher'
    case 'POINTS':
      return 'Điểm'
    case 'SERVICE':
      return 'Dịch vụ'
    case 'NONE':
      return 'May mắn'
    default:
      return 'Quà tặng'
  }
}

const WHEEL_TIER_ICON: Record<string, string> = {
  Voucher: 'M2 9a3 3 0 0 1 0 6v2a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-2a3 3 0 0 1 0-6V7a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2z M15 9l-6 6 M9.5 9.5h.01 M14.5 14.5h.01',
  'Điểm': 'M12 2l3 6.3 6.9.9-5 4.9 1.2 6.9L12 17.6 5.9 21l1.2-6.9-5-4.9 6.9-.9z',
  'Quà tặng': 'M20 12v10H4V12 M2 7h20v5H2z M12 22V7 M12 7H7.5a2.5 2.5 0 0 1 0-5C11 2 12 7 12 7z M12 7h4.5a2.5 2.5 0 0 0 0-5C13 2 12 7 12 7z',
  'Dịch vụ': 'M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9z M19 16l.7 1.8 1.8.7-1.8.7L19 21l-.7-1.8-1.8-.7 1.8-.7z',
  'May mắn': 'M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9z',
}

/** Đọc góc quay hiện tại từ transform matrix */
function currentRotationDeg(el: HTMLElement | null): number {
  if (!el) return 0
  const transform = getComputedStyle(el).transform
  if (!transform || transform === 'none') return 0
  try {
    const matrix = new DOMMatrixReadOnly(transform)
    return (Math.atan2(matrix.b, matrix.a) * 180) / Math.PI
  } catch {
    return 0
  }
}

/**
 * Đảm bảo vòng quay luôn có ít nhất 5 hoặc 6 nan quạt đối xứng tuyệt đẹp,
 * tránh trường hợp chỉ có 1-2 giải làm vòng quay bị cắt đôi thành 2 nửa xấu xí.
 */
function buildBalancedWheelPrizes(sourcePrizes: SpinWheelPrize[]): SpinWheelPrize[] {
  if (!sourcePrizes || sourcePrizes.length === 0) {
    return DEFAULT_DESIGN_PRIZES
  }
  if (sourcePrizes.length >= 5) {
    return sourcePrizes
  }
  if (sourcePrizes.length === 1) {
    return [sourcePrizes[0], sourcePrizes[0], sourcePrizes[0], sourcePrizes[0], sourcePrizes[0], sourcePrizes[0]]
  }
  if (sourcePrizes.length === 2) {
    return [
      sourcePrizes[0],
      sourcePrizes[1],
      sourcePrizes[0],
      sourcePrizes[1],
      sourcePrizes[0],
      sourcePrizes[1],
    ]
  }
  if (sourcePrizes.length === 3) {
    return [
      sourcePrizes[0],
      sourcePrizes[1],
      sourcePrizes[2],
      sourcePrizes[0],
      sourcePrizes[1],
      sourcePrizes[2],
    ]
  }
  if (sourcePrizes.length === 4) {
    return [
      sourcePrizes[0],
      sourcePrizes[1],
      sourcePrizes[2],
      sourcePrizes[3],
      sourcePrizes[0],
      sourcePrizes[1],
      sourcePrizes[2],
      sourcePrizes[3],
    ]
  }
  return sourcePrizes
}

const SPIN_TURNS = 6
const ANIMATION_MS = 2600
const STOP_EASING = 'cubic-bezier(0.35, 0.3, 0.55, 1)'

export default function WheelSpinModal({
  open,
  prizes,
  wheelName,
  customerName,
  spinsLeft,
  waiting,
  result,
  error,
  onSpin,
  onClose,
}: WheelSpinModalProps) {
  const brand = useBrandRuntime()
  const logoSrc = brand.logoUrl ? links.imageEndpoint + brand.logoUrl : '/phung-nguyen-logo-clean.png'
  const [rotation, setRotation] = useState(0)
  const [revealed, setRevealed] = useState(false)
  const [highlightedSegmentIndex, setHighlightedSegmentIndex] = useState<number | null>(null)
  const [termsOpen, setTermsOpen] = useState(false)
  const wheelRef = useRef<HTMLDivElement>(null)
  const spinAnimationRef = useRef<Animation | null>(null)
  const stopAnimationRef = useRef<Animation | null>(null)

  // Danh sách nan quạt được chuẩn hóa (luôn đủ ít nhất 5 cánh đều đặn)
  const displayPrizes = useMemo(() => buildBalancedWheelPrizes(prizes), [prizes])
  const segmentCount = displayPrizes.length
  const segAngle = 360 / segmentCount
  const fontSize = segmentCount >= 13 ? 6.5 : segmentCount >= 9 ? 7.5 : segmentCount >= 7 ? 8.5 : 9
  const iconSize = segmentCount >= 13 ? 13 : segmentCount >= 9 ? 16 : 20
  // Bề rộng chữ tối đa = dây cung của múi tại vị trí chữ (chừa lề) để không lấn múi bên cạnh
  const textRadius = WHEEL_RADIUS * 0.58
  const textWidth = 2 * textRadius * Math.sin(Math.PI / segmentCount) * 0.8
  const labelMax = Math.max(5, Math.floor(textWidth / (fontSize * 0.56)))
  const labelLines = segmentCount >= 9 ? 3 : 2

  const prize = result?.prize ?? null
  const isWinningResult = Boolean(
    prize && (result?.spin?.is_win ?? prize.prize_type?.toUpperCase() !== 'NONE'),
  )
  const canSpinAgain = spinsLeft === undefined || spinsLeft > 0
  const isSpinning = waiting || Boolean(result && !revealed)

  const handleSpin = () => {
    if (waiting || !canSpinAgain) return
    setRevealed(false)
    setHighlightedSegmentIndex(null)
    const wheel = wheelRef.current
    if (wheel) {
      spinAnimationRef.current?.cancel()
      stopAnimationRef.current?.cancel()
      const start = rotation
      spinAnimationRef.current = wheel.animate(
        [
          { transform: `rotate(${start}deg)` },
          { transform: `rotate(${start + 360}deg)` },
        ],
        { duration: 500, easing: 'linear', iterations: Infinity },
      )
    }
    onSpin()
  }

  useEffect(() => {
    spinAnimationRef.current?.cancel()
    stopAnimationRef.current?.cancel()
    spinAnimationRef.current = null
    stopAnimationRef.current = null
    if (!open) return
    if (wheelRef.current) wheelRef.current.style.transform = 'rotate(0deg)'
    setRotation(0)
    setRevealed(false)
    setHighlightedSegmentIndex(null)
    setTermsOpen(false)
  }, [open])

  useEffect(() => {
    const wheel = wheelRef.current
    if (!open || !result || !wheel) return

    const current = currentRotationDeg(wheel)
    wheel.style.transform = `rotate(${current}deg)`
    spinAnimationRef.current?.cancel()
    spinAnimationRef.current = null

    // Tìm vị trí nan quạt trúng thưởng
    const matchingIndices: number[] = []
    displayPrizes.forEach((item, idx) => {
      if (prize?.id && item.id === prize.id) matchingIndices.push(idx)
      else if (prize?.name && item.name === prize.name) matchingIndices.push(idx)
      else if (prize?.prize_type === 'NONE' && item.prize_type === 'NONE') matchingIndices.push(idx)
    })

    const targetIndex = matchingIndices.length > 0
      ? matchingIndices[Math.floor(Math.random() * matchingIndices.length)]
      : Math.floor(Math.random() * segmentCount)

    // Ô targetIndex nằm ở góc targetIndex * segAngle
    const angleOfIndex = targetIndex * segAngle
    const jitter = (Math.random() - 0.5) * segAngle * 0.22
    const targetMod = (((-angleOfIndex + jitter) % 360) + 360) % 360
    const target = current + SPIN_TURNS * 360 + ((targetMod - (current % 360) + 360) % 360)

    const animation = wheel.animate(
      [
        { transform: `rotate(${current}deg)` },
        { transform: `rotate(${target}deg)` },
      ],
      { duration: ANIMATION_MS, easing: STOP_EASING, fill: 'forwards' },
    )
    stopAnimationRef.current = animation
    animation.onfinish = () => {
      wheel.style.transform = `rotate(${target}deg)`
      animation.cancel()
      stopAnimationRef.current = null
      setRotation(target)
      setHighlightedSegmentIndex(targetIndex)
      setRevealed(true)
    }

    return () => {
      animation.onfinish = null
      animation.cancel()
      if (stopAnimationRef.current === animation) stopAnimationRef.current = null
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, result])

  useEffect(() => {
    const wheel = wheelRef.current
    if (!open || !error || !wheel) return

    const current = currentRotationDeg(wheel)
    wheel.style.transform = `rotate(${current}deg)`
    spinAnimationRef.current?.cancel()
    spinAnimationRef.current = null
    setRotation(current)
  }, [open, error])

  if (!open) return null

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="lucky-wheel-title"
      className="fixed inset-0 z-[1400] flex items-end justify-center bg-[#2A1533]/45 text-center font-sans backdrop-blur-[2px] selection:bg-[#E2B7F4] sm:items-center sm:p-3 md:p-0"
      onClick={onClose}
    >
      <div
        className="relative flex h-dvh w-full flex-col overflow-y-auto overflow-x-hidden overscroll-contain bg-[#FAF1FC] text-[#3A1448] sm:max-md:h-auto sm:max-md:max-h-[96dvh] sm:max-md:max-w-[430px] sm:max-md:rounded-[22px] sm:max-md:shadow-[0_24px_80px_rgba(30,10,40,0.35)]"
        onClick={(event) => event.stopPropagation()}
      >
      {/* Background lavender silk spa y hệt ảnh thiết kế */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-cover bg-center bg-no-repeat"
        style={{ backgroundImage: "url('/lucky-wheel-lavender-bg.png')" }}
      />

      {/* Header bar: Logo to đẹp rõ nét bên trái, Nút Thể lệ đúng chuẩn bên phải */}
      <header className="relative z-10 mx-auto flex w-full max-w-[1550px] shrink-0 items-center justify-between gap-3 px-4 pb-2 pt-[max(0.75rem,env(safe-area-inset-top))] sm:px-6 sm:pt-4">
        {/* Dùng ảnh logo đầy đủ nội dung thương hiệu */}
        <div className="flex items-center">
          <img
            src={logoSrc}
            alt={brand.name}
            className="h-[clamp(2.75rem,8dvh,5rem)] w-auto max-w-[min(40vw,12rem)] object-contain drop-shadow-md transition-transform hover:scale-105"
          />
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={() => setTermsOpen(true)}
            className="inline-flex h-10 items-center gap-2 rounded-full border border-white/90 bg-white px-3.5 text-sm font-semibold text-[#7E259B] shadow-[0_4px_18px_rgba(110,38,132,0.14)] transition-shadow hover:shadow-[0_6px_22px_rgba(110,38,132,0.22)]"
          >
            <GiftOutlined className="text-base text-[#8C28AC]" />
            <span>Thể lệ</span>
          </button>
          <button
            type="button"
            aria-label="Đóng màn hình quay"
            onClick={onClose}
            className="grid size-10 place-items-center rounded-full border border-white/90 bg-white/65 text-sm text-[#72218E]/75 transition-colors hover:bg-white hover:text-[#421453]"
          >
            <CloseOutlined />
          </button>
        </div>
      </header>

      {/* Main Container */}
      <main className="relative z-10 mx-auto flex w-full max-w-[1400px] flex-1 flex-col items-center overflow-x-clip px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-1 sm:px-8 sm:pb-4 md:justify-center-safe">
        {/* Huy hiệu VÒNG QUAY MAY MẮN kết hợp tên chương trình sang trọng */}
        <div className="relative -top-12 inline-flex h-12 max-w-full shrink-0 items-center gap-2 rounded-full border border-[#E8D9D0] bg-white/85 px-3 shadow-[0_5px_18px_rgba(97,55,102,0.10)] backdrop-blur-sm sm:gap-3 sm:px-4">
          <span className="grid size-8 shrink-0 place-items-center rounded-full bg-[#F5EAF6] text-sm text-[#8D42A0]">
            <GiftOutlined />
          </span>
          <span className="whitespace-nowrap text-[11px] font-semibold uppercase tracking-[0.16em] text-[#907C91] sm:text-xs">
            VÒNG QUAY MAY MẮN
          </span>
          {wheelName && (
            <>
              <span aria-hidden="true" className="h-5 w-px shrink-0 bg-[#E5D7DF]" />
              <span
                className="min-w-0 truncate text-sm font-semibold text-[#5C4563] sm:text-base"
                title={wheelName}
                style={{ fontFamily: "'Playfair Display', 'Be Vietnam Pro', serif" }}
              >
                {wheelName}
              </span>
            </>
          )}
        </div>

        {/* Tiêu đề chính không bị lỗi tách dấu Tiếng Việt */}
        <h1
          id="lucky-wheel-title"
          className="relative -top-12 mb-0 mt-2 font-bold leading-[1.15] text-[#341144] text-[clamp(1.65rem,min(4vw,5dvh),3rem)]"
          style={{ fontFamily: "'Playfair Display', 'Be Vietnam Pro', serif", letterSpacing: '0px' }}
        >
          {revealed ? (isWinningResult ? 'Chúc mừng bạn, ' : 'Hẹn bạn lần sau, ') : 'Tham gia ngay, '}
          <span className="relative inline-block bg-gradient-to-r from-[#BE42C8] via-[#AC2EB9] to-[#7E2BAE] bg-clip-text text-transparent">
            {revealed ? (isWinningResult ? 'nhận quà!' : 'chúc may mắn!') : 'nhận quà'}
          </span>
          <span
            aria-hidden="true"
            className="ml-1 inline-block select-none text-[clamp(1.2rem,2.2vw,2rem)] text-[#BE42C8] drop-shadow-sm"
          >
            ✦
          </span>
        </h1>

        {/* Slogan kèm 2 đường gạch chỉ 2 bên như thiết kế gốc */}
        <div className="relative -top-12 mt-1.5 flex w-full max-w-[48rem] items-center gap-4 text-xs sm:text-base text-[#663F72]">
          <span className="h-px flex-1 bg-[#DDBEE8]" />
          <p className="mb-0 text-center font-normal">
            {revealed
              ? isWinningResult
                ? `Phần quà may mắn${customerName ? ` của ${customerName}` : ''} đã thuộc về bạn!`
                : 'Cảm ơn bạn đã tham gia cùng NewSkyVista!'
              : 'Cùng NewSkyVista lan tỏa vẻ đẹp và yêu thương!'}
          </p>
          <span className="h-px flex-1 bg-[#DDBEE8]" />
        </div>

        {/* Vòng quay — cùng kiểu với mini app: viền vàng có đèn, múi tím/kem, kim chốt vàng, nút giữa vàng */}
        <div
          className="relative -mt-4 aspect-square max-w-full shrink-0 select-none [container-type:inline-size]"
          style={{ width: 'min(84vw, 29rem, 46dvh)' }}
        >
          <div className="absolute inset-x-[8%] -bottom-3 h-6 rounded-[100%] bg-black/30 blur-lg" />

          {/* Viền vàng + đèn (đứng yên) */}
          <svg aria-hidden="true" viewBox="0 0 300 300" className="absolute inset-0 size-full">
            <defs>
              <linearGradient id="lwRim" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#fff6d6" />
                <stop offset="38%" stopColor="#f6cf6a" />
                <stop offset="72%" stopColor="#e2a93a" />
                <stop offset="100%" stopColor="#ffeaa8" />
              </linearGradient>
              <radialGradient id="lwBulb" cx="0.4" cy="0.35" r="0.7">
                <stop offset="0%" stopColor="#ffffff" />
                <stop offset="60%" stopColor="#fff1c4" />
                <stop offset="100%" stopColor="#e6bd62" />
              </radialGradient>
            </defs>
            <circle cx="150" cy="150" r="149" fill="url(#lwRim)" />
            <circle cx="150" cy="150" r="140" fill="none" stroke="rgba(255,255,255,0.55)" strokeWidth="1.2" />
            <circle cx="150" cy="150" r="133" fill="#6a27c9" stroke="#ffeaa8" strokeWidth="2" />
            {Array.from({ length: BULB_COUNT }, (_, i) => {
              const rad = (((360 / BULB_COUNT) * i - 90) * Math.PI) / 180
              const on = i % 2 === 0
              return (
                <circle
                  key={i}
                  cx={150 + 144.5 * Math.cos(rad)}
                  cy={150 + 144.5 * Math.sin(rad)}
                  r="3.4"
                  fill={on ? 'url(#lwBulb)' : '#fff7dc'}
                  opacity={on ? 1 : 0.85}
                  className={on && !isSpinning ? 'animate-pulse' : undefined}
                  style={on ? { animationDelay: `${(i * 90) % 1200}ms` } : undefined}
                />
              )
            })}
          </svg>

          {/* Đĩa quay xoay tròn */}
          <div
            ref={wheelRef}
            role="img"
            aria-label={`Vòng quay ${wheelName || 'may mắn'}`}
            className="absolute overflow-hidden rounded-full"
            style={{ inset: '6.9%', transform: `rotate(${rotation}deg)`, willChange: 'transform' }}
          >
            <svg viewBox={`0 0 ${WHEEL_SIZE} ${WHEEL_SIZE}`} className="size-full">
              {displayPrizes.map((item, index) => {
                // Múi index nằm giữa đỉnh khi góc quay 0 (khớp logic dừng ở ô trúng)
                const mid = index * segAngle
                const from = mid - segAngle / 2
                const to = mid + segAngle / 2
                const style =
                  segmentCount % 2 === 1 && index === segmentCount - 1
                    ? WHEEL_ODD_LAST_STYLE
                    : WHEEL_SLICE_STYLES[index % WHEEL_SLICE_STYLES.length]
                const tier = prizeTier(item)
                const label = wrapLabel(item.name || PRIZE_TYPE_META[item.prize_type ?? '']?.label || 'Phần quà', labelMax, labelLines)
                const iconScale = iconSize / 24
                const textY = -textRadius
                const iconY = -(WHEEL_RADIUS * 0.8)
                const highlighted = highlightedSegmentIndex === index
                return (
                  <g key={item.id ?? index}>
                    <path d={wheelSlicePath(from, to)} fill={style.fill} stroke="#f6d77f" strokeWidth="1.4" />
                    {highlighted && <path d={wheelSlicePath(from, to)} fill="rgba(255,255,255,0.28)" stroke="#fff5d6" strokeWidth="1" />}
                    <g transform={`translate(${WHEEL_CENTER} ${WHEEL_CENTER}) rotate(${mid})`}>
                      <g
                        transform={`translate(${-iconSize / 2} ${iconY - iconSize / 2}) scale(${iconScale})`}
                        fill="none"
                        stroke={style.icon}
                        strokeWidth="1.7"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <path d={WHEEL_TIER_ICON[tier] ?? WHEEL_TIER_ICON['Quà tặng']} />
                      </g>
                      <text textAnchor="middle" fontSize={fontSize} fontWeight={700} fill={style.text}>
                        {label.map((line, li) => (
                          <tspan
                            key={li}
                            x={0}
                            y={textY - ((label.length - 1) * (fontSize + 1.5)) / 2 + li * (fontSize + 1.5) + fontSize / 3}
                            {...(line.length * fontSize * 0.56 > textWidth
                              ? { textLength: textWidth, lengthAdjust: 'spacingAndGlyphs' as const }
                              : {})}
                          >
                            {line}
                          </tspan>
                        ))}
                      </text>
                    </g>
                  </g>
                )
              })}
              <circle cx={WHEEL_CENTER} cy={WHEEL_CENTER} r={WHEEL_RADIUS} fill="none" stroke="#f4d9a0" strokeWidth="2" opacity="0.9" />
            </svg>
          </div>

          {/* Kim chỉ chốt vàng ở đỉnh */}
          <svg
            aria-hidden="true"
            viewBox="0 0 40 52"
            className="pointer-events-none absolute -top-3 left-1/2 z-30 w-[11%] -translate-x-1/2 drop-shadow-[0_3px_4px_rgba(0,0,0,0.5)]"
          >
            <defs>
              <linearGradient id="lwPin" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#fff6c2" />
                <stop offset="100%" stopColor="#f5b020" />
              </linearGradient>
            </defs>
            <path d="M20 50 L5 22 A16 16 0 1 1 35 22 Z" fill="url(#lwPin)" stroke="#c98a12" strokeWidth="1.5" />
            <circle cx="20" cy="17" r="5.5" fill="#8b35e8" />
          </svg>

          {/* Nút giữa: QUAY + số lượt còn lại */}
          <button
            type="button"
            aria-label={isSpinning ? 'Vòng quay đang quay' : 'Nhấn để quay ngay'}
            disabled={isSpinning || !canSpinAgain || prizes.length === 0}
            onClick={handleSpin}
            className="absolute left-1/2 top-1/2 z-20 flex aspect-square w-[27%] -translate-x-1/2 -translate-y-1/2 flex-col items-center justify-center rounded-full border-[3px] border-[#fff7d1] transition-transform active:scale-95 disabled:cursor-default disabled:opacity-90"
            style={{
              background: canSpinAgain
                ? 'radial-gradient(circle at 35% 30%, #fffbe3 0%, #ffd95a 48%, #f3a921 100%)'
                : 'radial-gradient(circle at 35% 30%, #e1d9ec 0%, #a89db8 100%)',
              boxShadow: '0 8px 20px rgba(0,0,0,0.35)',
            }}
          >
            <span aria-hidden="true" className="absolute inset-[5px] rounded-full border border-[#e39a14]/45" />
            <span className="relative text-[5.2cqw] font-black leading-none tracking-wider text-[#6a1fc9]">
              {isSpinning ? '...' : 'QUAY'}
            </span>
            {spinsLeft !== undefined && (
              <span className="relative mt-[1cqw] text-[3.2cqw] font-bold leading-none text-[#6a1fc9]/85">
                {Math.max(0, spinsLeft)} lượt
              </span>
            )}
          </button>
        </div>

        {/* Thông báo lỗi nếu có */}
        {!prizes.length && <p role="status" className="mt-3 text-sm text-[#663F72]">Vòng quay chưa tải được danh sách giải thưởng hoặc chưa có giải.</p>}

        {error && (
          <div role="alert" className="mt-3 max-w-md rounded-xl border border-rose-200 bg-white/95 px-4 py-2 text-xs font-medium text-rose-700 shadow-sm sm:text-sm">
            {error}
          </div>
        )}

        {/* Kết quả trúng thưởng */}
        {revealed && isWinningResult && prize && (
          <div
            role="status"
            className="mt-3 flex w-full max-w-[400px] items-center gap-3 rounded-lg border border-[var(--brand-border-soft)] bg-[var(--brand-bg-card,#FFFFFF)] px-4 py-3 text-left"
          >
            <GiftOutlined aria-hidden="true" className="shrink-0 text-lg text-[var(--brand-primary)]" />
            <div className="min-w-0 flex-1 text-left">
              <div className="text-xs text-[var(--brand-textSecondary)]">
                Bạn vừa nhận
              </div>
              <div className="break-words text-sm font-semibold leading-snug text-[var(--brand-text)]">
                {prize.name || 'Phần quà may mắn'}
              </div>
            </div>
            {prize.prize_type && (
              <span className="shrink-0 border-l border-[var(--brand-border-soft)] pl-3 text-xs text-[var(--brand-textSecondary)]">
                {PRIZE_TYPE_META[prize.prize_type]?.label ?? prize.prize_type}
              </span>
            )}
          </div>
        )}

        {revealed && !isWinningResult && (
          <div
            role="status"
            className="mt-3 flex w-full max-w-[392px] items-center justify-center gap-2 rounded-2xl border border-[#E9D7E6] bg-white/95 px-5 py-3 text-xs font-medium text-[#6C427B] shadow-sm backdrop-blur-md"
          >
            <span className="sm:whitespace-nowrap">🍀 Cảm ơn bạn đã tham gia! Chúc bạn may mắn lần sau.</span>
          </div>
        )}

        {/* Nút hành động QUAY NGAY bên dưới vòng quay y hệt thiết kế */}
        <Button
          type="primary"
          size="large"
          icon={<SyncOutlined />}
          loading={isSpinning}
          disabled={isSpinning || (!result && (!canSpinAgain || prizes.length === 0))}
          onClick={result && revealed && !canSpinAgain ? onClose : handleSpin}
          className="!mt-3 !h-11 !min-w-[16rem] !rounded-full !border !border-[#F0A6F6]/70 !px-8 !text-sm !font-bold !tracking-wider !text-white !shadow-[0_10px_30px_rgba(142,35,165,0.42)] transition-transform hover:scale-[1.02] active:scale-[0.98] sm:!h-12 sm:!min-w-[18rem] sm:!text-base"
          style={{
            background: 'linear-gradient(90deg, #A828A4 0%, #8E23A5 50%, #6E1F9A 100%)',
          }}
        >
          <span>
            {isSpinning
              ? 'ĐANG QUAY...'
              : result
                ? canSpinAgain ? 'QUAY TIẾP' : 'HOÀN TẤT'
                : !canSpinAgain
                  ? 'HẾT LƯỢT'
                  : error
                    ? 'THỬ LẠI'
                    : 'QUAY NGAY'}
          </span>
          {!waiting && !result && canSpinAgain && <RightOutlined className="!text-xs" />}
        </Button>

        {spinsLeft !== undefined && (
          <p aria-live="polite" className="mb-0 mt-2 text-xs font-medium text-[#76537D] sm:text-sm">
            Bạn còn <strong className="text-[#552A65]">{Math.max(0, spinsLeft)}</strong> lượt quay
          </p>
        )}

      </main>

      {/* Modal Thể lệ */}
      {termsOpen && (
        <div
          className="fixed inset-0 z-[1500] grid place-items-center bg-[#241923]/45 px-4 py-6 backdrop-blur-[2px]"
          onClick={() => setTermsOpen(false)}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="lucky-wheel-terms-title"
            className="w-full max-w-[430px] rounded-[18px] border border-[#E8DDD7] bg-[#FFFEFC] p-6 text-left shadow-[0_18px_48px_rgba(49,30,42,0.18)] sm:p-7"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="mb-1 text-[11px] font-medium uppercase tracking-[0.16em] text-[#9A817C]">
                  Vòng quay may mắn
                </p>
                <h2
                  id="lucky-wheel-terms-title"
                  className="mb-0 text-[23px] font-medium text-[#432A42]"
                  style={{ fontFamily: "'Playfair Display', 'Be Vietnam Pro', serif" }}
                >
                  Thể lệ tham gia
                </h2>
              </div>
              <Button
                type="text"
                aria-label="Đóng thể lệ"
                icon={<CloseOutlined />}
                onClick={() => setTermsOpen(false)}
                className="!mt-[-4px] !text-[#8A777F] hover:!bg-[#F5EFEC] hover:!text-[#432A42]"
              />
            </div>
            <div className="my-4 h-px bg-[#EDE3DE]" />
            <ul className="mb-0 mt-0 space-y-3.5 p-0 text-sm leading-[1.7] text-[#62545D] [list-style:none]">
              <li className="flex gap-3">
                <span aria-hidden="true" className="mt-[9px] size-1.5 shrink-0 rounded-full bg-[#B59471]" />
                <span>Nhấn nút <strong className="font-semibold text-[#553650]">Quay ngay</strong> để bắt đầu lượt.</span>
              </li>
              <li className="flex gap-3">
                <span aria-hidden="true" className="mt-[9px] size-1.5 shrink-0 rounded-full bg-[#B59471]" />
                <span>Phần quà được xác định theo vị trí mũi tên khi vòng quay dừng.</span>
              </li>
              <li className="flex gap-3">
                <span aria-hidden="true" className="mt-[9px] size-1.5 shrink-0 rounded-full bg-[#B59471]" />
                <span>Số lượt quay áp dụng theo chương trình dành cho khách hàng.</span>
              </li>
            </ul>
            <Button
              type="primary"
              block
              onClick={() => setTermsOpen(false)}
              className="!mt-6 !h-11 !rounded-[10px] !border-[#6F4265] !bg-[#6F4265] !font-medium !shadow-none hover:!border-[#5D3556] hover:!bg-[#5D3556]"
            >
              Đóng
            </Button>
          </section>
        </div>
      )}
      </div>
    </div>
  )
}
