import { Button, Modal, Popconfirm, Table, Tag } from 'antd'
import type { TableColumnsType } from 'antd'
import { DollarOutlined, EnvironmentOutlined, PhoneOutlined, PrinterOutlined, ShoppingOutlined, UserOutlined } from '@ant-design/icons'
import DetailModal, { DetailCard, DetailChip, DetailEmpty, DetailField, DetailInfoRow, DetailNote, type ChipTone } from '@/components/base/DetailModal'
import type { ProductOrderItem } from '@/api/models/productOrderItem'
import { formatDateTime } from '@/themeRuntime'
import { useOrderPrint } from './useOrderPrint'
import {
  NEXT_ACTIONS,
  PAYMENT_STATUS_META,
  STATUS_META,
  orderDebt,
  type OrderPaymentStatus,
  type ProductOrderRow,
  type ProductOrderStatus,
} from './constants'

interface OrderDetailModalProps {
  detail: ProductOrderRow | null
  onClose: () => void
  isAdmin: boolean
  onChangeStatus: (row: ProductOrderRow, status: ProductOrderStatus, opts?: { refundConfirmed?: boolean; refundNote?: string }) => void
  onPay: (row: ProductOrderRow) => void
  formatMoney: (value?: number | string | null) => string
}

const STATUS_TONE: Record<ProductOrderStatus, ChipTone> = {
  PENDING: 'pending',
  CONFIRMED: 'primary',
  COMPLETED: 'success',
  CANCELLED: 'neutral',
}

const PAYMENT_TONE: Record<OrderPaymentStatus, ChipTone> = {
  UNPAID: 'pending',
  PARTIAL: 'primary',
  PAID: 'success',
}

