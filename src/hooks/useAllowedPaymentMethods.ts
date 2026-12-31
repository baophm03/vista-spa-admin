import { useMemo } from 'react'
import { useGetConfig } from '@/api/endpoints/config'
import { pickData } from '@/api/helpers'

export function useAllowedPaymentMethods(): string[] | null {
  const configQuery = useGetConfig(undefined, { query: { staleTime: 60_000 } })
  return useMemo(() => {
    const raw = pickData<{ settings?: Record<string, unknown> }>(configQuery.data)?.settings?.['payment.methods']
    return Array.isArray(raw) ? raw.map(String) : null
  }, [configQuery.data])
}

export function filterPaymentMethods<T extends { code: string; is_active?: boolean }>(
  items: T[],
  allowed: string[] | null,
): T[] {
  return items.filter((item) => item.is_active !== false && (!allowed || allowed.includes(item.code)))
}
