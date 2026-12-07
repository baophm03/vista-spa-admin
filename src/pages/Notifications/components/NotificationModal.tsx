import { useState } from 'react'
import { Form, Input, Modal, Select } from 'antd'
import type { FormInstance } from 'antd'

interface Person { id?: string; name: string; phone?: string; email?: string }
interface Props {
  open: boolean
  form: FormInstance
  customers: Person[]
  customersLoading?: boolean
  staff: Person[]
  sending?: boolean
  onCustomerSearch: (keyword: string) => void
  onCancel: () => void
  onSubmit: () => void
}

// Bỏ dấu + chữ thường để tìm "nguyen" ra "Nguyễn"
const normalize = (text: string) =>
  text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase()

export default function NotificationModal({
  open, form, customers, customersLoading, staff, sending, onCustomerSearch, onCancel, onSubmit,
}: Props) {
  const audience: 'customer' | 'staff' = Form.useWatch('audience', form) ?? 'customer'
  const channel: 'app' | 'email' = Form.useWatch('channel', form) ?? 'app'
  const isStaff = audience === 'staff'
  const isEmail = channel === 'email'

  // Gửi email: hiện "Tên — email" (người chưa có email thì khóa); còn lại hiện "Tên — SĐT"
  const optionOf = (person: Person) => {
    const detail = isEmail ? person.email || 'chưa có email' : person.phone || ''

    return {
      value: person.id as string,
      label: detail ? `${person.name} — ${detail}` : person.name,
      disabled: isEmail && !person.email,
      searchText: [person.name, person.phone, person.email].filter(Boolean).join(' '),
    }
  }
  const [picked, setPicked] = useState<Person | null>(null)

  // Khách: tìm trên server (theo tên / SĐT / mã); luôn giữ khách đã chọn trong danh sách
  const customerOptions = picked?.id && !customers.some((person) => person.id === picked.id) ? [picked, ...customers] : customers
  const people = isStaff ? staff : customerOptions

  const resetRecipient = () => {
    setPicked(null)
    onCustomerSearch('')
    form.setFieldValue('user_id', 'ALL')
  }

  return (
    <Modal
      title="Gửi thông báo"
      open={open}
      onCancel={sending ? undefined : onCancel}
      onOk={sending ? undefined : onSubmit}
      okText={sending ? 'Đang gửi...' : 'Gửi'}
      okButtonProps={{ loading: sending }}
      cancelButtonProps={{ disabled: sending }}
      closable={!sending}
      maskClosable={!sending}
      cancelText="Hủy"
      destroyOnHidden
      afterClose={() => {
        setPicked(null)
        onCustomerSearch('')
      }}
    >
      <Form form={form} layout="vertical" style={{ marginTop: 12 }}>
        <Form.Item name="audience" label="Gửi đến" rules={[{ required: true }]}>
          <Select
            options={[
              { value: 'customer', label: 'Khách hàng (Zalo Mini App)' },
              { value: 'staff', label: 'Nhân viên (nội bộ)' },
            ]}
            onChange={resetRecipient}
          />
        </Form.Item>
        <Form.Item name="channel" label="Hình thức gửi" rules={[{ required: true }]}>
          <Select
            options={[
              { value: 'app', label: isStaff ? 'Trong ứng dụng' : 'Zalo Mini App' },
              { value: 'email', label: 'Email' },
            ]}
          />
        </Form.Item>
        <Form.Item name="user_id" label="Người nhận" rules={[{ required: true }]}>
          <Select
            showSearch
            loading={!isStaff && customersLoading}
            placeholder={`${isStaff ? 'Tìm nhân viên' : 'Tìm khách hàng'} theo tên, số điện thoại hoặc email`}
            filterOption={
              isStaff
                ? (input, option) => normalize(String((option as { searchText?: string })?.searchText ?? option?.label ?? '')).includes(normalize(input))
                : false
            }
            onSearch={isStaff ? undefined : onCustomerSearch}
            onSelect={(value: string) => {
              if (!isStaff) setPicked(value === 'ALL' ? null : customerOptions.find((person) => person.id === value) ?? null)
            }}
            notFoundContent={isStaff ? 'Không tìm thấy nhân viên' : 'Không tìm thấy khách hàng'}
            options={[
              { value: 'ALL', label: isStaff ? 'Tất cả nhân viên' : 'Tất cả khách hàng' },
              ...people.filter((person) => person.id).map(optionOf),
            ]}
          />
        </Form.Item>
        <Form.Item name="title" label="Tiêu đề" rules={[{ required: true, message: 'Nhập tiêu đề' }]}>
          <Input placeholder={isStaff ? 'VD: Họp giao ban sáng mai' : 'VD: Ưu đãi tháng 11'} />
        </Form.Item>
        <Form.Item name="body" label="Nội dung" rules={[{ required: true, message: 'Nhập nội dung' }]}>
          <Input.TextArea
            rows={3}
            placeholder={isStaff ? 'Nội dung thông báo gửi tới nhân viên...' : 'Nội dung thông báo gửi tới khách qua Zalo Mini App...'}
          />
        </Form.Item>
      </Form>
    </Modal>
  )
}