export default function OrderDetailModal({
  detail,
  onClose,
  isAdmin,
  onChangeStatus,
  onPay,
  formatMoney,
}: OrderDetailModalProps) {
  const { canPrint, loading: printLoading, print } = useOrderPrint(!!detail)
  if (!detail) return null

  const status = (detail.status as ProductOrderStatus) ?? 'PENDING'
  const paymentStatus = (detail.payment_status as OrderPaymentStatus) ?? 'UNPAID'
  const items = detail.items ?? []
  const subtotal = detail.subtotal_amount ?? items.reduce((sum, item) => sum + Number(item.subtotal ?? 0), 0)
  const discount = Number(detail.discount_amount ?? 0)
  const paid = Number(detail.paid_amount ?? 0)
  const debt = orderDebt(detail)
  const payments = detail.payments ?? []
  const refundedPayments = payments.filter((payment) => payment.refunded_at)
  const wasRefunded = status === 'CANCELLED' && refundedPayments.length > 0
  const canPay = isAdmin && status !== 'PENDING' && status !== 'CANCELLED' && debt > 0
  // Luồng "thu xong mới in": chỉ cho in lại phiếu khi đơn đã có tiền ghi nhận
  const canReprint = canPrint && paid > 0
  const actions = isAdmin ? NEXT_ACTIONS[status] ?? [] : []

  const itemColumns: TableColumnsType<ProductOrderItem> = [
    { title: 'Sản phẩm', dataIndex: 'product_name', render: (v?: string | null) => v || 'Sản phẩm' },
    { title: 'Đơn giá', dataIndex: 'price', width: 120, align: 'right', render: (v?: number | null) => formatMoney(v) },
    { title: 'SL', dataIndex: 'qty', width: 56, align: 'center' },
    { title: 'Thành tiền', dataIndex: 'subtotal', width: 130, align: 'right', render: (v?: number | null) => <b>{formatMoney(v)}</b> },
  ]

  const confirmCancel = () => {
    if (paid > 0) {
      Modal.confirm({
        title: `Hủy đơn ${detail.code}?`,
        content: `Đơn đã thu ${formatMoney(paid)}. Hủy đơn sẽ đánh dấu các khoản thu là "Đã hoàn tiền" — hoàn tiền cho khách trước khi xác nhận.`,
        okText: 'Đã hoàn tiền — Hủy đơn',
        okButtonProps: { danger: true },
        cancelText: 'Đóng',
        onOk: () => onChangeStatus(detail, 'CANCELLED', { refundConfirmed: true }),
      })
      return
    }
    onChangeStatus(detail, 'CANCELLED')
  }

  return (
    <DetailModal
      open
      onClose={onClose}
      leading={<span className="dm-avatar-icon" aria-hidden><ShoppingOutlined /></span>}
      title={`Đơn hàng ${detail.code ?? ''}`.trim()}
      meta={(
        <>
          <span className="dm-code">{detail.created_at ? formatDateTime(detail.created_at) : '—'}</span>
          <DetailChip tone={STATUS_TONE[status] ?? 'neutral'}>{STATUS_META[status]?.label ?? detail.status}</DetailChip>
          {wasRefunded
            ? <DetailChip tone="neutral">Đã hoàn tiền</DetailChip>
            : <DetailChip tone={PAYMENT_TONE[paymentStatus] ?? 'neutral'}>{PAYMENT_STATUS_META[paymentStatus]?.label ?? detail.payment_status}</DetailChip>}
        </>
      )}
      footer={(canReprint || canPay || actions.length > 0) && (
        <>
          {canReprint && <Button className="dm-footer-start" icon={<PrinterOutlined />} loading={printLoading} onClick={() => void print({ ...detail, status })}>In phiếu</Button>}
          {canPay && <Button type="primary" ghost icon={<DollarOutlined />} onClick={() => onPay(detail)}>Thanh toán</Button>}
          {actions.map((action) => (
            action.status === 'CANCELLED' && paid > 0 ? (
              <Button key={action.status} danger onClick={confirmCancel}>{action.label}</Button>
            ) : (
              <Popconfirm
                key={action.status}
                title={`${action.label} đơn ${detail.code}?`}
                okText={action.label}
                cancelText="Đóng"
                okButtonProps={action.danger ? { danger: true } : undefined}
                onConfirm={() => void onChangeStatus(detail, action.status)}
              >
                <Button danger={action.danger} type={action.danger ? 'default' : 'primary'}>{action.label}</Button>
              </Popconfirm>
            )
          ))}
        </>
      )}
    >
      <div className="dm-split">
        {/* Trái: thông tin đơn + khách */}
        <div className="dm-stack">
          <DetailCard title="Khách hàng">
            <div className="dm-info-list">
              <DetailInfoRow icon={<UserOutlined />} label="Họ tên" value={detail.customer_name} />
              <DetailInfoRow icon={<PhoneOutlined />} label="Điện thoại" value={detail.phone && <a href={`tel:${detail.phone}`}>{detail.phone}</a>} />
              <DetailInfoRow icon={<EnvironmentOutlined />} label="Địa chỉ nhận hàng" value={detail.address} />
            </div>
          </DetailCard>
          <DetailCard title="Thông tin đơn">
            <div className="dm-grid">
              <DetailField label="Mã đơn" value={detail.code} emptyText="—" />
              <DetailField label="Ngày đặt" value={detail.created_at ? formatDateTime(detail.created_at) : undefined} emptyText="—" />
              {detail.voucher_title_snapshot && <DetailField wide label="Voucher" value={detail.voucher_title_snapshot} />}
            </div>
            {detail.note && <DetailNote title="Ghi chú của khách">{detail.note}</DetailNote>}
          </DetailCard>
        </div>

        {/* Phải: sản phẩm + tổng tiền */}
        <DetailCard title="Sản phẩm" extra={<span className="dm-extra">{items.length} sản phẩm</span>}>
          {items.length === 0 ? (
            <DetailEmpty icon={<ShoppingOutlined />} title="Đơn hàng chưa có sản phẩm" />
          ) : (
            <>
              <Table<ProductOrderItem>
                className="max-md:hidden!"
                rowKey="id"
                size="small"
                pagination={false}
                dataSource={items}
                columns={itemColumns}
              />
              <div className="dm-list md:hidden!">
                {items.map((item) => (
                  <div key={item.id} className="dm-list-item">
                    <div className="dm-list-main">
                      <div className="dm-value">{item.product_name || 'Sản phẩm'}</div>
                      <div className="dm-label">{item.qty} × {formatMoney(item.price)}</div>
                    </div>
                    <span className="dm-amount">{formatMoney(item.subtotal)}</span>
                  </div>
                ))}
              </div>
            </>
          )}
          <div className="dm-summary">
            <div><span>Tạm tính</span><span>{formatMoney(subtotal)}</span></div>
            {discount > 0 && (
              <div>
                <span>Giảm từ voucher{detail.voucher_title_snapshot ? ` · ${detail.voucher_title_snapshot}` : ''}</span>
                <span>−{formatMoney(discount)}</span>
              </div>
            )}
            <div className="dm-summary-total"><span>Khách cần trả</span><span>{formatMoney(detail.total_amount)}</span></div>
            <div><span>Đã thanh toán</span><span>{formatMoney(paid)}</span></div>
            <div><span>Còn lại</span><b>{status === 'CANCELLED' ? formatMoney(0) : formatMoney(debt)}</b></div>
          </div>
          {payments.length > 0 && (
            <div className="dm-list" style={{ marginTop: 12 }}>
              {payments.map((payment) => (
                <div key={payment.id} className="dm-list-item">
                  <div className="dm-list-main">
                    <div className="dm-value">
                      {payment.method}{payment.cashier_name ? ` · ${payment.cashier_name}` : ''}
                      {payment.refunded_at && (
                        <Tag color="default" style={{ marginLeft: 8 }}>Đã hoàn tiền</Tag>
                      )}
                    </div>
                    <div className="dm-label">
                      {formatDateTime(payment.paid_at)}
                      {payment.note ? ` · ${payment.note}` : ''}
                      {payment.refunded_at ? ` · Hoàn tiền ${formatDateTime(payment.refunded_at)}${payment.refund_note ? ` · ${payment.refund_note}` : ''}` : ''}
                    </div>
                  </div>
                  <span className="dm-amount" style={payment.refunded_at ? { textDecoration: 'line-through' } : undefined}>{formatMoney(payment.amount)}</span>
                </div>
              ))}
            </div>
          )}
        </DetailCard>
      </div>
    </DetailModal>
  )
}
