import ResponsiveTable from '@/components/base/ResponsiveTable'
import { useEffect, useMemo, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Alert, Badge, Button, Form, Input, Modal, Popover, Select, Space, Tag, Typography, message } from 'antd'
import { CheckCircleOutlined, ClockCircleOutlined, EditOutlined, EyeOutlined, FilterOutlined, PlusOutlined, TeamOutlined, WalletOutlined } from '@ant-design/icons'
import PageTitle from '@/components/base/PageTitle'
import ListPagination from '@/components/base/ListPagination'
import RowActionsMenu from '@/components/base/RowActionsMenu'
import StatCards from '@/components/base/StatCards'
import { errorMessage, pickData, pickMeta } from '@/api/helpers'
import type { AcademyCourse } from '@/api/models/academyCourse'
import { useGetAcademyCourseVouchersAdmin } from '@/api/endpoints/academy-course-vouchers'
import { useGetLookupListsAdmin } from '@/api/endpoints/lookup-lists'
import { filterPaymentMethods, useAllowedPaymentMethods } from '@/hooks/useAllowedPaymentMethods'
import type { VoucherCategoryRow } from '@/pages/Vouchers/components/constants'
import { getAcademyRegistrationsIdAdmin, getGetAcademyRegistrationsAdminQueryKey, postAcademyRegistrationsAdmin, usePutAcademyRegistrationsIdStatusAdmin } from '@/api/endpoints/academy'
import { useDeepLinkParam } from '@/utils/notificationLink'
import { useGetAcademyCoursesAdmin } from '@/api/endpoints/academy'
import { useGetUsersAdmin } from '@/api/endpoints/users'
import { postUsersCustomersAdmin, useGetUsersCustomersAdmin } from '@/api/endpoints/customers'
import type { Customer } from '@/api/models/customer'
import QuickCustomerModal from '@/pages/Appointments/components/QuickCustomerModal'
import { apiClient } from '@/api/mutator/custom-instance'
import { useBrandCurrency } from '@/themeRuntime'
import { Can } from '@casl/react'
import RegistrationCreateModal from './components/RegistrationCreateModal'
import RegistrationUpdateModal from './components/RegistrationUpdateModal'
import RegistrationPaymentModal from './components/RegistrationPaymentModal'
import { useRegistrationPrint } from './components/useRegistrationPrint'
import { NEXT_STATUS, PAYMENT_STATUS_META, STATUS_META } from './components/constants'
import type { RegistrationRow } from './components/constants'
import './academy-registrations.css'

interface UpdateFormValues {
  status?: string
  assigned_to?: string | null
  note?: string
}

