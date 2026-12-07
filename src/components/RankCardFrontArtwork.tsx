import { useState, type ReactNode } from 'react'
import { RANK_CARD_FRONT_LAYOUT, type RankCardArt } from '@/utils/rankCardArt'
import './rank-card-front-artwork.css'

export default function RankCardFrontArtwork({ src, alt, art, code, className, width, loading, imageBox, children }: {
  src: string
  alt: string
  art: RankCardArt
  code?: string
  className: string
  width?: string
  loading?: 'lazy'
  /** Ảnh không có lề trong suốt: đặt ảnh vào đúng vùng thẻ của khung mẫu (left/top/width/height dạng %). */
  imageBox?: { left: string; top: string; width: string; height: string }
  children?: ReactNode
}) {
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading')
  const { codeLeft } = RANK_CARD_FRONT_LAYOUT[art]

  return (
    <div className={'[container-type:inline-size] ' + className + (status === 'loading' ? ' invisible' : '')} style={{ width }}>
      <img
        src={src}
        alt={alt}
        loading={loading}
        draggable={false}
        className={imageBox ? 'absolute max-w-none' : 'block size-full'}
        style={imageBox}
        onLoad={async ({ currentTarget: image }) => {
          await image.decode().catch(() => undefined)
          if (image.isConnected) setStatus(image.naturalWidth ? 'ready' : 'error')
        }}
        onError={() => setStatus('error')}
      />
      {status !== 'error' && (
        <>
          {code && (
            <span
              className={'customer-rank-card-code ' + (art === 'gold' ? 'text-black' : 'text-white')}
              style={{ left: codeLeft + '%', fontSize: `min(5.15cqw, ${(78 / code.length).toFixed(2)}cqw)` }}
            >
              {code.split('').map((char, index) => (
                <span key={index} className="customer-rank-card-digit">{char}</span>
              ))}
            </span>
          )}
          {children}
        </>
      )}
    </div>
  )
}
