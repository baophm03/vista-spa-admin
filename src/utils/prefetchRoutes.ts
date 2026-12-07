import type { QueryClient } from '@tanstack/react-query'
import { getGetCardRanksAdminQueryOptions } from '@/api/endpoints/card-ranks'
import { prefetchGetUsersCustomersAdminQuery } from '@/api/endpoints/customers'
import { pickData } from '@/api/helpers'
import { fileSrc } from '@/hooks/useFileUrl'

const preloadedImages = new Set<string>()

function preloadImage(src?: string | null) {
  if (!src || preloadedImages.has(src)) return
  preloadedImages.add(src)
  const image = new Image()
  image.decoding = 'async'
  image.src = src
}

const BUNDLED_RANK_CARDS = ['gold', 'diamond', 'ruby-vista'].flatMap((art) => [art, art + '-back'].map((name) => `${import.meta.env.BASE_URL}rank-cards/${name}.png`))

type Prefetcher = (queryClient: QueryClient) => Promise<unknown>

/** Tải trước dữ liệu của trang khi người dùng rê chuột/chạm vào menu: có cache còn mới thì bỏ qua, chưa có thì tải sẵn. */
const prefetchers: Record<string, Prefetcher> = {
  '/points': async (queryClient) => {
    BUNDLED_RANK_CARDS.forEach(preloadImage)
    const ranks = await queryClient.fetchQuery({ ...getGetCardRanksAdminQueryOptions(), staleTime: 60_000 })
    const rows = pickData<Array<{ image_file?: { path?: string | null } | null; back_image_file?: { path?: string | null } | null }>>(ranks)
    if (Array.isArray(rows)) rows.forEach((row) => { preloadImage(fileSrc(row.image_file)); preloadImage(fileSrc(row.back_image_file)) })
    await prefetchGetUsersCustomersAdminQuery(queryClient, { page: 1, limit: 10 } as never)
  },
  '/customers': async (queryClient) => {
    BUNDLED_RANK_CARDS.forEach(preloadImage)
    await prefetchGetUsersCustomersAdminQuery(queryClient, { page: 1, limit: 10, include_staff: 'true' } as never)
  },
}

export function prefetchRoute(path: string, queryClient: QueryClient) {
  void prefetchers[path]?.(queryClient).catch(() => undefined)
}
