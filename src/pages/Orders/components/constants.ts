import type { ProductOrder } from '@/api/models/productOrder'
import type { ProductOrderItem } from '@/api/models/productOrderItem'

export type ProductOrderStatus = 'PENDING' | 'CONFIRMED' | 'COMPLETED' | 'CANCELLED'

export type OrderPaymentStatus = 'UNPAID' | 'PARTIAL' | 'PAID'

export interface OrderPaymentRow {
  id: string
  amount: number | string
  method: string
  note?: string | null
  paid_at: string
  cashier_name?: string | null
  /** Đã hoàn tiền cho khách (khi hủy đơn đã thu) */
  refunded_at?: string | null
  refund_note?: string | null
}

/** BE include kèm `items` và `payments` khi list. */
export type ProductOrderRow = ProductOrder & { items?: ProductOrderItem[]; payments?: OrderPaymentRow[] }

export const PAYMENT_STATUS_META: Record<OrderPaymentStatus, { label: string; color: string }> = {
  UNPAID: { label: 'Chưa thanh toán', color: 'red' },
  PARTIAL: { label: 'Thanh toán một phần', color: 'gold' },
  PAID: { label: 'Đã thanh toán', color: 'green' },
}

export const orderDebt = (row: Pick<ProductOrder, 'total_amount' | 'paid_amount'>) =>
  Math.max(Number(row.total_amount ?? 0) - Number(row.paid_amount ?? 0), 0)

export const STATUS_META: Record<ProductOrderStatus, { label: string; color: string }> = {
  PENDING: { label: 'Chờ xử lý', color: 'orange' },
  CONFIRMED: { label: 'Đã xác nhận', color: 'blue' },
  COMPLETED: { label: 'Hoàn thành', color: 'green' },
  CANCELLED: { label: 'Đã hủy', color: 'default' },
}

export const NEXT_ACTIONS: Record<ProductOrderStatus, { status: ProductOrderStatus; label: string; danger?: boolean }[]> = {
  PENDING: [
    { status: 'CONFIRMED', label: 'Xác nhận' },
    { status: 'CANCELLED', label: 'Hủy đơn', danger: true },
  ],
  CONFIRMED: [
    { status: 'COMPLETED', label: 'Hoàn thành' },
    { status: 'CANCELLED', label: 'Hủy đơn', danger: true },
  ],
  COMPLETED: [],
  CANCELLED: [],
}
