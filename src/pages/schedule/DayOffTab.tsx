import { useMemo, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import dayjs, { type Dayjs } from 'dayjs'
import { Alert, Image, Badge, Button, Checkbox, DatePicker, Divider, Form, Grid, Modal, Popconfirm, Popover, Select, Space, Table, Tag, Typography, message } from 'antd'
import { CalendarOutlined, CheckOutlined, ClearOutlined, CloseOutlined, FilterOutlined, PlusOutlined, ReloadOutlined, UndoOutlined } from '@ant-design/icons'
import { errorMessage, pickData } from '@/api/helpers'
import { displayName } from '@/utils/displayName'
import { fileSrc, resolveFileSrc, useFileUrlMap } from '@/hooks/useFileUrl'
import ListPagination from '@/components/base/ListPagination'
import RowActionsMenu from '@/components/base/RowActionsMenu'
import ToolbarRow from '@/components/base/ToolbarRow'
import MobileCards, { MobileCardRow } from '@/components/base/MobileCards'
import TableEmpty from '@/components/base/TableEmpty'
import ResponsiveTable from '@/components/base/ResponsiveTable'
import { deleteStaffDaysOffIdAdmin, getGetStaffDaysOffAdminQueryKey, getStaffDaysOffConflictsAdmin, postStaffDaysOffAdmin, putStaffDaysOffIdApproveAdmin, putStaffDaysOffIdRejectAdmin, useGetShiftTemplatesAdmin, useGetStaffDaysOffAdmin, useGetStaffScheduleDatesAdmin } from '@/api/endpoints/staff'
import type { StaffDayOff, StaffScheduleDate, ShiftTemplate } from './types'
import type { SchedulePageData } from './types'
import { staffLabel } from './types'
import DayOffFormModal from './components/DayOffFormModal'
import DayOffRejectModal from './components/DayOffRejectModal'
import { MobileEmptyCard, MobileErrorCard, MobileLoadingCards } from './mobile/MobileStates'
import { notifyCompactSuccess } from './mobile/feedback'
import { useCompactLayout } from './useCompactLayout'

interface Props extends SchedulePageData { loadingShared: boolean }
interface ConflictAppointment { id: string; appt_date: string; start_time: string; status?: string; user?: { full_name?: string; zalo_name?: string }; service?: { title?: string } }

const conflictColumns = [
  { title: 'Giờ', dataIndex: 'start_time', render: (value: string) => value?.slice(0, 5) },
  { title: 'Khách', dataIndex: ['user', 'full_name'], render: (_: unknown, row: ConflictAppointment) => displayName(row.user) },
  { title: 'Dịch vụ', dataIndex: ['service', 'title'], render: (value: string) => value || '—' },
  { title: 'Trạng thái', dataIndex: 'status', render: (value: string) => value === 'approved' ? 'Đã duyệt' : 'Chờ duyệt' },
]

/** Modal yêu cầu admin xử lý (đổi KTV) các lịch hẹn đích danh trước khi duyệt đơn nghỉ. */
function showBlockedByAppointmentsModal(appointments: ConflictAppointment[], navigate: (path: string) => void) {
  Modal.info({
    title: `Còn ${appointments.length} lịch hẹn đích danh trùng ca nghỉ — phải xử lý hết trước khi duyệt`,
    width: 760,
    content: (
      <div>
        <p style={{ marginBottom: 8 }}>
          Tuyệt đối <b>không hủy lịch của khách</b>: gọi điện xin lỗi khách và xin phép đổi sang nhân viên khác,
          sau đó mở từng lịch hẹn bên dưới để đổi nhân viên. Xử lý xong hết thì quay lại bấm "Duyệt".
        </p>
        <ResponsiveTable<ConflictAppointment>
          rowKey="id" size="small" pagination={false} scroll={{ y: 260 }} dataSource={appointments}
          columns={[
            { title: 'Ngày', dataIndex: 'appt_date', render: (value: string) => dayjs(value).format('DD/MM/YYYY') },
            ...conflictColumns,
            {
              title: 'Thao tác', align: 'center' as const, width: 150,
              render: (_: unknown, row: ConflictAppointment) => (
                <Button size="small" type="primary" icon={<CalendarOutlined />} onClick={() => navigate(`/appointments?appointment_id=${row.id}`)}>
                  Xử lý lịch hẹn
                </Button>
              ),
            },
          ]}
        />
      </div>
    ),
    okText: 'Đã hiểu',
  })
}

/** Preview lịch hẹn đích danh trùng ngày/ca nghỉ (chưa gửi duyệt). */
async function showConflictsPreview(row: StaffDayOff) {
  try {
    const rows = (pickData<ConflictAppointment[] | undefined>(await getStaffDaysOffConflictsAdmin({
      staff_id: row.staff_id,
      off_date: String(row.off_date).slice(0, 10),
      ...(row.shift_template_id ? { shift_template_id: row.shift_template_id } : {}),
    } as never)) ?? [])
    Modal.info({
      title: rows.length
        ? `Có ${rows.length} lịch hẹn đã đặt trước trùng ca nghỉ này`
        : 'Không có lịch hẹn nào trùng ca nghỉ này',
      width: 700,
      content: rows.length ? (
        <ResponsiveTable<ConflictAppointment>
          rowKey="id" size="small" pagination={false} scroll={{ y: 240 }} dataSource={rows}
          columns={[
            { title: 'Ngày', dataIndex: 'appt_date', render: (value: string) => dayjs(value).format('DD/MM/YYYY') },
            ...conflictColumns,
          ]}
        />
      ) : undefined,
      okText: 'Đã hiểu',
    })
  } catch (err) {
    message.error(errorMessage(err))
  }
}
type DayOffColumnKey = 'staff' | 'date' | 'time' | 'reason' | 'status'
const DAY_OFF_COLUMN_OPTIONS: { label: string; value: DayOffColumnKey }[] = [
  { label: 'Nhân viên', value: 'staff' },
  { label: 'Ngày nghỉ', value: 'date' },
  { label: 'Thời gian nghỉ', value: 'time' },
  { label: 'Lý do', value: 'reason' },
  { label: 'Trạng thái', value: 'status' },
]
const DEFAULT_VISIBLE_COLUMNS = DAY_OFF_COLUMN_OPTIONS.map((column) => column.value)
const STATUS: Record<string, { label: string; color: string }> = {
  pending: { label: 'Chờ duyệt', color: 'orange' },
  approved: { label: 'Đã duyệt', color: 'green' },
  rejected: { label: 'Từ chối', color: 'red' },
}

export default function DayOffTab({ branches, staff, access, loadingShared }: Props) {
  const showColumns = Grid.useBreakpoint().md
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const compact = useCompactLayout()
  const [submitting, setSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [staffFilter, setStaffFilter] = useState<string>()
  const [statusFilter, setStatusFilter] = useState<string>()
  const [branchFilter, setBranchFilter] = useState<string>()
  const [range, setRange] = useState<[Dayjs | null, Dayjs | null] | null>(null)
  const [open, setOpen] = useState(false)
  const [filterOpen, setFilterOpen] = useState(false)
  const [visibleColumns, setVisibleColumns] = useState<DayOffColumnKey[]>(DEFAULT_VISIBLE_COLUMNS)
  const [draftVisibleColumns, setDraftVisibleColumns] = useState<DayOffColumnKey[]>(DEFAULT_VISIBLE_COLUMNS)
  const [rejecting, setRejecting] = useState<StaffDayOff | null>(null)
  const urlMap = useFileUrlMap()
  const [rejectReason, setRejectReason] = useState('')
  const [page, setPage] = useState(1)
  const [form] = Form.useForm()
  const [filterForm] = Form.useForm()
  const selectedStaff = Form.useWatch('staff_id', form)
  const selectedDate = Form.useWatch('off_date', form) as Dayjs | undefined
  const isTechnician = access.isTechnician && !access.isAdmin
  const activeFilterCount = [branchFilter, staffFilter, statusFilter, range?.[0] ?? range?.[1]].filter(Boolean).length
  const clearFilters = () => {
    filterForm.resetFields()
    setBranchFilter(undefined)
    setStaffFilter(undefined)
    setStatusFilter(undefined)
    setRange(null)
    setDraftVisibleColumns(DEFAULT_VISIBLE_COLUMNS)
    setVisibleColumns(DEFAULT_VISIBLE_COLUMNS)
    setPage(1)
  }

  const openFilters = (nextOpen: boolean) => {
    setFilterOpen(nextOpen)
    if (!nextOpen) return
    filterForm.setFieldsValue({ branch_id: branchFilter, staff_id: staffFilter, range, status: statusFilter })
    setDraftVisibleColumns(visibleColumns)
  }

  const applyFilters = (values: Record<string, unknown>) => {
    if (draftVisibleColumns.length === 0) {
      message.error('Hãy giữ lại ít nhất một cột hiển thị')
      return
    }
    setBranchFilter(typeof values.branch_id === 'string' ? values.branch_id : undefined)
    setStaffFilter(typeof values.staff_id === 'string' ? values.staff_id : undefined)
    setStatusFilter(typeof values.status === 'string' ? values.status : undefined)
    setRange((values.range as [Dayjs | null, Dayjs | null] | null | undefined) ?? null)
    setVisibleColumns(draftVisibleColumns)
    setPage(1)
    setFilterOpen(false)
  }

  const daysOffParams: Record<string, unknown> = { page, limit: 10 }
  if (access.isAdmin && branchFilter) daysOffParams.branch_id = branchFilter
  if (staffFilter) daysOffParams.staff_id = staffFilter
  if (statusFilter) daysOffParams.status = statusFilter
  if (range?.[0]) daysOffParams.from_date = range[0].format('YYYY-MM-DD')
  if (range?.[1]) daysOffParams.to_date = range[1].format('YYYY-MM-DD')
  const daysOffQuery = useGetStaffDaysOffAdmin(daysOffParams as never)
  const templatesQuery = useGetShiftTemplatesAdmin(branchFilter ? { branch_id: branchFilter } : {})

  const rows = (pickData<StaffDayOff[] | undefined>(daysOffQuery.data) ?? []) as StaffDayOff[]
  const templates = (pickData<ShiftTemplate[] | undefined>(templatesQuery.data) ?? []) as ShiftTemplate[]
  const error = [daysOffQuery.isError ? errorMessage(daysOffQuery.error) : '', templatesQuery.isError ? `Danh mục ca: ${errorMessage(templatesQuery.error)}` : '']
    .filter(Boolean)
    .join(' · ')

  // Gợi ý ca mà KTV được xếp trong ngày nghỉ đã chọn (lịch 100% theo ngày cụ thể)
  const schedulesQuery = useGetStaffScheduleDatesAdmin(
    selectedStaff && selectedDate
      ? { staff_id: selectedStaff, from_date: selectedDate.format('YYYY-MM-DD'), to_date: selectedDate.format('YYYY-MM-DD') }
      : undefined,
    { query: { enabled: !!selectedStaff && !!selectedDate } },
  )
  const staffSchedules = (pickData<StaffScheduleDate[] | undefined>(schedulesQuery.data) ?? []) as StaffScheduleDate[]

  const scheduledTemplates = useMemo(() => {
    if (!selectedStaff || !selectedDate) return []
    const iso = selectedDate.format('YYYY-MM-DD')
    const ids = new Set(staffSchedules.filter((schedule) => schedule.work_date?.slice(0, 10) === iso && schedule.is_active !== false).map((schedule) => schedule.shift_template_id))
    return templates.filter((template) => ids.has(template.id) && template.is_active !== false)
  }, [selectedStaff, selectedDate, staffSchedules, templates])

  const openCreate = () => {
    setSubmitError(null)
    form.resetFields()
    form.setFieldsValue({ staff_id: isTechnician ? access.currentUserId : staffFilter, off_date: dayjs() })
    setOpen(true)
  }

  const submit = async () => {
    const values = await form.validateFields()
    setSubmitting(true)
    setSubmitError(null)
    try {
      await postStaffDaysOffAdmin({
        staff_id: values.staff_id,
        off_date: values.off_date.format('YYYY-MM-DD'),
        shift_template_id: values.shift_template_id || null,
        reason: values.reason?.trim() || undefined,
      } as never)
      if (compact) notifyCompactSuccess('Đã gửi đăng ký nghỉ', 'Đăng ký đã được gửi.')
      else message.success('Đã gửi đăng ký ngày nghỉ')
      setOpen(false)
      void queryClient.invalidateQueries({ queryKey: getGetStaffDaysOffAdminQueryKey() })
    } catch (err) {
      if (compact) setSubmitError(errorMessage(err))
      else message.error(errorMessage(err))
    } finally {
      setSubmitting(false)
    }
  }

  const approve = async (row: StaffDayOff) => {
    try {
      await putStaffDaysOffIdApproveAdmin(row.id)
      message.success('Đã duyệt ngày nghỉ')
      void queryClient.invalidateQueries({ queryKey: getGetStaffDaysOffAdminQueryKey() })
    } catch (err: unknown) {
      // Nghiệp vụ mới: duyệt bị chặn khi còn lịch hẹn đích danh trùng ca nghỉ
      const response = (err as { response?: { data?: { code?: string; details?: { affected_appointments?: ConflictAppointment[] } } } })?.response?.data
      if (response?.code === 'DAY_OFF_BLOCKED_BY_APPOINTMENTS') {
        showBlockedByAppointmentsModal(response.details?.affected_appointments ?? [], (path) => navigate(path))
      } else message.error(errorMessage(err))
    }
  }

  const reject = async () => {
    if (!rejecting) return
    const reason = rejectReason.trim()
    if (!reason) { message.error('Nhập lý do từ chối'); return }
    try {
      await putStaffDaysOffIdRejectAdmin(rejecting.id, { reason })
      message.success('Đã từ chối đăng ký nghỉ')
      setRejecting(null)
      setRejectReason('')
      void queryClient.invalidateQueries({ queryKey: getGetStaffDaysOffAdminQueryKey() })
    } catch (err) { message.error(errorMessage(err)) }
  }

  const withdraw = async (row: StaffDayOff) => {
    try { await deleteStaffDaysOffIdAdmin(row.id); message.success('Đã rút đăng ký nghỉ'); void queryClient.invalidateQueries({ queryKey: getGetStaffDaysOffAdminQueryKey() }) }
    catch (err) { message.error(errorMessage(err)) }
  }

  const columns = [
    { title: 'Nhân viên', dataIndex: 'staff_id', key: 'staff', render: (id: string, row: StaffDayOff) => staffLabel((row as StaffDayOff & { staff?: { id: string; zalo_name?: string; email?: string; phone?: string } }).staff ?? staff.find((person) => person.id === id)) },
    { title: 'Ngày nghỉ', dataIndex: 'off_date', key: 'date', render: (value: string) => dayjs(value).format('DD/MM/YYYY') },
    { title: 'Thời gian nghỉ', key: 'time', render: (_: unknown, row: StaffDayOff) => (row as StaffDayOff & { shift_template?: { name?: string } }).shift_template?.name || templates.find((template) => template.id === row.shift_template_id)?.name || 'Cả ngày' },
    {
      title: 'Lý do', dataIndex: 'reason', key: 'reason', render: (value?: string, row?: StaffDayOff) => {
        const src = fileSrc((row as any)?.image_file) ?? resolveFileSrc(urlMap, (row as StaffDayOff & { image_file_id?: string })?.image_file_id)
        return (
          <Space size={8}>
            <span style={{ maxWidth: 220, display: 'inline-block' }}>{value || '—'}</span>
            {src && <Image src={src} width={40} height={40} style={{ objectFit: 'cover', borderRadius: 6 }} />}
          </Space>
        )
      },
    },
    { title: 'Trạng thái', dataIndex: 'status', key: 'status', render: (value: string, row: StaffDayOff) => <Space direction="vertical" size={0}><Tag color={STATUS[value]?.color}>{STATUS[value]?.label ?? value}</Tag>{row.reject_reason && <span style={{ color: '#cf1322', fontSize: 12 }}>Lý do: {row.reject_reason}</span>}</Space> },
    { title: 'Thao tác', align: 'center' as const, key: 'actions', width: 90, fixed: 'right' as const, render: (_: unknown, row: StaffDayOff) => {
      const items = [
        ...(access.isAdmin && row.status === 'pending' ? [
          { key: 'conflicts', icon: <CalendarOutlined />, label: 'Lịch trùng' },
          { key: 'approve', icon: <CheckOutlined />, label: 'Duyệt' },
          { key: 'reject', icon: <CloseOutlined />, label: 'Từ chối', danger: true },
        ] : []),
        ...(isTechnician && row.status === 'pending' && row.staff_id === access.currentUserId ? [
          { key: 'withdraw', icon: <UndoOutlined />, label: 'Rút đơn', danger: true },
        ] : []),
      ]
      return (
        <RowActionsMenu
          items={items}
          onSelect={(key) => {
            if (key === 'conflicts') void showConflictsPreview(row)
            else if (key === 'approve') void approve(row)
            else if (key === 'reject') { setRejecting(row); setRejectReason('') }
            else if (key === 'withdraw') {
              Modal.confirm({
                title: 'Rút đăng ký nghỉ này?',
                okText: 'Rút',
                okButtonProps: { danger: true },
                cancelText: 'Hủy',
                onOk: () => void withdraw(row),
              })
            }
          }}
        />
      )
    } },
  ]

  const loading = loadingShared || daysOffQuery.isLoading || templatesQuery.isLoading
  const retry = () => { void daysOffQuery.refetch(); void templatesQuery.refetch() }
  const showCompactState = compact && (!!error || loading || !rows.length)
  const canCreate = access.isAdmin || access.isReceptionist || access.isTechnician
  const toolbarItems = <>
      <Popover
        trigger="click" placement={compact ? 'bottom' : 'bottomLeft'} open={filterOpen} onOpenChange={openFilters}
        title="Bộ lọc"
        content={<div style={{ width: compact ? 'min(330px, calc(100vw - 60px))' : 300, maxHeight: 'min(70vh, 580px)', display: 'flex', flexDirection: 'column' }}>
          <div style={{ overflowY: 'auto', paddingRight: 4 }}>
            {showColumns && <>
            <Space style={{ width: '100%', justifyContent: 'space-between', marginBottom: 10 }}>
              <Typography.Text strong>{compact ? 'Thông tin hiển thị' : 'Cột hiển thị'}</Typography.Text>
              <Tag style={{ marginInlineEnd: 0 }}>{draftVisibleColumns.length}/{DAY_OFF_COLUMN_OPTIONS.length} cột</Tag>
            </Space>
            <Checkbox.Group
              value={draftVisibleColumns}
              onChange={(values) => setDraftVisibleColumns(values as DayOffColumnKey[])}
              style={{ display: 'grid', gap: 10 }}
              options={DAY_OFF_COLUMN_OPTIONS}
            />

            <Divider style={{ margin: '14px 0' }} />
            </>}
            <Typography.Text strong>Điều kiện lọc</Typography.Text>
            <Form form={filterForm} layout="vertical" onFinish={applyFilters} style={{ marginTop: 10 }}>
              {access.isAdmin && <Form.Item name="branch_id" label="Cơ sở" style={{ marginBottom: 10 }}>
                <Select allowClear placeholder="Tất cả cơ sở" options={branches.map((branch) => ({ value: branch.id, label: branch.name }))} />
              </Form.Item>}
              {!isTechnician && <Form.Item name="staff_id" label="Nhân viên" style={{ marginBottom: 10 }}>
                <Select allowClear showSearch optionFilterProp="label" placeholder="Tất cả nhân viên" options={staff.map((person) => ({ value: person.id, label: staffLabel(person) }))} />
              </Form.Item>}
              <Form.Item name="range" label="Khoảng ngày nghỉ" style={{ marginBottom: 10 }}>
                <DatePicker.RangePicker format="DD/MM/YYYY" style={{ width: '100%' }} />
              </Form.Item>
              <Form.Item name="status" label="Trạng thái" style={{ marginBottom: 0 }}>
                <Select allowClear placeholder="Tất cả trạng thái" options={Object.entries(STATUS).map(([value, item]) => ({ value, label: item.label }))} />
              </Form.Item>
            </Form>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, paddingTop: 12, marginTop: 12, borderTop: '1px solid var(--brand-border-soft)' }}>
            <Button icon={<ClearOutlined />} disabled={!activeFilterCount && visibleColumns.length === DEFAULT_VISIBLE_COLUMNS.length} onClick={clearFilters}>Xóa lọc</Button>
            <Button type="primary" onClick={() => filterForm.submit()}>Xác nhận</Button>
          </div>
        </div>}
      >
        {compact ? (
          <Button block className="keep-label" icon={<FilterOutlined />}>{activeFilterCount ? `Bộ lọc (${activeFilterCount})` : 'Bộ lọc'}</Button>
        ) : (
          <Badge count={activeFilterCount} size="small">
            <Button icon={<FilterOutlined />}>Bộ lọc</Button>
          </Badge>
        )}
      </Popover>
      {canCreate && <Button type="primary" block={compact} aria-label="Đăng ký nghỉ" icon={<PlusOutlined />} onClick={openCreate}>Đăng ký nghỉ</Button>}
  </>

  return <div>
    {compact
      ? <div className={`toolbar-row mb-3 grid gap-2 ${canCreate ? 'grid-cols-[minmax(0,1fr)_44px] md:grid-cols-2' : 'grid-cols-1'}`}>{toolbarItems}</div>
      : <ToolbarRow>{toolbarItems}</ToolbarRow>}
    {!!error && !compact && <Alert type="error" showIcon message="Không tải được danh sách ngày nghỉ" description={error} action={<Button size="small" icon={<ReloadOutlined />} onClick={() => void daysOffQuery.refetch()}>Thử lại</Button>} style={{ marginBottom: 16 }} />}
    <Table<StaffDayOff>
      className="desktop-only"
      rowKey="id" size="middle" pagination={false}
      loading={loading} dataSource={rows}
      columns={columns.filter((column) => column.key === 'actions' || visibleColumns.includes(column.key as DayOffColumnKey))}
      locale={{ emptyText: <TableEmpty description="Chưa có đăng ký nghỉ trong điều kiện đã chọn" /> }}
    />
    {/* Mobile/tablet: trạng thái tải / lỗi / trống / không có kết quả theo Figma */}
    {showCompactState ? (
      <div className="mb-3">
        {error ? <MobileErrorCard title="Không tải được ngày nghỉ" onRetry={retry} detail={error} />
          : loading ? <MobileLoadingCards />
            : activeFilterCount ? <MobileEmptyCard title="Không có kết quả" description="Thử đổi từ khóa hoặc bộ lọc" />
              : <MobileEmptyCard title="Chưa có đăng ký nghỉ" />}
      </div>
    ) : <MobileCards
      rows={rows}
      rowKey={(row) => row.id}
      loading={loading}
      emptyText="Chưa có đăng ký nghỉ trong điều kiện đã chọn"
      renderCard={(row) => {
        const staffInfo = (row as StaffDayOff & { staff?: { id: string; zalo_name?: string; email?: string; phone?: string } }).staff ?? staff.find((person) => person.id === row.staff_id)
        return (
          <>
            <div className="mobile-card-head">
              <div className="mobile-card-title">{staffLabel(staffInfo)}</div>
              <Tag color={STATUS[row.status ?? '']?.color}>{STATUS[row.status ?? '']?.label ?? row.status}</Tag>
            </div>
            <div className="mobile-card-rows">
              <MobileCardRow label="Ngày nghỉ" value={dayjs(row.off_date).format('DD/MM/YYYY')} />
              <MobileCardRow label="Thời gian nghỉ" value={(row as StaffDayOff & { shift_template?: { name?: string } }).shift_template?.name || templates.find((template) => template.id === row.shift_template_id)?.name || 'Cả ngày'} />
              <MobileCardRow label="Lý do" value={row.reason || '—'} />
              {row.reject_reason && <MobileCardRow label="Lý do từ chối" value={<span style={{ color: '#cf1322' }}>{row.reject_reason}</span>} />}
            </div>
            {((access.isAdmin && row.status === 'pending') || (isTechnician && row.status === 'pending' && row.staff_id === access.currentUserId)) && (
              <div className="mobile-card-actions">
                {access.isAdmin && <>
                  <Button size="small" type="primary" onClick={() => void approve(row)}>Duyệt</Button>
                  <Button size="small" danger onClick={() => { setRejecting(row); setRejectReason('') }}>Từ chối</Button>
                </>}
                {isTechnician && row.status === 'pending' && row.staff_id === access.currentUserId && <Popconfirm title="Rút đăng ký nghỉ này?" okText="Rút" cancelText="Hủy" onConfirm={() => void withdraw(row)}><Button size="small">Rút đơn</Button></Popconfirm>}
              </div>
            )}
          </>
        )
      }}
    />}
    {!showCompactState && <ListPagination page={page} limit={10} total={(daysOffQuery.data as unknown as { meta?: { total?: number } })?.meta?.total ?? rows.length} onChange={setPage} noun="đăng ký nghỉ" />}

    <DayOffFormModal
      open={open}
      form={form}
      staff={staff}
      scheduledTemplates={scheduledTemplates}
      isTechnician={isTechnician}
      compact={compact}
      submitting={submitting}
      submitError={compact ? submitError : null}
      onCancel={() => setOpen(false)}
      onSubmit={() => void submit()}
    />

    <DayOffRejectModal
      open={!!rejecting}
      reason={rejectReason}
      onReasonChange={setRejectReason}
      onCancel={() => setRejecting(null)}
      onSubmit={() => void reject()}
    />
  </div>
}
