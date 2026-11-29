export const RANK_CARD_FRONT_LAYOUT = {
  diamond: { codeLeft: 13.1, dateColumns: [42.74, 47.2, 57.15, 61.55], previewCode: '666 888 111' },
  gold: { codeLeft: 17.48, dateColumns: [45.61, 50.09, 60.04, 64.51], previewCode: '999 888 444' },
  'ruby-vista': { codeLeft: 14.35, dateColumns: [], previewCode: '666 888 999' },
}

export type RankCardArt = keyof typeof RANK_CARD_FRONT_LAYOUT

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
