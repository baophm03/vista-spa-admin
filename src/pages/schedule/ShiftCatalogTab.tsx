import { useCallback, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import dayjs, { type Dayjs } from 'dayjs'
import { Alert, Button, Form, Modal, Popconfirm, Select, Table, Tag, message } from 'antd'
import { DeleteOutlined, EditOutlined, PlusOutlined, ReloadOutlined } from '@ant-design/icons'
import { errorMessage, pickData } from '@/api/helpers'
import ListPagination from '@/components/base/ListPagination'
import MobileCards, { MobileCardRow } from '@/components/base/MobileCards'
import RowActionsMenu from '@/components/base/RowActionsMenu'
import TableEmpty from '@/components/base/TableEmpty'
import ToolbarRow from '@/components/base/ToolbarRow'
import { deleteShiftTemplatesIdAdmin, getGetShiftTemplatesAdminQueryKey, postShiftTemplatesAdmin, putShiftTemplatesIdAdmin, useGetShiftTemplatesAdmin } from '@/api/endpoints/staff'
import type { ShiftTemplate } from './types'
import type { SchedulePageData } from './types'
import ShiftCatalogFormModal, { ALL_BRANCHES } from './components/ShiftCatalogFormModal'
import { MobileEmptyCard, MobileErrorCard, MobileLoadingCards } from './mobile/MobileStates'
import { useCompactLayout } from './useCompactLayout'

interface Props extends SchedulePageData { loadingShared: boolean }

export default function ShiftCatalogTab({ branches, access, loadingShared }: Props) {
  const queryClient = useQueryClient()
  const compact = useCompactLayout()
  const [branchFilter, setBranchFilter] = useState<string>()
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState<ShiftTemplate | null>(null)
  const [page, setPage] = useState(1)
  const [form] = Form.useForm()

  const templatesQuery = useGetShiftTemplatesAdmin({ page, limit: 10, ...(branchFilter ? { branch_id: branchFilter } : {}) } as never)
  const rows = (pickData<ShiftTemplate[] | undefined>(templatesQuery.data) ?? []) as ShiftTemplate[]
  const error = templatesQuery.isError ? errorMessage(templatesQuery.error) : ''
  const loading = loadingShared || templatesQuery.isLoading
  const retry = () => { setPage(1); void templatesQuery.refetch() }

  const reload = useCallback(
    () => queryClient.invalidateQueries({ queryKey: getGetShiftTemplatesAdminQueryKey() }),
    [queryClient],
  )

  const openForm = (row?: ShiftTemplate) => {
    setEditing(row ?? null)
    form.setFieldsValue(row ? {
      name: row.name,
      start_time: dayjs(`2000-01-01T${row.start_time}`),
      end_time: dayjs(`2000-01-01T${row.end_time}`),
      is_active: row.is_active !== false,
    } : { name: '', start_time: dayjs('2000-01-01T08:00:00'), end_time: dayjs('2000-01-01T12:00:00'), branch_id: branchFilter || ALL_BRANCHES })
    setOpen(true)
  }

  const submit = async () => {
    const values = await form.validateFields()
    const start = values.start_time as Dayjs
    const end = values.end_time as Dayjs
    // So sánh theo giờ trong ngày: prefill gắn ngày 2000-01-01 nhưng TimePicker trả về
    // ngày hiện tại khi người dùng chọn — so nguyên timestamp sẽ sai lệch
    const minuteOfDay = (d: Dayjs) => d.hour() * 60 + d.minute()
    if (!start || !end || minuteOfDay(start) >= minuteOfDay(end)) {
      form.setFields([{ name: 'end_time', errors: ['Giờ kết thúc phải sau giờ bắt đầu'] }])
      return
    }
    const dto = {
      name: String(values.name).trim(),
      start_time: start.format('HH:mm:ss'),
      end_time: end.format('HH:mm:ss'),
      ...(editing ? { is_active: values.is_active !== false } : {}),
      ...(!editing ? { branch_id: values.branch_id === ALL_BRANCHES ? null : values.branch_id } : {}),
    }
    try {
      if (editing) await putShiftTemplatesIdAdmin(editing.id, dto)
      else await postShiftTemplatesAdmin(dto)
      message.success(editing ? 'Đã cập nhật ca' : 'Đã tạo ca')
      setOpen(false)
      await reload()
    } catch (err) { message.error(errorMessage(err)) }
  }

  const deleteShift = async (row: ShiftTemplate) => {
    try {
      await deleteShiftTemplatesIdAdmin(row.id)
      message.success('Đã xóa ca làm việc')
      await reload()
    } catch (err) { message.error(errorMessage(err)) }
  }

  const columns = [
    { title: 'Tên ca', dataIndex: 'name', key: 'name', render: (value: string) => <strong>{value}</strong> },
    { title: 'Thời gian', key: 'time', render: (_: unknown, row: ShiftTemplate) => `${row.start_time.slice(0, 5)}–${row.end_time.slice(0, 5)}` },
    { title: 'Áp dụng', key: 'branch', render: (_: unknown, row: ShiftTemplate) => row.branch_id ? branches.find((branch) => branch.id === row.branch_id)?.name || 'Cơ sở' : 'Mọi cơ sở' },
    { title: 'Trạng thái', dataIndex: 'is_active', key: 'status', render: (value: boolean) => <Tag color={value === false ? 'default' : 'green'}>{value === false ? 'Đã ẩn' : 'Đang dùng'}</Tag> },
    ...(access.isAdmin ? [{ title: 'Thao tác', align: 'center' as const, key: 'actions', width: 90, fixed: 'right' as const, render: (_: unknown, row: ShiftTemplate) => (
      <RowActionsMenu
        items={[
          { key: 'edit', icon: <EditOutlined />, label: 'Sửa' },
          { key: 'delete', icon: <DeleteOutlined />, label: 'Xóa', danger: true },
        ]}
        onSelect={(key) => {
          if (key === 'edit') openForm(row)
          else if (key === 'delete') {
            Modal.confirm({
              title: 'Xóa ca làm việc này?',
              content: 'Không thể xóa nếu lịch nhân viên vẫn đang sử dụng ca.',
              okText: 'Xóa',
              okButtonProps: { danger: true },
              cancelText: 'Hủy',
              onOk: () => void deleteShift(row),
            })
          }
        }}
      />
    ) }] : []),
  ]

  return <div>
    <ToolbarRow className="max-md:grid max-md:grid-cols-[minmax(0,1fr)_auto]">
      {access.isAdmin && <Select allowClear placeholder="Tất cả cơ sở" className="w-full min-w-0 md:w-[190px]" value={branchFilter} onChange={(value) => { setBranchFilter(value); setPage(1) }} options={branches.map((branch) => ({ value: branch.id, label: branch.name }))} />}
      {access.isAdmin && <Button type="primary" icon={<PlusOutlined />} onClick={() => openForm()}>Thêm ca</Button>}
    </ToolbarRow>
    {!!error && !compact && <Alert type="error" showIcon message="Không tải được danh mục ca" description={error} action={<Button size="small" icon={<ReloadOutlined />} onClick={retry}>Thử lại</Button>} style={{ marginBottom: 16 }} />}
    <Table<ShiftTemplate>
      className="desktop-only"
      rowKey="id" size="middle" pagination={false}
      loading={loading} dataSource={rows} columns={columns}
      locale={{ emptyText: <TableEmpty description="Chưa có ca làm nào được cấu hình" /> }}
    />
    {/* Mobile/tablet: trạng thái tải / lỗi / trống theo Figma */}
    {compact && (error || loading || !rows.length) ? (
      <div className="mb-3">
        {error ? <MobileErrorCard title="Không tải được danh mục ca" onRetry={retry} detail={error} />
          : loading ? <MobileLoadingCards />
            : <MobileEmptyCard title="Chưa có ca làm việc" />}
      </div>
    ) : <MobileCards
      rows={rows}
      rowKey={(row) => row.id}
      loading={loading}
      emptyText="Chưa có ca làm nào được cấu hình"
      renderCard={(row) => (
        <>
          <div className="mobile-card-head">
            <div className="mobile-card-title">{row.name}</div>
            <Tag color={row.is_active === false ? 'default' : 'green'}>{row.is_active === false ? 'Đã ẩn' : 'Đang dùng'}</Tag>
          </div>
          <div className="mobile-card-rows">
            <MobileCardRow label="Thời gian" value={`${row.start_time.slice(0, 5)}–${row.end_time.slice(0, 5)}`} />
            <MobileCardRow label="Áp dụng" value={row.branch_id ? branches.find((branch) => branch.id === row.branch_id)?.name || 'Cơ sở' : 'Mọi cơ sở'} />
          </div>
          {access.isAdmin && (
            <div className="mobile-card-actions">
              <Button icon={<EditOutlined />} size="small" onClick={() => openForm(row)}>Sửa</Button>
              <Popconfirm title="Xóa ca làm việc này?" description="Không thể xóa nếu lịch nhân viên vẫn đang sử dụng ca." okText="Xóa" cancelText="Hủy" onConfirm={() => void deleteShift(row)}><Button size="small" danger>Xóa</Button></Popconfirm>
            </div>
          )}
        </>
      )}
    />}
    {!(compact && (error || loading || !rows.length)) && <ListPagination page={page} limit={10} total={(templatesQuery.data as unknown as { meta?: { total?: number } })?.meta?.total ?? rows.length} onChange={setPage} noun="ca làm việc" />}

    <ShiftCatalogFormModal
      open={open}
      form={form}
      editing={editing}
      branches={branches}
      onCancel={() => setOpen(false)}
      onSubmit={() => void submit()}
    />
  </div>
}
