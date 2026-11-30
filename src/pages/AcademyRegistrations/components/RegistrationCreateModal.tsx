import { Button, Form, Input, Modal, Select } from 'antd'
import { PlusOutlined } from '@ant-design/icons'
import type { FormInstance } from 'antd'
import type { AcademyCourse } from '@/api/models/academyCourse'
import type { Customer } from '@/api/models/customer'
import './registration-create-modal.css'

/** Tạo đăng ký: chỉ chọn khách hàng + khóa học + ghi chú. Voucher/giảm trực tiếp áp ở bước Thanh toán. */
export default function RegistrationCreateModal({ open, form, courses, customerOptions, customersLoading, onCustomerSearch, onSelectCustomer, onQuickCustomer, creating, onCancel, onSubmit }: {
  open: boolean
  form: FormInstance
  courses: AcademyCourse[]
  customerOptions: Customer[]
  customersLoading?: boolean
  onCustomerSearch: (value: string) => void
  onSelectCustomer: (customer: Customer | null) => void
  onQuickCustomer: () => void
  creating?: boolean
  onCancel: () => void
  onSubmit: () => void
}) {
  return (
    <Modal
      title="Thêm đăng ký học viên"
      className="academy-registration-create-modal"
      open={open}
      onOk={onSubmit}
      onCancel={onCancel}
      confirmLoading={creating}
      okText="Lưu"
      cancelText="Hủy"
    >
      <Form form={form} layout="vertical" className="academy-registration-create-form">
        <Form.Item
          name="customer_id"
          label="Khách hàng (học viên)"
          rules={[{ required: true, message: 'Chọn khách hàng làm học viên' }]}
          extra={(
            <Button type="link" size="small" icon={<PlusOutlined />} style={{ paddingInline: 0 }} onClick={onQuickCustomer}>
              Khách chưa có hồ sơ? Tạo nhanh
            </Button>
          )}
        >
          <Select
            showSearch
            allowClear
            filterOption={false}
            onSearch={onCustomerSearch}
            loading={customersLoading}
            placeholder="Tìm theo tên hoặc số điện thoại"
            options={customerOptions.map((customer) => ({ value: customer.id, label: `${customer.full_name} — ${customer.phone}` }))}
            onChange={(id?: string) => onSelectCustomer(customerOptions.find((customer) => customer.id === id) ?? null)}
            notFoundContent={customersLoading ? 'Đang tìm khách hàng…' : 'Không tìm thấy khách hàng'}
          />
        </Form.Item>
        <Form.Item name="course_id" label="Khóa học" rules={[{ required: true, message: 'Chọn khóa học' }]}>
          <Select
            showSearch
            optionFilterProp="label"
            placeholder="Chọn khóa học"
            options={courses.filter((c) => c.is_active !== false).map((c) => ({ value: c.id, label: c.name }))}
          />
        </Form.Item>
        <Form.Item name="note" label="Ghi chú">
          <Input.TextArea rows={2} placeholder="Nguồn liên hệ, nhu cầu, thời gian thuận tiện gọi…" />
        </Form.Item>
      </Form>
    </Modal>
  )
}
