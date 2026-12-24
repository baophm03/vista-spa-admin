export const RANK_CARD_FRONT_LAYOUT = {
  diamond: { codeLeft: 13.1, dateColumns: [42.74, 47.2, 57.15, 61.55], previewCode: '666 888 111' },
  gold: { codeLeft: 17.48, dateColumns: [45.61, 50.09, 60.04, 64.51], previewCode: '999 888 444' },
  'ruby-vista': { codeLeft: 14.35, dateColumns: [], previewCode: '666 888 999' },
}

export type RankCardArt = keyof typeof RANK_CARD_FRONT_LAYOUT

const CANVAS = { width: 3281, height: 1875 }
const DIAMOND_CROP = { x: 307, y: 187, w: 2667, h: 1501 }
/** Vùng thẻ thật (bỏ lề trong suốt) trong khung mẫu 3281×1875 — ảnh thay thế không có lề sẽ đặt đúng vùng này để mã thẻ/ngày vẫn khớp. */
const RANK_CARD_CROP: Record<RankCardArt, typeof DIAMOND_CROP> = {
  diamond: DIAMOND_CROP,
  gold: { x: 396, y: 187, w: 2490, h: 1501 },
  'ruby-vista': DIAMOND_CROP,
}

export function rankCardImageBox(art: RankCardArt) {
  const crop = RANK_CARD_CROP[art]
  return {
    left: (crop.x / CANVAS.width) * 100 + '%',
    top: (crop.y / CANVAS.height) * 100 + '%',
    width: (crop.w / CANVAS.width) * 100 + '%',
    height: (crop.h / CANVAS.height) * 100 + '%',
  }
}

const RANK_CARD_ART: Record<string, RankCardArt> = {
  vip: 'gold',
  gold: 'gold',
  'kim cuong': 'diamond',
  diamond: 'diamond',
  'ruby vista': 'ruby-vista',
  'rubi vista': 'ruby-vista',
  rubivista: 'ruby-vista',
}

export function getRankCardArt(name?: string) {
  const key = name?.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim()
  return key && Object.prototype.hasOwnProperty.call(RANK_CARD_ART, key) ? RANK_CARD_ART[key] : undefined
}
