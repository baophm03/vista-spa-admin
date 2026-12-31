import { useState } from 'react'
import { Alert, Button, DatePicker, Form, Input, Select, Space, Table, Tabs, Tag, Typography, message } from 'antd'
import { PrinterOutlined, StopOutlined } from '@ant-design/icons'
import dayjs, { type Dayjs } from 'dayjs'
import PageTitle from '@/components/base/PageTitle'
import RowActionsMenu from '@/components/base/RowActionsMenu'
import ListPagination from '@/components/base/ListPagination'
import ListFilterPopover from '@/components/base/ListFilterPopover'
import MobileCards, { MobileCardRow } from '@/components/base/MobileCards'
import TableEmpty from '@/components/base/TableEmpty'
import { errorMessage, pickData, printHtml } from '@/api/helpers'
import { displayName } from '@/utils/displayName'
import type { Branch } from '@/api/models/branch'
import { getGetPaymentsAdminQueryKey, getTreatmentCustomersIdAdmin, useGetPaymentsAdmin, usePostPaymentsIdVoidAdmin } from '@/api/endpoints/treatment-customers'
import { getBranches, useGetBranchesAdmin } from '@/api/endpoints/branches'
import { useGetConfig } from '@/api/endpoints/config'
import { useGetUsersAdmin } from '@/api/endpoints/users'
import { objectKeySrc } from '@/hooks/useFileUrl'
import { useBrandRuntime } from '@/themeRuntime'
import { customInstance } from '@/api/mutator/custom-instance'
import { getProductOrdersIdAdmin } from '@/api/endpoints/product-orders'
import { buildAcademyPaymentInvoiceHtml, buildOrderInvoiceHtml, buildTreatmentInvoiceHtml } from '@/utils/invoicePrint'
import { useAbility } from '@casl/react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import PaymentVoidModal from './components/PaymentVoidModal'
import AcademyPaymentDetailModal from './components/AcademyPaymentDetailModal'
import {
  PAY_METHOD,
  type LedgerRow,
} from './components/constants'
import './payments.css'

const paidAtLabel = (value?: LedgerRow['paid_at']) => value ? dayjs(value).format('DD/MM/YYYY HH:mm') : '—'
const amountLabel = (value: number) => `${Number(value).toLocaleString('vi-VN')} ₫`
const methodLabel = (value: string) => PAY_METHOD[value] || value || '—'

interface PaymentFilters {
  branch?: string
  staff?: string
  dates?: [Dayjs | null, Dayjs | null] | null
}

type PaymentSource = 'treatment' | 'single' | 'order' | 'academy'