export default function AcademyRegistrations() {
  const queryClient = useQueryClient()
  const { format: formatMoney, symbol: currencySymbol } = useBrandCurrency()
  const [filter, setFilter] = useState<{ status?: string; course_id?: string; q?: string }>({})
  const [searchInput, setSearchInput] = useState('')
  const [page, setPage] = useState(1)
  const [limit] = useState(10)
  const [updateTarget, setUpdateTarget] = useState<RegistrationRow | null>(null)
  const [viewOnly, setViewOnly] = useState(false)
  const [saving, setSaving] = useState(false)
  const [form] = Form.useForm<UpdateFormValues>()
  const [paymentTarget, setPaymentTarget] = useState<RegistrationRow | null>(null)
  const [savingPayment, setSavingPayment] = useState(false)
  const [paymentForm] = Form.useForm()
  const [promoTab, setPromoTab] = useState<'manual' | 'discount'>('manual')
  const { canPrint, loading: printLoading, print } = useRegistrationPrint(!!updateTarget || !!paymentTarget)
  const [manualMode, setManualMode] = useState<'percent' | 'amount'>('percent')
  const [createOpen, setCreateOpen] = useState(false)
  const [creating, setCreating] = useState(false)
  const [createForm] = Form.useForm()
  const [customerSearchInput, setCustomerSearchInput] = useState('')
  const [customerSearch, setCustomerSearch] = useState('')
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null)
  const [quickCustomerOpen, setQuickCustomerOpen] = useState(false)
  const [quickCustomerForm] = Form.useForm()

  const applySearch = (value: string) => {
    setSearchInput(value)
    setFilter((f) => ({ ...f, q: value.trim() || undefined }))
    setPage(1)
  }

  const coursesQuery = useGetAcademyCoursesAdmin({ page: 1, limit: 200 } as never)
  const courseVouchersQuery = useGetAcademyCourseVouchersAdmin()
  const registrationsQuery = useGetRegistrationsSafe(filter, page, limit)
  const summaryQuery = useGetRegistrationsSafe({}, 1, 1)
  const pendingQuery = useGetRegistrationsSafe({ status: 'PENDING' }, 1, 1)
  const attendedQuery = useGetRegistrationsSafe({ status: 'ATTENDED' }, 1, 1)
  const usersQuery = useGetUsersAdmin({ currentPage: 1, pageSize: 200, has_role: true })
  const paymentMethodsQuery = useGetLookupListsAdmin({ key: 'payment.methods', items_is_active: 'true' })
  const allowedPaymentMethods = useAllowedPaymentMethods()
  const activePaymentMethods = filterPaymentMethods(
    (pickData<Array<{ lookup_items?: Array<{ code: string; label: string; is_active?: boolean }> }>>(paymentMethodsQuery.data) ?? [])[0]?.lookup_items ?? [],
    allowedPaymentMethods,
  )

  useEffect(() => {
    const timer = window.setTimeout(() => setCustomerSearch(customerSearchInput.trim()), 250)
    return () => window.clearTimeout(timer)
  }, [customerSearchInput])
  const customersQuery = useGetUsersCustomersAdmin({ page: 1, limit: 50, q: customerSearch || undefined })
  const customerOptions = useMemo(() => {
    const options = [...(pickData<Customer[]>(customersQuery.data) ?? [])]
    // Khách vừa tạo nhanh chưa nằm trong kết quả tìm kiếm → thêm vào đầu danh sách
    if (selectedCustomer && !options.some((customer) => customer.id === selectedCustomer.id)) options.unshift(selectedCustomer)
    return options
  }, [customersQuery.data, selectedCustomer])
  const courses = (pickData<AcademyCourse[]>(coursesQuery.data) ?? []) as AcademyCourse[]
  const courseVouchersPayload = pickData<any>(courseVouchersQuery.data)
  const courseVouchers = (Array.isArray(courseVouchersPayload) ? courseVouchersPayload : courseVouchersPayload?.rows ?? []) as VoucherCategoryRow[]
  const registrations = (pickData<RegistrationRow[]>(registrationsQuery.data) ?? []) as RegistrationRow[]
  const total = (registrationsQuery.data as unknown as { meta?: { total?: number } } | null)?.meta?.total ?? registrations.length
  const staffs = (pickData<{ rows?: Array<{ id: string; zalo_name?: string }> } | undefined>(usersQuery.data)?.rows ?? []) as Array<{ id: string; zalo_name?: string }>
  const courseById = useMemo(() => new Map(courses.map((c) => [c.id, c])), [courses])

  const statusMutation = usePutAcademyRegistrationsIdStatusAdmin()

  const reload = async () => {
    await queryClient.invalidateQueries({ queryKey: getGetAcademyRegistrationsAdminQueryKey() })
  }

  const openUpdate = (row: RegistrationRow) => {
    setUpdateTarget(row)
    setViewOnly(false)
    form.resetFields()
    form.setFieldsValue({ status: NEXT_STATUS[row.status ?? 'PENDING']?.[0], assigned_to: row.assigned_to ?? null, note: row.note ?? undefined })
  }

  // Xem chi tiết — chỉ đọc, không hiện form cập nhật
  const openView = (row: RegistrationRow) => {
    setUpdateTarget(row)
    setViewOnly(true)
  }

  // Deep-link từ thông báo: ?registration_id=<id> → mở chi tiết đăng ký
  useDeepLinkParam('registration_id', (id) => {
    void getAcademyRegistrationsIdAdmin(id)
      .then((res) => {
        const row = pickData<RegistrationRow | undefined>(res)
        if (row) openView(row)
        else message.warning('Không tìm thấy đăng ký')
      })
      .catch((error) => message.error(errorMessage(error, 'Không tìm thấy đăng ký')))
  })

  const submitUpdate = async () => {
    if (!updateTarget) return
    try {
      const values = await form.validateFields()
      setSaving(true)
      await statusMutation.mutateAsync({
        id: updateTarget.id,
        data: { status: values.status!, assigned_to: values.assigned_to ?? null, note: values.note ?? null } as never,
      })
      message.success('Đã cập nhật tiến độ tư vấn')
      setUpdateTarget(null)
      await reload()
    } catch (err) {
      if ((err as { errorFields?: unknown })?.errorFields) return
      message.error(errorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  // Thanh toán từng phần + ưu đãi (ưu đãi chỉ chỉnh được khi chưa thu đồng nào)
  const openPayment = (row: RegistrationRow) => {
    setPaymentTarget(row)
    const hasVoucher = !!row.academy_course_voucher_id
    setPromoTab(hasVoucher ? 'discount' : 'manual')
    setManualMode('percent')
    paymentForm.resetFields()
    const debt = Math.max(Number(row.final_tuition ?? 0) - Number(row.paid_amount ?? 0), 0)
    paymentForm.setFieldsValue({
      discount_value: hasVoucher ? undefined : (row.discount_percent ?? 0),
      academy_course_voucher_id: row.academy_course_voucher_id ?? null,
      amount: debt > 0 ? debt : undefined,
      method: activePaymentMethods.find((item) => item.code === 'CASH')?.code ?? activePaymentMethods[0]?.code,
    })
  }

  const submitPayment = async () => {
    if (!paymentTarget) return
    try {
      await paymentForm.validateFields()
      const values = paymentForm.getFieldsValue(true) as {
        discount_value?: number
        academy_course_voucher_id?: string | null
        amount?: number
        method?: string
        payment_note?: string
      }
      const promoLocked = Number(paymentTarget.paid_amount ?? 0) > 0
      const payAmount = Number(values.amount ?? 0)
      if (promoLocked && payAmount <= 0) {
        message.error('Nhập số tiền thanh toán')
        return
      }
      setSavingPayment(true)
      if (!promoLocked) {
        const manualValue = Number(values.discount_value ?? 0)
        await statusMutation.mutateAsync({
          id: paymentTarget.id,
          data: {
            status: paymentTarget.status ?? 'PENDING',
            // Giảm trực tiếp và voucher có thể áp cùng lúc — hóa đơn hiển thị riêng từng dòng
            ...(manualValue > 0
              ? manualMode === 'percent'
                ? { discount_percent: manualValue }
                : { discount_amount: manualValue }
              : { discount_percent: 0 }),
            academy_course_voucher_id: values.academy_course_voucher_id || null,
          } as never,
        })
      }
      if (payAmount > 0) {
        await apiClient.post(`/academy/registrations/${paymentTarget.id}/payments/admin`, {
          amount: payAmount,
          method: values.method,
          note: values.payment_note?.trim() || undefined,
        })
      }
      message.success(payAmount > 0 ? 'Đã ghi nhận thanh toán' : 'Đã lưu ưu đãi')
      // Thanh toán xong → hỏi in phiếu luôn (phiếu theo số liệu vừa ghi nhận)
      const paidRow: RegistrationRow = { ...paymentTarget }
      setPaymentTarget(null)
      await reload()
      if (payAmount > 0 && canPrint) {
        Modal.confirm({
          title: 'In phiếu thanh toán?',
          content: 'Phiếu in theo số tiền vừa ghi nhận.',
          okText: 'In phiếu',
          cancelText: 'Để sau',
          onOk: () => void print(paidRow),
        })
      }
    } catch (err) {
      if ((err as { errorFields?: unknown })?.errorFields) return
      message.error(errorMessage(err))
      await reload()
    } finally {
      setSavingPayment(false)
    }
  }

  // AC-08 — nhân viên ghi nhận thông tin đăng ký học hộ khách: chọn khách hàng làm học viên
  const openCreate = () => {
    createForm.resetFields()
    setSelectedCustomer(null)
    setCreateOpen(true)
  }

  const submitCreate = async () => {
    try {
      const values = await createForm.validateFields()
      if (!selectedCustomer?.phone) {
        message.error('Chọn khách hàng làm học viên')
        return
      }
      setCreating(true)
      await postAcademyRegistrationsAdmin({
        full_name: selectedCustomer.full_name,
        phone: selectedCustomer.phone,
        email: selectedCustomer.email || undefined,
        course_id: values.course_id,
        note: values.note || undefined,
      })
      message.success('Đã thêm đăng ký — hệ thống tự động đối soát học viên cũ')
      setCreateOpen(false)
      await reload()
    } catch (err) {
      if ((err as { errorFields?: unknown })?.errorFields) return
      message.error(errorMessage(err))
    } finally {
      setCreating(false)
    }
  }

  const submitQuickCustomer = async () => {
    try {
      const values = await quickCustomerForm.validateFields()
      const response = await postUsersCustomersAdmin(values as never)
      const created = pickData<Customer | undefined>(response)
      if (!created?.id) throw new Error('Không nhận được hồ sơ khách hàng vừa tạo')
      setSelectedCustomer(created)
      createForm.setFieldValue('customer_id', created.id)
      setCustomerSearchInput('')
      setCustomerSearch('')
      setQuickCustomerOpen(false)
      message.success('Đã tạo khách hàng')
    } catch (err) {
      if ((err as { errorFields?: unknown })?.errorFields) return
      message.error(errorMessage(err))
    }
  }

  const columns = [
    {
      title: 'Học viên', dataIndex: 'full_name', key: 'full_name', width: 220, render: (v: string, row: RegistrationRow) => (
        <div>
          <Space size={6} wrap>
            <Typography.Text strong>{v}</Typography.Text>
            {!!row.is_returning_student && <Tag color="purple" title="Đã từng đăng ký/khách của spa — xét ưu đãi riêng">Học viên cũ</Tag>}
          </Space>
          <Typography.Text type="secondary" style={{ display: 'block', fontSize: 12 }}>{row.phone}</Typography.Text>
        </div>
      )
    },
    { title: 'Khóa học', key: 'course', width: 180, render: (_: unknown, row: RegistrationRow) => row.course?.name ?? courseById.get(row.course_id)?.name ?? '—' },
    {
      title: 'Học phí', key: 'tuition', width: 170,
      render: (_: unknown, row: RegistrationRow) => {
        const total = Number(row.final_tuition ?? 0)
        const paid = Number(row.paid_amount ?? 0)
        return (
          <div>
            <Tag color={total - paid > 0 ? 'orange' : 'green'} style={{ marginInlineEnd: 0 }}>
              {formatMoney(paid)} / {formatMoney(total)}
            </Tag>
            <Typography.Text type="secondary" style={{ display: 'block', fontSize: 12, marginTop: 4 }}>
              {PAYMENT_STATUS_META[row.payment_status ?? '']?.label ?? row.payment_status ?? '—'}
            </Typography.Text>
          </div>
        )
      },
    },
    { title: 'Trạng thái', dataIndex: 'status', key: 'status', width: 120, render: (v: string) => <Tag color={STATUS_META[v]?.color}>{STATUS_META[v]?.label ?? v}</Tag> },
    { title: 'Ghi chú', dataIndex: 'note', key: 'note', width: 180, ellipsis: true },
    {
      title: 'Thao tác', key: 'actions', align: 'center' as const, width: 110, fixed: 'right' as const,
      render: (_: unknown, row: RegistrationRow) => (
        <RowActionsMenu
          compact
          items={[
            { key: 'view', icon: <EyeOutlined />, label: 'Xem' },
            { key: 'progress', icon: <EditOutlined />, label: 'Tiến độ' },
            { key: 'payment', icon: <WalletOutlined />, label: 'Thanh toán' },
          ]}
          onSelect={(key) => {
            if (key === 'view') openView(row)
            else if (key === 'progress') openUpdate(row)
            else if (key === 'payment') openPayment(row)
          }}
        />
      ),
    },
  ]

  return (
    <div>
      <PageTitle
        className="academy-registrations-page-title"
        summary={(
          <div className="academy-registration-stats">
            <StatCards items={[
              { key: 'total', label: 'Tổng đăng ký', value: registrationCount(summaryQuery.data), icon: <TeamOutlined /> },
              { key: 'pending', label: 'Mới đăng ký', value: registrationCount(pendingQuery.data), icon: <ClockCircleOutlined />, tone: 'tertiary' },
              { key: 'attended', label: 'Đã nhập học', value: registrationCount(attendedQuery.data), icon: <CheckCircleOutlined />, tone: 'secondary' },
            ]} />
          </div>
        )}
        left={
          <>
            <Input.Search
              allowClear
              placeholder="Tìm tên / SĐT / email"
              className="academy-registration-search"
              value={searchInput}
              onChange={(event) => { setSearchInput(event.target.value); if (!event.target.value) applySearch('') }}
              onSearch={applySearch}
            />
            <Popover
              trigger="click"
              placement="bottomRight"
              content={(
                <div className="academy-registration-filter-popover">
                  <Select
                    allowClear
                    placeholder="Khóa học"
                    className="mobile-filter-select"
                    options={courses.map((c) => ({ value: c.id, label: c.name }))}
                    value={filter.course_id}
                    onChange={(v) => { setFilter((f) => ({ ...f, course_id: v })); setPage(1) }}
                  />
                  <Select
                    allowClear
                    placeholder="Trạng thái"
                    className="mobile-filter-select"
                    options={Object.entries(STATUS_META).map(([value, m]) => ({ value, label: m.label }))}
                    value={filter.status}
                    onChange={(v) => { setFilter((f) => ({ ...f, status: v })); setPage(1) }}
                  />
                </div>
              )}
            >
              <Button
                className="academy-registration-mobile-filter-button keep-label"
                icon={<Badge dot={!!(filter.course_id || filter.status)}><FilterOutlined /></Badge>}
                aria-label="Lọc khóa học và trạng thái"
                title="Lọc khóa học và trạng thái"
              ><span className="academy-registration-filter-label">Bộ lọc</span></Button>
            </Popover>
            <div className="academy-registration-desktop-filters">
              <Select
                allowClear
                placeholder="Khóa học"
                className="w-[220px]"
                options={courses.map((c) => ({ value: c.id, label: c.name }))}
                value={filter.course_id}
                onChange={(v) => { setFilter((f) => ({ ...f, course_id: v })); setPage(1) }}
              />
              <Select
                allowClear
                placeholder="Trạng thái"
                className="w-[160px]"
                options={Object.entries(STATUS_META).map(([value, m]) => ({ value, label: m.label }))}
                value={filter.status}
                onChange={(v) => { setFilter((f) => ({ ...f, status: v })); setPage(1) }}
              />
            </div>
          </>
        }
        right={
          <Can I="CREATE" a="ACADEMY_REGISTRATION">
            <Button
              type="primary"
              icon={<PlusOutlined />}
              className="academy-registration-create-button"
              aria-label="Thêm đăng ký"
              title="Thêm đăng ký"
              onClick={openCreate}
            ><span className="academy-registration-create-label">Thêm đăng ký</span></Button>
          </Can>
        }
      >
        Sổ theo dõi học viên
      </PageTitle>
      {registrationsQuery.isError && <Alert type="error" showIcon message="Không tải được danh sách đăng ký" description={errorMessage(registrationsQuery.error)} style={{ marginBottom: 12 }} />}

      <div className="academy-registration-list">
        <ResponsiveTable
          rowKey="id"
          loading={registrationsQuery.isLoading}
          columns={columns}
          dataSource={registrations}
          scroll={{ x: 980 }}
          pagination={false}
          mobileTitleKey="full_name"
          onMobileCardClick={openView}
          onRow={(row) => ({
            onClick: () => openView(row),
            style: { cursor: 'pointer' },
          })}
        />
      </div>
      <ListPagination page={page} limit={limit} total={total} onChange={setPage} noun="đăng ký" />

      <RegistrationUpdateModal
        target={updateTarget}
        form={form}
        staffs={staffs}
        courses={courses}
        formatMoney={formatMoney}
        viewOnly={viewOnly}
        onPrint={canPrint && updateTarget ? () => void print(updateTarget) : undefined}
        printLoading={printLoading}
        saving={saving}
        onClose={() => setUpdateTarget(null)}
        onSubmit={submitUpdate}
      />
      <RegistrationPaymentModal
        target={paymentTarget}
        form={paymentForm}
        vouchers={courseVouchers}
        paymentMethods={activePaymentMethods}
        methodsLoading={paymentMethodsQuery.isLoading}
        currencySymbol={currencySymbol}
        formatMoney={formatMoney}
        promoTab={promoTab}
        onPromoTabChange={setPromoTab}
        manualMode={manualMode}
        onManualModeChange={setManualMode}
        saving={savingPayment}
        onClose={() => setPaymentTarget(null)}
        onSubmit={() => void submitPayment()}
      />

      <RegistrationCreateModal
        open={createOpen}
        form={createForm}
        courses={courses}
        customerOptions={customerOptions}
        customersLoading={customersQuery.isLoading}
        onCustomerSearch={setCustomerSearchInput}
        onSelectCustomer={setSelectedCustomer}
        onQuickCustomer={() => { quickCustomerForm.resetFields(); setQuickCustomerOpen(true) }}
        creating={creating}
        onCancel={() => setCreateOpen(false)}
        onSubmit={() => void submitCreate()}
      />
      <QuickCustomerModal
        open={quickCustomerOpen}
        form={quickCustomerForm}
        onCancel={() => setQuickCustomerOpen(false)}
        onOk={() => void submitQuickCustomer()}
      />
    </div>
  )
}

/** Wrapper: BE hỗ trợ q + page/limit nhưng spec chưa khai báo (client sinh ra chỉ có
 * branch_id/course_id/status/phone) — giữ raw call với URL /admin mới. */
function useGetRegistrationsSafe(filter: { status?: string; course_id?: string; q?: string }, page: number, limit: number) {
  const params = new URLSearchParams({ page: String(page), limit: String(limit) })
  if (filter.status) params.set('status', filter.status)
  if (filter.course_id) params.set('course_id', filter.course_id)
  if (filter.q) params.set('q', filter.q)
  return useQuery({
    queryKey: [...getGetAcademyRegistrationsAdminQueryKey(), params.toString()],
    queryFn: async ({ signal }) => (await apiClient.get(`/academy/registrations/admin?${params.toString()}`, { signal })).data,
  })
}

function registrationCount(data: unknown) {
  return pickMeta(data)?.total?.toLocaleString('vi-VN') ?? '—'
}
