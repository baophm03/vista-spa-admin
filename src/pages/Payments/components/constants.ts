import type { PaymentLog } from '@/api/models/paymentLog'

export const PAY_METHOD: Record<string, string> = {
  CASH: 'Tiền mặt',
  BANK: 'Chuyển khoản',
  POS: 'Quẹt thẻ',
  OTHER: 'Khác',
}

export type PaymentColumnKey = 'paid_at' | 'customer' | 'package' | 'branch' | 'amount' | 'method' | 'entered_by'

export const PAYMENT_COLUMN_OPTIONS: { label: string; value: PaymentColumnKey }[] = [
  { label: 'Thời gian', value: 'paid_at' },
  { label: 'Khách hàng', value: 'customer' },
  { label: 'Gói / dịch vụ', value: 'package' },
  { label: 'Cơ sở', value: 'branch' },
  { label: 'Số tiền', value: 'amount' },
  { label: 'Phương thức', value: 'method' },
  { label: 'Thu ngân', value: 'entered_by' },
]

export const DEFAULT_VISIBLE_COLUMNS = PAYMENT_COLUMN_OPTIONS.map((column) => column.value)

export interface LedgerRow extends PaymentLog {
  cashier_name?: string | null
  branch_id?: string
  customer_treatment?: {
    user?: { full_name?: string; phone?: string }
    package_snapshot?: { name?: string; package_type?: { code?: string } | null }
    branch_id?: string
  } | null
  appointment?: {
    branch_id?: string
    service?: { title?: string }
    user?: { full_name?: string; phone?: string }
  } | null
  /** Trường phẳng từ listPayments nguồn đơn hàng / khóa học */
  source?: string
  customer_full_name?: string | null
  customer_phone?: string | null
  order_code?: string | null
  order_id?: string | null
  package_name?: string | null
  final_amount?: number | string | null
  subtotal_amount?: number | string | null
  total_amount?: number | string | null
  course_name?: string | null
  refunded_at?: string | null
  /** Snapshot phiếu in của nguồn khóa học (academy_payment) */
  member_rank_name?: string | null
  tuition_before_discount?: number | string | null
  discount_amount?: number | string | null
  final_tuition?: number | string | null
  paid_total?: number | string | null
  debt_amount?: number | string | null
  session_id?: string | null
  session_no?: number | null
}