/** PM-03 — Lịch sử thanh toán toàn hệ thống + PM-04 hủy giao dịch (Admin). 4 nguồn: liệu trình KH, dịch vụ lẻ KH, đơn hàng, khóa học. */
export default function Payments() {
  const [tab, setTab] = useState<PaymentSource>('treatment')
  const [page, setPage] = useState(1)
  const [limit] = useState(10)
  const [branchFilter, setBranchFilter] = useState<string>()
  const [staffFilter, setStaffFilter] = useState<string>()
  const [customerSearch, setCustomerSearch] = useState<string>()
  const [searchInput, setSearchInput] = useState('')
  const [filtersOpen, setFiltersOpen] = useState(false)
  const [range, setRange] = useState<[Dayjs | null, Dayjs | null] | null>(null)
  const [filterForm] = Form.useForm<PaymentFilters>()
  const [voidRow, setVoidRow] = useState<LedgerRow | null>(null)
  const [voidForm] = Form.useForm()
  const [detailRow, setDetailRow] = useState<LedgerRow | null>(null)

  const applySearch = (value: string) => {
    setSearchInput(value)
    setCustomerSearch(value.trim() || undefined)
    setPage(1)
  }
  const queryClient = useQueryClient()
  const ability = useAbility()
  const canVoid = ability.can('DELETE', 'CUSTOMER')
  const brand = useBrandRuntime()
  const configQuery = useGetConfig(undefined, { query: { staleTime: 5 * 60 * 1000 } })
  const invoiceEnabled = pickData<{ settings?: Record<string, unknown> }>(configQuery.data)?.settings?.['module.invoice'] === true
  const canPrint = invoiceEnabled && ability.can('READ', 'PAYMENT') && ability.can('READ', 'TREATMENT')
  const canPrintRow = (row: LedgerRow) => canPrint && !!row.customer_treatment_id && !row.voided_at

  const params = {
    page,
    limit,
    source: tab,
    ...(branchFilter ? { branch_id: branchFilter } : {}),
    ...(staffFilter ? { entered_by: staffFilter } : {}),
    ...(customerSearch ? { q: customerSearch } : {}),
    ...(range?.[0] ? { from_date: range[0].format('YYYY-MM-DD') } : {}),
    ...(range?.[1] ? { to_date: range[1].format('YYYY-MM-DD') } : {}),
  }

  const paymentsQuery = useGetPaymentsAdmin(params as unknown as Parameters<typeof useGetPaymentsAdmin>[0])
  const branchesQuery = useGetBranchesAdmin({ status: 'all' })
  const staffQuery = useGetUsersAdmin({ currentPage: 1, pageSize: 100, has_role: true } as never)
  const voidMutation = usePostPaymentsIdVoidAdmin()
  const printMutation = useMutation({
    mutationFn: async (row: LedgerRow) => {
      const id = row.customer_treatment_id as string
      const [detail, invoiceBranches] = await Promise.all([getTreatmentCustomersIdAdmin(id), getBranches()])
      if (!detail.responseData) throw new Error('Không tìm thấy liệu trình để in phiếu')
      if (!invoiceBranches.responseData) throw new Error('Không tải được danh sách cơ sở để in phiếu')
      return buildTreatmentInvoiceHtml({
        treatment: detail.responseData,
        paidSessionNo: row.source === 'single' ? null : (row.session_no ?? null),
        branches: invoiceBranches.responseData,
        brandName: brand.name,
        logoUrl: objectKeySrc(brand.logoUrl),
      })
    },
    onSuccess: (html) => printHtml(html),
    onError: (err) => message.error(errorMessage(err, 'Không in được phiếu')),
  })
  const printInvoice = (row: LedgerRow) => {
    if (canPrintRow(row) && row.customer_treatment_id && !printMutation.isPending) {
      printMutation.mutate(row)
    }
  }
  const canPrintAcademy = invoiceEnabled && ability.can('READ', 'PAYMENT')
  const canPrintAcademyRow = (row: LedgerRow) => tab === 'academy' && canPrintAcademy && !row.voided_at
  const printAcademyMutation = useMutation({
    mutationFn: async (row: LedgerRow) => {
      const invoiceBranches = await getBranches()
      if (!invoiceBranches.responseData) throw new Error('Không tải được danh sách cơ sở để in phiếu')
      return buildAcademyPaymentInvoiceHtml({
        payment: row,
        branches: invoiceBranches.responseData,
        brandName: brand.name,
        logoUrl: objectKeySrc(brand.logoUrl),
      })
    },
    onSuccess: (html) => printHtml(html),
    onError: (err) => message.error(errorMessage(err, 'Không in được phiếu')),
  })
  const printAcademyInvoice = (row: LedgerRow) => {
    if (canPrintAcademyRow(row) && !printAcademyMutation.isPending) printAcademyMutation.mutate(row)
  }
  const canPrintOrderRow = (row: LedgerRow) => tab === 'order' && canPrintAcademy && !!row.order_id && !row.refunded_at
  const printOrderMutation = useMutation({
    mutationFn: async (row: LedgerRow) => {
      const [detail, invoiceBranches] = await Promise.all([getProductOrdersIdAdmin(row.order_id as string), getBranches()])
      if (!detail.responseData) throw new Error('Không tìm thấy đơn hàng để in phiếu')
      if (!invoiceBranches.responseData) throw new Error('Không tải được danh sách cơ sở để in phiếu')
      const order = detail.responseData as unknown as Record<string, unknown>
      return buildOrderInvoiceHtml({
        order: {
          ...order,
          status: 'COMPLETED',
          paid_amount: Number(row.paid_total) || 0,
          user: { membership: { card_rank: { name: row.member_rank_name ?? null } } },
        } as never,
        branches: invoiceBranches.responseData,
        brandName: brand.name,
        logoUrl: objectKeySrc(brand.logoUrl),
      })
    },
    onSuccess: (html) => printHtml(html),
    onError: (err) => message.error(errorMessage(err, 'Không in được phiếu')),
  })
  const printOrderInvoice = (row: LedgerRow) => {
    if (canPrintOrderRow(row) && !printOrderMutation.isPending) printOrderMutation.mutate(row)
  }
  const academyVoidMutation = useMutation({
    mutationFn: ({ id, void_reason, source }: { id: string; void_reason: string; source: 'academy' | 'order' }) =>
      customInstance({ url: source === 'order' ? `/product-orders/payments/${id}/void/admin` : `/academy/payments/${id}/void/admin`, method: 'POST', data: { void_reason } }),
  })
  const canVoidRow = (row: LedgerRow) => canVoid && !row.voided_at && !row.refunded_at

  const raw = pickData<LedgerRow[] | { rows?: LedgerRow[] }>(paymentsQuery.data)
  const rows = (Array.isArray(raw) ? raw : raw?.rows ?? []) as LedgerRow[]
  const meta = (paymentsQuery.data as unknown as { meta?: { total?: number } })?.meta
  const total = meta?.total ?? rows.length

  const branches = (pickData<Branch[]>(branchesQuery.data) ?? []) as Branch[]
  const staffRows = (pickData<{ rows?: { id: string; zalo_name?: string; email?: string }[] }>(staffQuery.data) as
    | { rows?: { id: string; zalo_name?: string; email?: string }[] }
    | undefined)?.rows ?? []

  const staffById = new Map(staffRows.map((s) => [s.id, s.zalo_name || s.email]))
  const branchById = new Map(branches.map((b) => [b.id, b.name]))
  const branchLabel = (row: LedgerRow) => {
    const id = row.branch_id || row.customer_treatment?.branch_id || row.appointment?.branch_id
    return (id && branchById.get(id)) || '—'
  }
  const cashierLabel = (row: LedgerRow) =>
    row.cashier_name || (row.entered_by ? staffById.get(row.entered_by) || 'Không rõ thu ngân' : '—')

  const refresh = () => queryClient.invalidateQueries({ queryKey: getGetPaymentsAdminQueryKey() })

  const submitVoid = async () => {
    if (!voidRow) return
    const values = await voidForm.validateFields()
    try {
      if (tab === 'academy' || tab === 'order') await academyVoidMutation.mutateAsync({ id: voidRow.id, void_reason: values.void_reason, source: tab })
      else await voidMutation.mutateAsync({ id: voidRow.id, data: { void_reason: values.void_reason } })
      message.success('Đã hủy giao dịch thanh toán')
      setVoidRow(null)
      refresh()
    } catch (err) {
      message.error(errorMessage(err))
    }
  }

  const openVoidDialog = (row: LedgerRow) => {
    setVoidRow(row)
    voidForm.resetFields()
  }

  const renderVoidButton = (row: LedgerRow, compact = false) => row.voided_at ? null : (
    <Button type={compact ? 'text' : 'default'} danger icon={<StopOutlined />} className="payment-void-button" onClick={() => openVoidDialog(row)}>
      Hủy giao dịch
    </Button>
  )

  const filterCount = [branchFilter, staffFilter, range?.some(Boolean)].filter(Boolean).length
  const hasFilters = Boolean(filterCount || customerSearch)
  const branchOptions = branches.map((branch) => ({ value: branch.id, label: branch.name }))
  const staffOptions = staffRows.map((staff) => ({ value: staff.id, label: staff.zalo_name || staff.email }))

  const applyFilters = ({ branch, staff, dates }: PaymentFilters) => {
    setBranchFilter(branch)
    setStaffFilter(staff)
    setRange(dates ?? null)
    setPage(1)
    setFiltersOpen(false)
  }
  // Nguồn đơn hàng/khóa học trả trường phẳng thay vì quan hệ customer_treatment
  const rowCustomer = (row: LedgerRow) => {
    return row.customer_full_name ? { full_name: row.customer_full_name, phone: row.customer_phone ?? undefined } : null
  }
  const itemLabel = (row: LedgerRow) => {
    if (tab === 'order') return row.order_code ? `Đơn hàng ${row.order_code}` : '—'
    if (tab === 'academy') return row.course_name || '—'
    return row.package_name || '—'
  }
  const customerTitle = tab === 'academy' ? 'Học viên' : 'Khách hàng'
  const itemTitle = tab === 'order' ? 'Đơn hàng' : tab === 'academy' ? 'Khóa học' : 'Gói / dịch vụ'

  const columns = [
    {
      key: 'paid_at',
      title: 'Thời gian',
      dataIndex: 'paid_at',
      width: 140,
      render: paidAtLabel,
    },
    {
      key: 'customer',
      title: customerTitle,
      width: 160,
      render: (_: unknown, row: LedgerRow) => {
        const customer = rowCustomer(row)
        if (!customer) return '—'
        return (
          <Space direction="vertical" size={0}>
            <span style={{ fontWeight: 600 }}>{displayName(customer)}</span>
            <Typography.Text type="secondary" style={{ fontSize: 12 }}>
              {customer.phone}
            </Typography.Text>
          </Space>
        )
      },
    },
    {
      key: 'package',
      title: itemTitle,
      width: 240,
      render: (_: unknown, row: LedgerRow) => (
        <Space size={6}>
          {itemLabel(row)}
          {row.voided_at && <Tag color="red">Đã hủy giao dịch</Tag>}
          {row.refunded_at && <Tag color="orange">Đã hoàn tiền</Tag>}
        </Space>
      ),
    },
    {
      key: 'branch',
      title: 'Cơ sở',
      width: 150,
      render: (_: unknown, row: LedgerRow) => branchLabel(row),
    },
    {
      key: 'amount',
      title: 'Số tiền',
      dataIndex: 'amount',
      width: 150,
      render: (v: number, row: LedgerRow) => (
        <span style={{ fontWeight: 600, whiteSpace: 'nowrap', color: 'var(--brand-primary, #1890ff)', textDecoration: row.voided_at ? 'line-through' : undefined }}>
          {amountLabel(v)}
        </span>
      ),
    },
    {
      key: 'method',
      title: 'Phương thức',
      dataIndex: 'method',
      width: 140,
      render: methodLabel,
    },
    {
      key: 'entered_by',
      title: 'Thu ngân',
      dataIndex: 'entered_by',
      width: 150,
      render: (_: unknown, row: LedgerRow) => cashierLabel(row),
    },
    {
      key: 'actions',
      title: 'Thao tác',
      width: 90,
      align: 'center' as const,
      fixed: 'right' as const,
      render: (_: unknown, row: LedgerRow) => (
        <RowActionsMenu
          items={[
            ...(canPrintRow(row) ? [{ key: 'print', icon: <PrinterOutlined />, label: 'In phiếu', disabled: printMutation.isPending }] : []),
            ...(canPrintAcademyRow(row) ? [{ key: 'print', icon: <PrinterOutlined />, label: 'In phiếu', disabled: printAcademyMutation.isPending }] : []),
            ...(canPrintOrderRow(row) ? [{ key: 'print', icon: <PrinterOutlined />, label: 'In phiếu', disabled: printOrderMutation.isPending }] : []),
            ...(canVoidRow(row) ? [{ key: 'void', icon: <StopOutlined />, label: 'Hủy giao dịch', danger: true }] : []),
          ]}
          onSelect={(key) => {
            if (key === 'print') (tab === 'academy' ? printAcademyInvoice : tab === 'order' ? printOrderInvoice : printInvoice)(row)
            if (key === 'void') openVoidDialog(row)
          }}
        />
      ),
    },
  ]

  return (
    <div className="payments-page">
      <PageTitle className="mb-3!" subtitle="Lịch sử thu tiền thực tế trên toàn chuỗi">
        Lịch sử thanh toán
      </PageTitle>

      <Tabs
        activeKey={tab}
        onChange={(key) => { setTab(key as PaymentSource); setPage(1) }}
        items={[
          { key: 'treatment', label: 'Liệu trình KH' },
          { key: 'single', label: 'Dịch vụ lẻ KH' },
          { key: 'order', label: 'Đơn hàng' },
          { key: 'academy', label: 'Khóa học' },
        ]}
      />

      <div className="payment-filters">
        <Input.Search
          allowClear
          aria-label="Tìm khách theo tên hoặc số điện thoại"
          placeholder="Tìm khách theo tên / SĐT"
          className="payment-filter-search"
          value={searchInput}
          onChange={(event) => { setSearchInput(event.target.value); if (!event.target.value) applySearch('') }}
          onSearch={applySearch}
        />
        <div className="payment-filter-popup">
          <ListFilterPopover
            open={filtersOpen}
            onOpenChange={(open) => {
              if (open) filterForm.setFieldsValue({ branch: branchFilter, staff: staffFilter, dates: range })
              setFiltersOpen(open)
            }}
            activeFilterCount={filterCount}
            form={filterForm}
            onApply={applyFilters}
            onClear={() => applyFilters({})}
            filterItems={(
              <>
                <Form.Item name="branch" label="Cơ sở" className="mb-3!">
                  <Select allowClear showSearch optionFilterProp="label" placeholder="Tất cả cơ sở" options={branchOptions} />
                </Form.Item>
                <Form.Item name="staff" label="Thu ngân" className="mb-3!">
                  <Select allowClear showSearch optionFilterProp="label" placeholder="Tất cả thu ngân" options={staffOptions} />
                </Form.Item>
                <Form.Item name="dates" label="Khoảng ngày" className="mb-0!">
                  <DatePicker.RangePicker className="w-full min-w-0" format="DD/MM/YYYY" placeholder={['Từ ngày', 'Đến ngày']} />
                </Form.Item>
              </>
            )}
          />
        </div>
      </div>

      {paymentsQuery.isError ? (
        <Alert
          className="payment-list-error"
          type="error"
          showIcon
          title="Không tải được lịch sử thanh toán"
          description={errorMessage(paymentsQuery.error)}
          action={<Button loading={paymentsQuery.isFetching} onClick={() => void paymentsQuery.refetch()}>Thử lại</Button>}
        />
      ) : (
        <>
          <Table<LedgerRow>
            className="desktop-only payment-history-table"
            rowKey="id"
            loading={paymentsQuery.isLoading}
            dataSource={rows}
            columns={columns}
            onRow={(row) => ({
              style: { cursor: 'pointer', opacity: row.voided_at ? 0.55 : undefined },
              onClick: () => setDetailRow(row),
            })}
            scroll={{ x: 1100 }}
            pagination={false}
            locale={{ emptyText: <TableEmpty description="Chưa có giao dịch thanh toán nào khớp điều kiện" /> }}
          />
          <MobileCards
            className="payment-history-cards"
            rows={rows}
            rowKey={(row) => row.id}
            onCardClick={setDetailRow}
            loading={paymentsQuery.isLoading}
            emptyText={hasFilters ? 'Không có kết quả' : 'Chưa có giao dịch thanh toán'}
            emptyDescription={hasFilters ? 'Thử đổi từ khóa hoặc bộ lọc' : undefined}
            renderCard={(row) => {
              const customer = rowCustomer(row)
              return (
                <div className={row.voided_at ? 'payment-card-voided' : undefined}>
                  <div className="mobile-card-head payment-card-head">
                    <div className="min-w-0">
                      <div className="mobile-card-title">{customer?.full_name || '—'}</div>
                      {customer?.phone && <div className="mobile-card-sub">{customer.phone}</div>}
                    </div>
                    <strong className="payment-card-amount">{amountLabel(row.amount)}</strong>
                  </div>
                  {(row.voided_at || row.refunded_at) && (
                    <div className="payment-card-status">
                      {row.voided_at && <Tag color="red">Đã hủy giao dịch</Tag>}
                      {row.refunded_at && <Tag color="orange">Đã hoàn tiền</Tag>}
                    </div>
                  )}
                  <div className="payment-card-service">
                    <span>{itemTitle}</span>
                    <strong>{itemLabel(row)}</strong>
                  </div>
                  <div className="mobile-card-rows payment-card-details">
                    <MobileCardRow label="Thời gian" value={paidAtLabel(row.paid_at)} />
                    <MobileCardRow label="Cơ sở" value={branchLabel(row)} />
                    <MobileCardRow label="Phương thức" value={methodLabel(row.method)} />
                    <MobileCardRow label="Thu ngân" value={cashierLabel(row)} />
                    {row.note && <MobileCardRow label="Ghi chú" value={row.note} />}
                  </div>
                  {(canPrintRow(row) || canPrintAcademyRow(row) || canPrintOrderRow(row) || canVoidRow(row)) && (
                  <div className="mobile-card-actions">
                      {canPrintRow(row) && (
                        <Button type="text" icon={<PrinterOutlined />} disabled={printMutation.isPending} onClick={() => printInvoice(row)}>
                          In phiếu
                        </Button>
                      )}
                      {canPrintAcademyRow(row) && (
                        <Button type="text" icon={<PrinterOutlined />} disabled={printAcademyMutation.isPending} onClick={() => printAcademyInvoice(row)}>
                          In phiếu
                        </Button>
                      )}
                      {canPrintOrderRow(row) && (
                        <Button type="text" icon={<PrinterOutlined />} disabled={printOrderMutation.isPending} onClick={() => printOrderInvoice(row)}>
                          In phiếu
                        </Button>
                      )}
                      {canVoidRow(row) && renderVoidButton(row, true)}
                  </div>
                  )}
                </div>
              )
            }}
          />
          <ListPagination page={page} limit={limit} total={total} onChange={setPage} noun="khoản thanh toán" />
        </>
      )}

      <AcademyPaymentDetailModal
        row={detailRow}
        branchName={detailRow ? branchLabel(detailRow) : '—'}
        onClose={() => setDetailRow(null)}
        onPrint={
          detailRow?.source === 'order'
            ? (canPrintAcademy ? printOrderInvoice : undefined)
            : detailRow?.source === 'academy'
              ? (canPrintAcademy ? printAcademyInvoice : undefined)
              : (detailRow && canPrintRow(detailRow) ? printInvoice : undefined)
        }
        printing={printMutation.isPending || printAcademyMutation.isPending || printOrderMutation.isPending}
      />
      <PaymentVoidModal
        open={!!voidRow}
        voidRow={voidRow}
        onCancel={() => setVoidRow(null)}
        onSubmit={() => void submitVoid()}
        confirmLoading={voidMutation.isPending}
        form={voidForm}
      />
    </div>
  )
}
