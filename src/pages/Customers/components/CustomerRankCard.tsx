import { useEffect, useRef, useState } from 'react'
import { ExpandOutlined, MinusOutlined, PlusOutlined, ReloadOutlined, SwapOutlined } from '@ant-design/icons'
import { Button, Modal } from 'antd'
import dayjs from 'dayjs'
import { getRankCardArt, rankCardImageBox, RANK_CARD_FRONT_LAYOUT } from '@/utils/rankCardArt'
import { fileSrc } from '@/hooks/useFileUrl'
import RankCardFrontArtwork from '@/components/RankCardFrontArtwork'
import RankColorCard from '@/components/RankColorCard'

const initialPose = { x: 0, y: 0, animate: false }

export default function CustomerRankCard({ rankName, rankCode, color, customerCode, imageFile, backImageFile, achievedAt, expiresAt }: {
  rankName?: string
  rankCode?: string | null
  /** Màu thẻ từ card_rank.color — dựng thẻ màu khi chưa có ảnh. */
  color?: string | null
  customerCode?: string | null
  /** Ảnh thẻ admin upload (card_rank.image_file) — ưu tiên hiển thị trước art hardcode. */
  imageFile?: { path?: string | null; file_name?: string | null } | null
  backImageFile?: { path?: string | null } | null
  achievedAt?: string | null
  expiresAt?: string | null
}) {
  const [open, setOpen] = useState(false)
  const [zoom, setZoom] = useState(100)
  const card = useRef<HTMLDivElement>(null)
  const pose = useRef(initialPose)
  const frame = useRef<number | null>(null)
  const drag = useRef<{ id: number; x: number; y: number } | null>(null)
  useEffect(() => () => {
    if (frame.current !== null) cancelAnimationFrame(frame.current)
  }, [])

  const rotateTo = (x: number, y: number, animate = false) => {
    pose.current = { x, y, animate }
    if (frame.current !== null) return
    frame.current = requestAnimationFrame(() => {
      frame.current = null
      if (card.current) {
        const { x, y, animate } = pose.current
        card.current.toggleAttribute('data-flipping', animate)
        card.current.style.transform = `perspective(1100px) rotateX(${x}deg) rotateY(${y}deg)`
      }
    })
  }

  const uploadedSrc = fileSrc(imageFile)
  const uploadedBackSrc = fileSrc(backImageFile)
  // Khung vô hình cố định tỉ lệ thẻ: mã thẻ/ngày luôn đặt đúng vị trí, dù admin thay bằng ảnh khác
  const art = getRankCardArt(rankName) ?? 'diamond'
  const hasImage = !!uploadedSrc || !!uploadedBackSrc
  if (!hasImage && !rankName) return null

  const reset = () => { rotateTo(0, 0); setZoom(100) }

  const frontSrc = uploadedSrc ?? uploadedBackSrc ?? undefined
  const backSrc = uploadedSrc ? uploadedBackSrc ?? undefined : undefined
  const uploadedFit = 'absolute inset-0 size-full object-contain'
  // Uploaded artwork can have its own layout. Only write over this rank's blank template.
  const layout = uploadedSrc ? RANK_CARD_FRONT_LAYOUT[art] : undefined
  const isTemplateFile = imageFile?.file_name === art + '-front-template.png'
  const code = customerCode?.trim()
  const dates = layout?.dateColumns.length ? [achievedAt, expiresAt].flatMap((value) => {
    const date = value ? dayjs(value) : null
    return date?.isValid() ? [date.format('MM'), date.format('YY')] : ['', '']
  }) : []
  const hasExpiry = !!(expiresAt && dayjs(expiresAt).isValid())
  const renderFront = (alt: string, preview = false) => !hasImage ? (
    <RankColorCard
      name={rankName}
      code={rankCode}
      color={color}
      customerCode={code}
      validityMode={hasExpiry ? 'ONE_YEAR' : 'PERMANENT'}
      achievedAt={achievedAt}
      expiresAt={expiresAt}
      validityText="Vô thời hạn"
      className="h-full"
    />
  ) : layout && frontSrc ? (
    <RankCardFrontArtwork
      key={frontSrc}
      src={frontSrc}
      alt={alt}
      art={art}
      code={code}
      imageBox={isTemplateFile ? undefined : rankCardImageBox(art)}
      className={'absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 aspect-[3281/1875] ' + (preview ? 'w-[112%]' : 'w-full')}
    >
      {dates.map((value, index) => value && (
        <span key={index} className="customer-rank-card-date" style={{ left: layout.dateColumns[index] + '%', width: '32cqw', textAlign: 'center', fontFamily: 'Arial, sans-serif', fontSize: '22.5cqw', scale: '0.1', color: '#111' }}>
          {value}
        </span>
      ))}
    </RankCardFrontArtwork>
  ) : (
    <img src={frontSrc} alt={alt} draggable={false} className={uploadedFit} />
  )

  return (
    <>
      <button
        type="button"
        aria-label={'Mở trình xem thẻ ' + rankName}
        onClick={() => {
          pose.current = initialPose
          setZoom(100)
          setOpen(true)
        }}
        className="group relative isolate block [container-type:inline-size] aspect-[5/3] w-full max-w-72 cursor-zoom-in overflow-hidden rounded-md border-0 bg-transparent p-0 focus-visible:outline-2 focus-visible:outline-offset-4"
      >
        {renderFront('Thẻ ' + rankName, true)}
        <span aria-hidden className="absolute bottom-2 right-2 grid size-7 place-items-center rounded-full bg-black/55 text-xs text-white group-hover:bg-black/75">
          <ExpandOutlined />
        </span>
      </button>
      <Modal
        aria-label={'Thẻ ' + rankName}
        open={open}
        onCancel={() => {
          drag.current = null
          if (frame.current !== null) {
            cancelAnimationFrame(frame.current)
            frame.current = null
          }
          setOpen(false)
        }}
        destroyOnHidden
        transitionName=""
        maskTransitionName=""
        footer={null}
        width="100%"
        className="top-0! m-0! h-full max-h-none! max-w-none! pb-0! [&_.ant-modal-close]:end-[max(1rem,env(safe-area-inset-right))]! [&_.ant-modal-close]:top-[max(1rem,env(safe-area-inset-top))]! [&_.ant-modal-close]:text-white! [&_.ant-modal-close]:hover:bg-white/15!"
        styles={{
          mask: { background: 'rgba(0, 0, 0, 0.75)' },
          wrapper: { overflow: 'hidden' },
          container: { height: '100%', maxHeight: 'none', background: 'transparent', borderRadius: 0, padding: 0, boxShadow: 'none' },
          body: { overflow: 'hidden' },
        }}
      >
        <div className="relative grid h-full overflow-hidden">
          <div
            role="group"
            aria-label="Xoay thẻ bằng cách kéo hoặc dùng phím mũi tên"
            tabIndex={0}
            className="relative grid h-full cursor-grab touch-none select-none place-items-center overflow-hidden active:cursor-grabbing"
            onPointerDown={(event) => {
              if (!event.isPrimary || event.button !== 0) return
              event.currentTarget.setPointerCapture(event.pointerId)
              drag.current = { id: event.pointerId, x: event.clientX, y: event.clientY }
              card.current?.removeAttribute('data-flipping')
            }}
            onPointerMove={(event) => {
              const start = drag.current
              if (start?.id !== event.pointerId) return
              const dx = event.clientX - start.x
              const dy = event.clientY - start.y
              drag.current = { id: start.id, x: event.clientX, y: event.clientY }
              rotateTo(pose.current.x - dy * 0.6, pose.current.y + dx * 0.6)
            }}
            onLostPointerCapture={() => { drag.current = null }}
            onKeyDown={(event) => {
              const offsets = { ArrowLeft: [0, -15], ArrowRight: [0, 15], ArrowUp: [15, 0], ArrowDown: [-15, 0] }
              const offset = offsets[event.key as keyof typeof offsets]
              if (!offset) return
              event.preventDefault()
              rotateTo(pose.current.x + offset[0], pose.current.y + offset[1])
            }}
          >
            <div ref={card}
              className="relative aspect-[5/3] will-change-transform [transform:perspective(1100px)_rotateX(0deg)_rotateY(0deg)] [transform-style:preserve-3d] motion-safe:data-flipping:transition-[transform] motion-safe:data-flipping:duration-150"
              style={{ width: `min(${77.7 * zoom / 100}vw, ${81.9 * zoom / 100}dvh, ${756 * zoom / 100}px)` }}
            >
              {(backSrc ? [false, true] : [false]).map((back) => {
                return (
                  <div key={String(back)}
                    className="absolute inset-0 overflow-hidden rounded-[clamp(5px,1vw,14px)] [container-type:inline-size] [backface-visibility:hidden]"
                    style={{ transform: back ? 'rotateY(180deg)' : undefined }}
                  >
                    {back ? (
                      <img draggable={false} src={backSrc} decoding="async" fetchPriority="low" alt="Mặt sau"
                        className={uploadedFit} />
                    ) : renderFront('Mặt trước')}
                  </div>
                )
              })}
            </div>
          </div>
          <div role="group" aria-label="Điều khiển thẻ"
            className="absolute bottom-[max(2rem,env(safe-area-inset-bottom))] left-1/2 flex w-max max-w-[calc(100vw-1.5rem)] -translate-x-1/2 items-center gap-1 rounded-[24px] border border-white/15 bg-[#19191d] p-[5px] text-white shadow-xl"
          >
            <Button type="text" title="Lật thẻ" aria-label="Lật thẻ" disabled={!backSrc}
              className="size-9! shrink-0 rounded-[18px]! text-white! hover:bg-white/10!"
              icon={<SwapOutlined />} onClick={() => rotateTo(0, (Math.round(pose.current.y / 180) + 1) * 180, true)} />
            <span aria-hidden className="mx-0.5 h-4 border-l border-white/15" />
            <Button type="text" title="Thu nhỏ" aria-label="Thu nhỏ" disabled={zoom <= 60}
              className="size-9! shrink-0 rounded-[18px]! text-white! hover:bg-white/10! disabled:opacity-35" icon={<MinusOutlined />}
              onClick={() => setZoom((value) => Math.max(60, value - 5))} />
            <output aria-label="Độ phóng to" className="w-10 text-center text-xs tabular-nums">{zoom}%</output>
            <Button type="text" title="Phóng to" aria-label="Phóng to" disabled={zoom >= 160}
              className="size-9! shrink-0 rounded-[18px]! text-white! hover:bg-white/10! disabled:opacity-35" icon={<PlusOutlined />}
              onClick={() => setZoom((value) => Math.min(160, value + 5))} />
            <span aria-hidden className="mx-0.5 h-4 border-l border-white/15" />
            <Button type="text" title="Đặt lại góc nhìn" aria-label="Đặt lại góc nhìn"
              className="size-9! shrink-0 rounded-[18px]! text-white! hover:bg-white/10!" icon={<ReloadOutlined />} onClick={reset} />
          </div>
        </div>
      </Modal>
    </>
  )
}
