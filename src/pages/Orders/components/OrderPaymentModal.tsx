import { useEffect, useState } from 'react'
import { Alert, Button, Form, Input, InputNumber, Modal, Select, Space, Typography, message } from 'antd'
import { useGetLookupListsAdmin } from '@/api/endpoints/lookup-lists'
import { filterPaymentMethods, useAllowedPaymentMethods } from '@/hooks/useAllowedPaymentMethods'
import { customInstance } from '@/api/mutator/custom-instance'
import { errorMessage, pickData } from '@/api/helpers'
import type { LookupListRow } from '@/pages/TreatmentCustomers/components/constants'
import { orderDebt, type ProductOrderRow } from './constants'
import { useOrderPrint } from './useOrderPrint'

interface OrderPaymentModalProps {
  order: ProductOrderRow | null
  currencySymbol: string
  formatMoney: (value?: number | string | null) => string
  onClose: () => void
  onPaid: (order: ProductOrderRow) => void
}

function BillRow({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12 }}>
      <Typography.Text strong={strong}>{label}</Typography.Text>
      <Typography.Text strong={strong} style={{ whiteSpace: 'nowrap' }}>{value}</Typography.Text>
    </div>
  )
}

export default function OrderPaymentModal({ order, currencySymbol, formatMoney, onClose, onPaid }: OrderPaymentModalProps) {
  const [form] = Form.useForm<{ amount: number; method: string; note?: string }>()
  const [submitting, setSubmitting] = useState(false)
  const lookupQuery = useGetLookupListsAdmin({ key: 'payment.methods', items_is_active: 'true' })
  const allowedPaymentMethods = useAllowedPaymentMethods()
  const methods = filterPaymentMethods(
    (pickData<LookupListRow[] | undefined>(lookupQuery.data) ?? [])[0]?.lookup_items ?? [],
    allowedPaymentMethods,
  )
  const { print } = useOrderPrint(!!order)
  const orderId = order?.id
  const debt = order ? orderDebt(order) : 0
  const amount = Number(Form.useWatch('amount', form) ?? 0)

  useEffect(() => {
    if (!orderId) return
    form.setFieldsValue({ amount: debt, method: methods.find((item) => item.code === 'CASH')?.code ?? methods[0]?.code, note: undefined })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orderId, methods.length])

  if (!order) return null

  const total = Number(order.total_amount ?? 0)
  const paid = Number(order.paid_amount ?? 0)
  const invalid = !(amount > 0) || amount > debt

  const submit = async () => {
    const values = await form.validateFields()
    setSubmitting(true)
    try {
      const response = await customInstance<{ responseData?: ProductOrderRow; data?: ProductOrderRow }>({
        url: `/product-orders/${order.id}/payments/admin`,
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        data: values,
      })
      const updated = (response.responseData ?? response.data) as ProductOrderRow
      message.success(updated.payment_status === 'PAID' ? `Đơn ${order.code} đã thanh toán đủ` : `Đã ghi nhận thanh toán đơn ${order.code}`)
      // Luồng KiotViet: thu xong mới in — phiếu in theo số tiền vừa ghi nhận
      Modal.confirm({
        title: `In phiếu cho đơn ${order.code}?`,
        content: 'Phiếu in theo số tiền vừa ghi nhận trong hệ thống.',
        okText: 'In phiếu',
        cancelText: 'Để sau',
        onOk: () => print(updated),
      })
      onPaid(updated)
    } catch (err) {
      message.error(errorMessage(err))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Modal
      open
      title={`Thanh toán đơn ${order.code}`}
      onCancel={onClose}
      onOk={() => void submit()}
      okText="Thanh toán"
      cancelText="Hủy"
      confirmLoading={submitting}
      okButtonProps={{ disabled: invalid || methods.length === 0 }}
      width="min(520px, calc(100vw - 24px))"
    >
      <Space direction="vertical" size={4} className="w-full!" style={{ marginBottom: 16 }}>
        <BillRow label="Tổng tiền đơn" value={formatMoney(total)} />
        <BillRow label="Đã thanh toán" value={formatMoney(paid)} />
        <BillRow label="Còn lại" value={formatMoney(debt)} strong />
      </Space>
      {methods.length === 0 && !lookupQuery.isLoading && (
        <Alert type="error" showIcon className="mb-3!" message="Chưa có phương thức thanh toán đang bật trong Danh mục chọn / Cài đặt hệ thống." />
      )}
      <Form form={form} layout="vertical">
        <Form.Item
          name="amount"
          label="Số tiền thanh toán"
          rules={[{ required: true, message: 'Nhập số tiền' }]}
          validateStatus={amount > debt ? 'error' : undefined}
          help={amount > debt ? 'Vượt quá số tiền còn lại' : undefined}
          extra={(
            <Space size={8} style={{ marginTop: 4 }}>
              <Button size="small" onClick={() => form.setFieldValue('amount', debt)}>Thanh toán toàn bộ</Button>
              <Button size="small" onClick={() => form.setFieldValue('amount', Math.floor(debt / 2))} disabled={debt < 2}>50%</Button>
            </Space>
          )}
        >
          <InputNumber min={1} max={debt} precision={0} step={50000} suffix={currencySymbol} className="w-full!" />
        </Form.Item>
        <Form.Item name="method" label="Phương thức" rules={[{ required: true, message: 'Chọn phương thức' }]}>
          <Select loading={lookupQuery.isLoading} options={methods.map((item) => ({ value: item.code, label: item.label }))} />
        </Form.Item>
        <Form.Item name="note" label="Ghi chú">
          <Input.TextArea rows={2} />
        </Form.Item>
      </Form>
      {!invalid && amount < debt && (
        <Typography.Text type="secondary">Sau lần thanh toán này còn lại {formatMoney(debt - amount)}.</Typography.Text>
      )}
    </Modal>
  )
}
