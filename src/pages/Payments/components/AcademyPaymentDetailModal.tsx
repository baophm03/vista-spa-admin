import { Button, Descriptions, Modal, Tag } from 'antd'
import { PrinterOutlined } from '@ant-design/icons'
import dayjs from 'dayjs'
import { PAY_METHOD, type LedgerRow } from './constants'

interface AcademyPaymentDetailModalProps {
  row: LedgerRow | null
  branchName: string
  onClose: () => void
  onPrint?: (row: LedgerRow) => void
  printing?: boolean
}

const money = (value: unknown) => `${(Number(value) || 0).toLocaleString('vi-VN')} ₫`
const time = (value?: string | Date | null) => (value ? dayjs(value).format('DD/MM/YYYY HH:mm') : '—')

/** Chi tiết một lần thu (snapshot) — dùng cho nguồn liệu trình KH, dịch vụ lẻ KH, khóa học và đơn hàng */
export default function AcademyPaymentDetailModal({ row, branchName, onClose, onPrint, printing }: AcademyPaymentDetailModalProps) {
  const voidedBy = row as (LedgerRow & { voided_at?: string | null; void_reason?: string | null }) | null
  const isOrder = row?.source === 'order'
  const isPackage = row?.source === 'treatment' || row?.source === 'single'
  const canPrint = !!row && !row.voided_at && !row.refunded_at

  return (
    <Modal
      title={isOrder ? 'Chi tiết thanh toán đơn hàng' : isPackage ? 'Chi tiết thanh toán gói' : 'Chi tiết thanh toán khóa học'}
      open={!!row}
      onCancel={onClose}
      destroyOnHidden
      width="min(640px, calc(100vw - 24px))"
      className="payment-detail-modal"
      footer={[
        onPrint && row && canPrint ? (
          <Button key="print" icon={<PrinterOutlined />} loading={printing} onClick={() => onPrint(row)}>
            In phiếu
          </Button>
        ) : null,
        <Button key="close" type="primary" onClick={onClose}>Đóng</Button>,
      ]}
    >
      {row && (
        <Descriptions column={1} size="small" bordered className="payment-detail-descriptions">
          <Descriptions.Item label="Thời gian thu">{time(row.paid_at)}</Descriptions.Item>
          <Descriptions.Item label="Cơ sở">{branchName}</Descriptions.Item>
          <Descriptions.Item label={isOrder || isPackage ? 'Khách hàng' : 'Học viên'}>{row.customer_full_name || '—'}</Descriptions.Item>
          <Descriptions.Item label="Số điện thoại">{row.customer_phone || '—'}</Descriptions.Item>
          <Descriptions.Item label="Hạng thành viên">{row.member_rank_name || '—'}</Descriptions.Item>
          {isOrder && <Descriptions.Item label="Đơn hàng">{row.order_code || '—'}</Descriptions.Item>}
          {isPackage && <Descriptions.Item label={row.source === 'single' ? 'Dịch vụ lẻ' : 'Liệu trình'}>{row.package_name || '—'}</Descriptions.Item>}
          {!isOrder && !isPackage && <Descriptions.Item label="Khóa học">{row.course_name || '—'}</Descriptions.Item>}
          <Descriptions.Item label="Tổng tiền thanh toán">{money(isOrder ? row.subtotal_amount : isPackage ? row.total_amount : row.tuition_before_discount)}</Descriptions.Item>
          <Descriptions.Item label="Chiết khấu">{money(row.discount_amount)}</Descriptions.Item>
          <Descriptions.Item label="Tổng thanh toán">{money(isOrder ? row.total_amount : isPackage ? row.final_amount : row.final_tuition)}</Descriptions.Item>
          <Descriptions.Item label="Thanh toán lần này"><b>{money(row.amount)}</b></Descriptions.Item>
          <Descriptions.Item label="Đã thanh toán (lũy kế)">{money(row.paid_total)}</Descriptions.Item>
          <Descriptions.Item label="Còn lại">{money(row.debt_amount)}</Descriptions.Item>
          <Descriptions.Item label="Phương thức">{PAY_METHOD[row.method] || row.method || '—'}</Descriptions.Item>
          <Descriptions.Item label="Thu ngân">{row.cashier_name || '—'}</Descriptions.Item>
          <Descriptions.Item label="Ghi chú">{row.note || '—'}</Descriptions.Item>
          {row.refunded_at && (
            <Descriptions.Item label="Trạng thái"><Tag color="orange">Đã hoàn tiền</Tag></Descriptions.Item>
          )}
          {voidedBy?.voided_at && (
            <>
              <Descriptions.Item label="Trạng thái"><Tag color="red">Đã hủy giao dịch</Tag></Descriptions.Item>
              <Descriptions.Item label="Thời gian hủy">{time(voidedBy.voided_at)}</Descriptions.Item>
              <Descriptions.Item label="Lý do hủy">{voidedBy.void_reason || '—'}</Descriptions.Item>
            </>
          )}
        </Descriptions>
      )}
    </Modal>
  )
}
