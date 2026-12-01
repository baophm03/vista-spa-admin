import { message } from 'antd'
import { useAbility } from '@casl/react'
import { useGetBranches } from '@/api/endpoints/branches'
import { useGetConfig } from '@/api/endpoints/config'
import { printHtml, pickData } from '@/api/helpers'
import { useBrandRuntime } from '@/themeRuntime'
import { objectKeySrc } from '@/hooks/useFileUrl'
import { buildRegistrationInvoiceHtml } from '@/utils/invoicePrint'
import type { RegistrationRow } from './constants'

/** In phiếu học phí đăng ký khóa học — dùng chung cho menu thao tác và màn thanh toán */
export function useRegistrationPrint(enabled: boolean) {
  // Module hóa đơn tắt (config module.invoice) — ẩn nút In phiếu thay vì cho bấm lỗi
  const configQuery = useGetConfig(undefined, { query: { staleTime: 5 * 60 * 1000 } })
  const invoiceEnabled = pickData<{ settings?: Record<string, unknown> }>(configQuery.data)?.settings?.['module.invoice'] === true
  const canPrint = useAbility().can('READ', 'INVOICE') && invoiceEnabled
  const invoiceBranches = useGetBranches({ query: { enabled: canPrint && enabled } })
  const brand = useBrandRuntime()

  const print = async (registration: RegistrationRow) => {
    const response = invoiceBranches.data ?? (await invoiceBranches.refetch()).data
    if (!response) {
      message.error('Không tải được danh sách cơ sở để in phiếu')
      return
    }
    printHtml(buildRegistrationInvoiceHtml({
      registration,
      branches: response.responseData ?? [],
      brandName: brand.name,
      logoUrl: objectKeySrc(brand.logoUrl),
    }))
  }

  return { canPrint, loading: invoiceBranches.isLoading, print }
}
