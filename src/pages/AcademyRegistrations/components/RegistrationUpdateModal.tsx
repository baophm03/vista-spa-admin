import dayjs from 'dayjs'
import { PrinterOutlined } from '@ant-design/icons'
import { Button, Descriptions, Form, Grid, Input, Modal, Select, Space, Tag, Typography } from 'antd'
import type { FormInstance } from 'antd'
import type { AcademyCourse } from '@/api/models/academyCourse'
import { NEXT_STATUS, PAYMENT_STATUS_META, STATUS_META, type RegistrationRow } from './constants'
import './registration-update-modal.css'

export default function RegistrationUpdateModal({ target, form, staffs, courses, formatMoney, viewOnly, onPrint, printLoading, saving, onClose, onSubmit }: {
  target: RegistrationRow | null
  form: FormInstance
  staffs: Array<{ id: string; zalo_name?: string }>
  courses: AcademyCourse[]
  formatMoney: (v?: number | null) => string
  viewOnly?: boolean
  onPrint?: () => void
  printLoading?: boolean
  saving?: boolean
  onClose: () => void
  onSubmit: () => void
}) {
  const isMobile = !Grid.useBreakpoint().md
  const courseById = (id: string) => courses.find((c) => c.id === id)?.name
  const canUpdateStatus = !viewOnly && (NEXT_STATUS[target?.status ?? 'PENDING'] ?? []).length > 0
  const fullRow = isMobile ? 1 : 2
  const discountAmount = Number(target?.voucher_discount_amount ?? 0)
  const paymentStatus = target?.payment_status ?? ''
  const pricingItems = target ? [
    { key: 'course', label: 'Khóa học', span: fullRow, children: target.course?.name ?? courseById(target.course_id) ?? '—' },
    { key: 'original', label: 'Học phí gốc', children: formatMoney(Number(target.tuition_before_discount ?? target.course?.tuition ?? 0)) },
    { key: 'discount', label: 'Giảm trực tiếp', children: target.discount_percent ? `${target.discount_percent}%` : '—' },
    { key: 'voucher', label: 'Voucher', children: target.course_voucher_title ?? '—' },
    { key: 'voucherDiscount', label: 'Giảm voucher', children: discountAmount > 0 ? formatMoney(discountAmount) : '—' },
    { key: 'final', label: 'Học phí', children: <Typography.Text strong>{formatMoney(Number(target.final_tuition ?? 0))}</Typography.Text> },
    { key: 'payment', label: 'Thanh toán', children: <Tag color={PAYMENT_STATUS_META[paymentStatus]?.color}>{PAYMENT_STATUS_META[paymentStatus]?.label ?? (paymentStatus || '—')}</Tag> },
    { key: 'paid', label: 'Đã thanh toán', children: formatMoney(Number(target.paid_amount ?? 0)) },
    { key: 'debt', label: 'Còn lại', children: formatMoney(Math.max(Number(target.final_tuition ?? 0) - Number(target.paid_amount ?? 0), 0)) },
  ] : []
  const progressItems = target ? [
    { key: 'staff', label: 'Người gọi', children: target.user?.zalo_name ?? '—' },
    { key: 'contacted', label: 'Liên hệ lúc', children: target.contacted_at ? dayjs(target.contacted_at).format('DD/MM HH:mm') : '—' },
    { key: 'note', label: 'Ghi chú', span: fullRow, children: target.note || '—' },
  ] : []
  return (
    <Modal
      title={target && canUpdateStatus ? 'Cập nhật tiến độ tư vấn' : 'Chi tiết đăng ký'}
      className="academy-registration-update-modal"
      width="min(900px, calc(100vw - 24px))"
      open={!!target}
      onCancel={onClose}
      confirmLoading={saving}
      {...(target && canUpdateStatus
        ? { onOk: onSubmit, okText: 'Lưu', cancelText: 'Hủy' }
        : {
          footer: (
            <>
              {onPrint && <Button icon={<PrinterOutlined />} loading={printLoading} onClick={onPrint}>In phiếu</Button>}
              <Button onClick={onClose}>Đóng</Button>
            </>
          ),
        })}
    >
      {target && (
        <>
          <div className="academy-registration-summary-head">
            <div style={{ minWidth: 0 }}>
              <Typography.Text strong style={{ fontSize: 15 }}>{target.full_name}</Typography.Text>
              <Typography.Text type="secondary" style={{ display: 'block', fontSize: 12 }}>{target.phone}</Typography.Text>
            </div>
            <Space size={6} wrap style={{ justifyContent: 'flex-end' }}>
              <Tag color={STATUS_META[target.status ?? '']?.color}>{STATUS_META[target.status ?? '']?.label ?? target.status}</Tag>
              {!!target.is_returning_student && <Tag color="purple" title="Đã từng đăng ký/khách của spa">Học viên cũ</Tag>}
            </Space>
          </div>
          <div className="academy-registration-section">Khóa học & học phí</div>
          <Descriptions
            className="academy-registration-summary-details"
            size="small"
            column={fullRow}
            bordered={!isMobile}
            items={pricingItems}
          />
          <div className="academy-registration-section">Tiến độ tư vấn</div>
          <Descriptions
            className="academy-registration-summary-details"
            size="small"
            column={fullRow}
            bordered={!isMobile}
            style={{ marginBottom: 4 }}
            items={progressItems}
          />
        </>
      )}
      {target && canUpdateStatus ? (
        <Form form={form} layout="vertical" labelCol={{ span: 24 }} wrapperCol={{ span: 24 }} className="academy-registration-update-form">
          <Form.Item name="status" label="Trạng thái mới" rules={[{ required: true, message: 'Chọn trạng thái' }]}>
            <Select
              className="w-full"
              options={(NEXT_STATUS[target?.status ?? 'PENDING'] ?? []).map((s) => ({ value: s, label: STATUS_META[s]?.label ?? s }))}
              placeholder="Chọn trạng thái"
            />
          </Form.Item>
          <Form.Item name="assigned_to" label="Nhân viên phụ trách">
            <Select className="w-full" allowClear placeholder="Chọn nhân viên" options={staffs.map((s) => ({ value: s.id, label: s.zalo_name || s.id.slice(0, 8) }))} />
          </Form.Item>
          <Form.Item name="note" label="Ghi chú kết quả">
            <Input.TextArea className="w-full" rows={isMobile ? 2 : 3} placeholder="Nhập ghi chú cuộc trao đổi" />
          </Form.Item>
        </Form>
      ) : null}
    </Modal>
  )
}
