import dayjs from 'dayjs'
import { useEffect } from 'react'
import { Form, Grid, Input, InputNumber, Modal, Select, Tabs, Typography } from 'antd'
import type { FormInstance } from 'antd'
import { type RegistrationRow } from './constants'
import type { VoucherCategoryRow } from '@/pages/Vouchers/components/constants'

export type RegistrationPromoTab = 'manual' | 'discount'
export type RegistrationManualMode = 'percent' | 'amount'

/** Thanh toán từng phần + ưu đãi — tab Giảm trực tiếp (%/₫ + lý do) / Áp ưu đãi (voucher), số tiền thu, phương thức; hóa đơn tính live.
 *  Ưu đãi chỉ chỉnh được trước lần thu đầu tiên (giống liệu trình). */
export default function RegistrationPaymentModal({ target, form, vouchers, paymentMethods, methodsLoading, currencySymbol, formatMoney, promoTab, onPromoTabChange, manualMode, onManualModeChange, saving, onClose, onSubmit }: {
  target: RegistrationRow | null
  form: FormInstance
  vouchers: VoucherCategoryRow[]
  paymentMethods: Array<{ code: string; label: string }>
  methodsLoading?: boolean
  currencySymbol: string
  formatMoney: (v?: number | null) => string
  promoTab: RegistrationPromoTab
  onPromoTabChange: (tab: RegistrationPromoTab) => void
  manualMode: RegistrationManualMode
  onManualModeChange: (mode: RegistrationManualMode) => void
  saving?: boolean
  onClose: () => void
  onSubmit: () => void
}) {
  const isMobile = !Grid.useBreakpoint().md
  const discountValue = Number(Form.useWatch('discount_value', form) ?? 0)
  const selectedVoucherId = Form.useWatch('academy_course_voucher_id', form)
  const amountValue = Number(Form.useWatch('amount', form) ?? 0)
  const tuition = Number(target?.tuition_before_discount ?? 0)
  const paid = Number(target?.paid_amount ?? 0)
  const promoLocked = paid > 0
  const courseVouchers = vouchers.filter((voucher) => !voucher.academy_course_id || voucher.academy_course_id === target?.course_id)
  // Chỉ liệt kê voucher đủ điều kiện (đang bật, trong hạn, còn số lượng, đúng đối tượng/mức học phí) — chặn lỗi ngay từ dropdown
  const today = dayjs().format('YYYY-MM-DD')
  const eligibleVouchers = courseVouchers.filter((voucher) =>
    voucher.is_active &&
    (!voucher.start_date || voucher.start_date.slice(0, 10) <= today) &&
    (!voucher.end_date || voucher.end_date.slice(0, 10) >= today) &&
    (voucher.quantity_total == null || Number(voucher.quantity_given) < Number(voucher.quantity_total)) &&
    !(voucher.is_loyalty && target?.is_returning_student !== true) &&
    Number(voucher.minimum_tuition ?? 0) <= tuition
  )
  const selectedVoucher = courseVouchers.find((voucher) => voucher.id === selectedVoucherId)
  const voucherAmount = promoLocked
    ? Number(target?.voucher_discount_amount ?? 0)
    : selectedVoucher
      ? selectedVoucher.discount_type === 'PERCENT'
        ? Math.round((tuition * Number(selectedVoucher.discount_value ?? 0)) / 100)
        : Math.min(tuition, Number(selectedVoucher.discount_value ?? 0))
      : 0
  const directAmount = promoLocked
    ? Math.round((tuition * Number(target?.discount_percent ?? 0)) / 100)
    : discountValue > 0
      ? manualMode === 'percent'
        ? Math.round((tuition * discountValue) / 100)
        : Math.min(tuition, discountValue)
      : 0
  const finalTuition = promoLocked ? Number(target?.final_tuition ?? 0) : Math.max(0, tuition - directAmount - voucherAmount)
  const debt = Math.max(finalTuition - paid, 0)
  const afterThis = Math.max(debt - amountValue, 0)

  // Số tiền thanh toán tự điền theo số còn lại khi mở modal / đổi ưu đãi (mirror màn liệu trình)
  useEffect(() => {
    if (!target || promoLocked) return
    form.setFieldValue('amount', debt > 0 ? debt : undefined)
  }, [debt, promoLocked, target, form])

  // Voucher đã áp trước đó nhưng nay không đủ điều kiện → bỏ chọn thay vì để Lưu báo lỗi
  useEffect(() => {
    if (!target || promoLocked) return
    if (selectedVoucherId && !eligibleVouchers.some((voucher) => voucher.id === selectedVoucherId)) {
      form.setFieldValue('academy_course_voucher_id', undefined)
    }
  }, [target, promoLocked, selectedVoucherId, eligibleVouchers, form])
  const voucherSummary = (voucher: VoucherCategoryRow) => {
    if (voucher.discount_type === 'AMOUNT') return `Giảm ${Number(voucher.discount_value ?? 0).toLocaleString('vi-VN')} đ`
    if (voucher.discount_type === 'PERCENT') return `Giảm ${Number(voucher.discount_value ?? 0).toLocaleString('vi-VN')}%`
    return 'Ưu đãi cũ cần cập nhật'
  }

  const billRow = (label: string, value: string, strong = false) => (
    <div key={label} style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
      <Typography.Text type={strong ? undefined : 'secondary'} strong={strong}>{label}</Typography.Text>
      <Typography.Text strong={strong}>{value}</Typography.Text>
    </div>
  )
  const billPanel = (
    <div style={{
      width: isMobile ? '100%' : 250,
      flexShrink: 0,
      background: '#fbf8fc',
      border: '1px solid var(--brand-border-soft, #eee5f0)',
      borderRadius: 10,
      padding: 14,
    }}>
      <Typography.Text strong style={{ color: 'var(--brand-primary, #6e4696)', fontSize: 15 }}>Hóa đơn</Typography.Text>
      <div style={{ marginTop: 10, display: 'flex', flexDirection: 'column', gap: 6 }}>
        {billRow('Học phí gốc', formatMoney(tuition))}
        {billRow('Giảm trực tiếp', directAmount > 0 ? `− ${formatMoney(directAmount)}` : '—')}
        {billRow('Giảm voucher', voucherAmount > 0 ? `− ${formatMoney(voucherAmount)}` : '—')}
        <div style={{ borderTop: '1px dashed var(--brand-border-soft, #d9d9d9)', margin: '2px 0' }} />
        {billRow('Học phí', formatMoney(finalTuition), true)}
        {billRow('Đã thanh toán', paid > 0 ? formatMoney(paid) : '—')}
        <div style={{ borderTop: '1px dashed var(--brand-border-soft, #d9d9d9)', margin: '2px 0' }} />
        {billRow('Còn lại', formatMoney(debt), true)}
      </div>
    </div>
  )

  return (
    <Modal
      title="Thanh toán học phí"
      open={!!target}
      onCancel={onClose}
      onOk={onSubmit}
      confirmLoading={saving}
      okText="Thanh toán"
      cancelText="Hủy"
      okButtonProps={{ disabled: methodsLoading || paymentMethods.length === 0 || amountValue > debt }}
      width={isMobile ? 'calc(100vw - 24px)' : 'min(840px, calc(100vw - 24px))'}
      destroyOnHidden
    >
      {target && (
        <div style={{ display: 'flex', gap: isMobile ? 12 : 20, alignItems: 'flex-start', flexDirection: isMobile ? 'column' : 'row' }}>
          {isMobile && billPanel}
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ marginBottom: 8 }}>
              <Typography.Text strong>{target.full_name}</Typography.Text>
              <Typography.Text type="secondary" style={{ display: 'block' }}>
                {target.course?.name ?? '—'}
              </Typography.Text>
            </div>
            <Form form={form} layout="vertical">
              {!promoLocked && (
                <>
                  <Typography.Text strong style={{ display: 'block', marginBottom: 4 }}>Ưu đãi</Typography.Text>
                  <Tabs
                    activeKey={promoTab}
                    onChange={(key) => onPromoTabChange(key as RegistrationPromoTab)}
                    items={[
                      {
                        key: 'manual',
                        label: 'Giảm trực tiếp',
                        children: (
                          <>
                            <Form.Item name="discount_value" label={manualMode === 'percent' ? 'Mức giảm' : 'Số tiền giảm'}>
                              <InputNumber
                                min={0}
                                max={manualMode === 'percent' ? 100 : tuition || undefined}
                                precision={0}
                                step={manualMode === 'percent' ? 1 : 100000}
                                placeholder={manualMode === 'percent' ? 'Nhập %' : 'Nhập số tiền'}
                                className="w-full!"
                                addonAfter={
                                  <span
                                    role="button"
                                    tabIndex={0}
                                    onClick={(event) => {
                                      event.preventDefault()
                                      event.stopPropagation()
                                      onManualModeChange(manualMode === 'percent' ? 'amount' : 'percent')
                                    }}
                                    onKeyDown={(event) => {
                                      if (event.key === 'Enter' || event.key === ' ') {
                                        event.preventDefault()
                                        onManualModeChange(manualMode === 'percent' ? 'amount' : 'percent')
                                      }
                                    }}
                                    style={{ cursor: 'pointer', userSelect: 'none', fontWeight: 600, display: 'inline-block', minWidth: 16, textAlign: 'center' }}
                                  >
                                    {manualMode === 'percent' ? '%' : '₫'}
                                  </span>
                                }
                              />
                            </Form.Item>
                          </>
                        ),
                      },
                      {
                        key: 'discount',
                        label: 'Áp ưu đãi',
                        children: (
                          <Form.Item name="academy_course_voucher_id" label="Voucher khóa học">
                            <Select
                              allowClear
                              showSearch
                              optionFilterProp="label"
                              placeholder="Không dùng voucher"
                              notFoundContent="Không có voucher đủ điều kiện"
                              options={eligibleVouchers.map((voucher) => ({ value: voucher.id, label: `${voucher.title} — ${voucherSummary(voucher)}` }))}
                            />
                          </Form.Item>
                        ),
                      },
                    ]}
                  />
                </>
              )}
              {promoLocked && (
                <Typography.Text type="secondary" style={{ display: 'block', marginBottom: 12 }}>
                  Đã thu tiền nên ưu đãi được giữ nguyên; các lần thanh toán sau chỉ thu phần còn lại.
                </Typography.Text>
              )}
              <Form.Item
                name="amount"
                label="Số tiền thanh toán"
                validateStatus={amountValue > debt ? 'error' : undefined}
                help={amountValue > debt ? 'Vượt quá số tiền còn lại' : undefined}
                extra={amountValue > 0 && amountValue <= debt && afterThis > 0 ? `Thanh toán lần này ${formatMoney(amountValue)} — sau đó còn lại ${formatMoney(afterThis)}.` : undefined}
              >
                <InputNumber<number>
                  min={0}
                  max={debt}
                  step={100000}
                  suffix={currencySymbol}
                  className="w-full!"
                  disabled={debt <= 0}
                  formatter={(v) => `${v ?? 0}`.replace(/\B(?=(\d{3})+(?!\d))/g, '.')}
                  parser={(v) => Number((v ?? '').replace(/\./g, ''))}
                  placeholder="Để trống nếu chỉ lưu ưu đãi"
                />
              </Form.Item>
              <Form.Item name="method" label="Phương thức" rules={[{ required: amountValue > 0, message: 'Chọn phương thức' }]}>
                <Select
                  loading={methodsLoading}
                  disabled={paymentMethods.length === 0}
                  options={paymentMethods.map((item) => ({ value: item.code, label: item.label }))}
                />
              </Form.Item>
              <Form.Item name="payment_note" label="Ghi chú thanh toán">
                <Input.TextArea rows={2} />
              </Form.Item>
            </Form>
          </div>
          {!isMobile && billPanel}
        </div>
      )}
    </Modal>
  )
}
