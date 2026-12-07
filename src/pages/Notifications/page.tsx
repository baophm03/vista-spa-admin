import { useEffect, useMemo, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { displayName } from '@/utils/displayName'
import { Alert, Button, Checkbox, Form, Input, Modal, Select, Table, Tabs, Tag, Tooltip, message } from 'antd'
import { BellOutlined, CheckOutlined, ExportOutlined, MailOutlined, SendOutlined } from '@ant-design/icons'
import { useSearchParams } from 'react-router-dom'
import MobileUI from '@/components/base/MobileUI'
import PageTitle from '@/components/base/PageTitle'
import StatCards, { type StatItem } from '@/components/base/StatCards'
import ListPagination from '@/components/base/ListPagination'
import MobileCards, { MobileCardRow } from '@/components/base/MobileCards'
import TableEmpty from '@/components/base/TableEmpty'
import RowActionsMenu from '@/components/base/RowActionsMenu'
import { errorMessage, pickData, pickMeta } from '@/api/helpers'
import type { Notification } from '@/api/models/notification'
import type { GetNotificationsAdminParams } from '@/api/models/getNotificationsAdminParams'
import { ADMIN_EVENTS, EVENTS } from '@/pages/NotificationTemplates/components/constants'
import { useGetUsersCustomersAdmin } from '@/api/endpoints/customers'
import { getGetNotificationsAdminQueryKey, useGetNotificationsAdmin, usePostNotificationsAdmin, usePostNotificationsIdReadAdmin } from '@/api/endpoints/notifications'
import { useGetUsersAdmin } from '@/api/endpoints/users'
import { postNotificationsReadAllAdmin } from '@/api/notificationsReadAll'
import { groupNotifications, type NotificationGroup } from '@/utils/notificationGroups'
import { Can } from '@casl/react'
import { ability } from '@/configs/casl/ability'
import { useBrandDateTime } from '@/themeRuntime'
import NotificationModal from './components/NotificationModal'
import { useOpenNotificationLink } from '@/utils/notificationLink'
import { useProfileStore } from '@/stores/profile-store'

interface NotificationRow {
  id: string
  user_id?: string | null
  event_key: string
  channel?: 'app' | 'email'
  title?: string
  body?: string
  link?: string | null
  is_read?: boolean
  sent_at?: string
}
interface Customer {
  id: string
  user_id?: string
  full_name: string
  phone: string
  email?: string | null
}

const EVENT_META: Record<string, { label: string; color: string }> = {
  APPT_REMINDER: { label: 'Nhắc lịch', color: 'purple' },
  APPT_CANCELLED: { label: 'Hủy lịch', color: 'red' },
  SUPPORT_QUESTION: { label: 'Hỏi đáp', color: 'blue' },
  BIRTHDAY: { label: 'Sinh nhật', color: 'magenta' },
  RANK_CHANGE: { label: 'Nâng hạng', color: 'gold' },
  SYSTEM: { label: 'Hệ thống', color: 'default' },
  MANUAL: { label: 'Thông báo thủ công', color: 'geekblue' },
  ANNOUNCEMENT: { label: 'Thông báo thủ công', color: 'geekblue' },
}

type NotificationTab = 'internal' | 'customer' | 'all'

const PAGE_SIZE = 50

// Chỉ link của thông báo nội bộ là route admin (link thông báo khách là route mini app)
const ADMIN_EVENT_KEYS = new Set(ADMIN_EVENTS.map((event) => event.key))
const adminLinkOf = (row: { event_key: string; link?: string | null }) => (ADMIN_EVENT_KEYS.has(row.event_key) ? row.link ?? null : null)

const eventLabel = (key: string) =>
  EVENT_META[key]?.label ?? [...EVENTS, ...ADMIN_EVENTS].find((event) => event.key === key)?.label ?? key

export default function Notifications() {
  const { formatDateTime } = useBrandDateTime()
  // Quyền phạm vi: chỉ có READ_OWN (không có READ_ALL) thì chỉ xem thông báo nội bộ của chính mình
  const canReadAll = ability.can('READ_ALL' as never, 'NOTIFICATION')
  const [tab, setTab] = useState<NotificationTab>(canReadAll ? 'all' : 'internal')
  useEffect(() => {
    if (!canReadAll && tab !== 'internal') setTab('internal')
  }, [canReadAll, tab])
  const queryClient = useQueryClient()
  const openNotificationLink = useOpenNotificationLink()
  const [searchParams] = useSearchParams()
  // Push / email mở /notifications?open=<link>: có quyền thì chuyển tới trang đích, không thì ở lại đây
  const openParam = searchParams.get('open')
  // Đợi profile (quyền CASL) tải xong mới kiểm tra quyền vào trang đích
  const profileLoaded = useProfileStore((state) => Boolean(state.profile))
  useEffect(() => {
    if (openParam && profileLoaded) openNotificationLink(openParam, { replace: true })
  }, [openParam, profileLoaded, openNotificationLink])
  const [page, setPage] = useState(1)
  // Tìm kiếm / lọc / sắp xếp (xử lý trên server để khớp phân trang)
  const [searchText, setSearchText] = useState('')
  const [keyword, setKeyword] = useState('')
  const [statusFilter, setStatusFilter] = useState<'all' | 'unread' | 'read'>('all')
  const [eventFilter, setEventFilter] = useState<string>('all')
  const [channelFilter, setChannelFilter] = useState<'all' | 'app' | 'email'>('all')
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setKeyword(searchText.trim())
      setPage(1)
    }, 300)
    return () => window.clearTimeout(timer)
  }, [searchText])
  const notificationsQuery = useGetNotificationsAdmin({
    page,
    limit: PAGE_SIZE,
    ...(tab === 'all' ? {} : { audience: tab }),
    ...(keyword ? { q: keyword } : {}),
    ...(statusFilter === 'all' ? {} : { is_read: statusFilter === 'read' ? 'true' : 'false' }),
    ...(eventFilter === 'all' ? {} : { event_key: eventFilter }),
    ...(channelFilter === 'all' ? {} : { channel: channelFilter }),
  } as unknown as GetNotificationsAdminParams)
  // MANUAL/ANNOUNCEMENT (gửi tay) không nằm trong danh sách mẫu nên thêm riêng vào bộ lọc
  const manualOption = { value: tab === 'internal' ? 'ANNOUNCEMENT' : 'MANUAL', label: 'Thông báo thủ công' }
  const eventOptions = [
    ...(tab === 'internal' ? ADMIN_EVENTS : tab === 'customer' ? EVENTS : [...EVENTS, ...ADMIN_EVENTS]).map((event) => ({
      value: event.key,
      label: event.label,
    })),
    ...(tab === 'all' ? [{ value: 'MANUAL', label: 'Thông báo thủ công (khách)' }, manualOption] : [manualOption]),
  ]
  const [customerSearchInput, setCustomerSearchInput] = useState('')
  const [customerSearch, setCustomerSearch] = useState('')
  useEffect(() => {
    const timer = window.setTimeout(() => setCustomerSearch(customerSearchInput.trim()), 250)
    return () => window.clearTimeout(timer)
  }, [customerSearchInput])
  const profilesQuery = useGetUsersCustomersAdmin({ page: 1, limit: 50, q: customerSearch || undefined })
  const usersQuery = useGetUsersAdmin({ currentPage: 1, pageSize: 500 })
  const sendMutation = usePostNotificationsAdmin()
  const markReadMutation = usePostNotificationsIdReadAdmin()
  // Envelope chuẩn: responseData: Notification[] + meta.total
  const payload = pickData<NotificationRow[] | { rows?: NotificationRow[] }>(notificationsQuery.data)
  const rows = (Array.isArray(payload) ? payload : payload?.rows ?? []) as NotificationRow[]
  const profilePayload = pickData<Customer[] | { rows?: Customer[] }>(profilesQuery.data)
  const profiles = (Array.isArray(profilePayload) ? profilePayload : profilePayload?.rows ?? []) as Customer[]
  type StaffRow = { id?: string; full_name?: string; zalo_name?: string; phone?: string; email?: string | null }
  const usersPayload = pickData<StaffRow[] | { rows?: StaffRow[] }>(usersQuery.data)
  const users = (Array.isArray(usersPayload) ? usersPayload : usersPayload?.rows ?? [])
  // 1 sự kiện gửi N người → N bản ghi; gộp thành 1 dòng hiển thị
  const groups = useMemo(() => groupNotifications(rows), [rows])
  const loading = notificationsQuery.isLoading
  const [open, setOpen] = useState(false)
  const [sending, setSending] = useState(false)
  const [form] = Form.useForm()
  const [selectedIds, setSelectedIds] = useState<string[]>([])
  const [selectAllScope, setSelectAllScope] = useState(false)
  const [hoveredRowId, setHoveredRowId] = useState<string | null>(null)
  const [hoverHeaderStt, setHoverHeaderStt] = useState(false)

  const send = async (values: Record<string, string>) => {
    if (sending) return
    setSending(true)
    try {
      const result = await sendMutation.mutateAsync({
        data: {
          audience: values.audience,
          channel: values.channel || 'app',
          title: values.title,
          body: values.body,
          user_id: values.user_id === 'ALL' ? null : values.user_id,
        } as unknown as Notification,
      })
      const info = pickData<{ queued?: boolean; recipients?: number } | undefined>(result)
      message.success(
        info?.queued
          ? `Đang gửi email cho ${Number(info.recipients ?? 0).toLocaleString('vi-VN')} khách hàng, kết quả từng người xem ở lịch sử thông báo`
          : 'Đã gửi thông báo',
      )
      setOpen(false)
      await notificationsQuery.refetch()
    } catch (err) {
      message.error(errorMessage(err, 'Không thể gửi thông báo'))
    } finally {
      setSending(false)
    }
  }

  const submit = async () => {
    const values = await form.validateFields()
    if (values.user_id !== 'ALL') return send(values)
    // Gửi toàn bộ: hỏi lại để tránh gửi nhầm
    Modal.confirm({
      title: values.audience === 'staff' ? 'Gửi cho toàn bộ nhân viên?' : 'Gửi cho toàn bộ khách hàng?',
      content: 'Thông báo sẽ được gửi ngay tới tất cả người nhận và không thể thu hồi.',
      okText: 'Gửi',
      cancelText: 'Hủy',
      onOk: () => send(values),
    })
  }

  const markRead = async (group: NotificationGroup<NotificationRow>) => {
    try {
      await Promise.all(group.unreadIds.map((id) => markReadMutation.mutateAsync({ id })))
      message.success('Đã đánh dấu đã đọc')
      await queryClient.invalidateQueries({ queryKey: getGetNotificationsAdminQueryKey() })
    } catch (err) {
      message.error(errorMessage(err, 'Không thể cập nhật thông báo'))
    }
  }

  // Chọn nhiều thông báo chưa đọc để đánh dấu đã đọc hàng loạt
  const pageUnreadIds = groups.flatMap((group) => group.unreadIds)
  const allSelected = pageUnreadIds.length > 0 && pageUnreadIds.every((id) => selectedIds.includes(id))
  const toggleRowSelect = (group: NotificationGroup<NotificationRow>, checked: boolean) => {
    if (!checked) setSelectAllScope(false)
    setSelectedIds((prev) =>
      checked ? [...new Set([...prev, ...group.unreadIds])] : prev.filter((id) => !group.unreadIds.includes(id)),
    )
  }
  // Tích "chọn tất cả" ở tiêu đề = toàn bộ thông báo chưa đọc của tab (không chỉ các dòng đang hiện)
  const toggleSelectAll = (checked: boolean) => {
    setSelectAllScope(checked)
    setSelectedIds((prev) => (checked ? [...new Set([...prev, ...pageUnreadIds])] : prev.filter((id) => !pageUnreadIds.includes(id))))
  }

  const markSelectedRead = async () => {
    if (!selectedIds.length && !selectAllScope) return
    try {
      if (selectAllScope) {
        await postNotificationsReadAllAdmin(tab === 'all' ? undefined : tab, { q: keyword, event_key: eventFilter === 'all' ? undefined : eventFilter })
        message.success('Đã đánh dấu tất cả thông báo đã đọc')
      } else {
        await Promise.all(selectedIds.map((id) => markReadMutation.mutateAsync({ id })))
        message.success(`Đã đánh dấu ${selectedIds.length} thông báo đã đọc`)
      }
      setSelectedIds([])
      setSelectAllScope(false)
      await queryClient.invalidateQueries({ queryKey: getGetNotificationsAdminQueryKey() })
    } catch (err) {
      message.error(errorMessage(err, 'Không thể cập nhật thông báo'))
    }
  }

  const recipientName = (userId?: string | null) => {
    const profile = profiles.find((p) => (p.user_id ?? p.id) === userId)

    return displayName(profile, users.find((u) => u.id === userId)?.zalo_name || 'Một khách hàng')
  }

  const audience = (group: NotificationGroup<NotificationRow>) => {
    if (tab === 'internal') return 'Bạn'
    if (group.userIds.every((id) => !id)) return 'Tất cả khách (broadcast)'
    const names = group.userIds.map((id) => recipientName(id))
    if (names.length === 1) return names[0]
    return (
      <Tooltip title={names.join(', ')}>
        <span>{names[0]} +{names.length - 1} người</span>
      </Tooltip>
    )
  }

  // Thống kê đầu trang — đếm theo sự kiện (nhóm), không phân trang server
  // Số liệu lấy từ server theo tab (đồng bộ với chuông), không phụ thuộc trang đang xem
  const meta = pickMeta(notificationsQuery.data) as { total?: number; total_all?: number; unread?: number } | undefined
  const totalCount = Number(meta?.total_all ?? meta?.total ?? rows.length)
  const unreadTotal = Number(meta?.unread ?? 0)
  const statItems: StatItem[] = [
    { key: 'total', label: 'Tổng thông báo', value: totalCount.toLocaleString('vi-VN'), icon: <BellOutlined />, tone: 'primary' },
    { key: 'unread', label: 'Chưa đọc', value: unreadTotal.toLocaleString('vi-VN'), icon: <MailOutlined />, tone: 'tertiary' },
    { key: 'read', label: 'Đã đọc', value: Math.max(0, totalCount - unreadTotal).toLocaleString('vi-VN'), icon: <CheckOutlined />, tone: 'neutral' },
  ]

  return (
    <MobileUI>

      <PageTitle
        summary={<StatCards items={statItems} />}
        subtitle={
          tab === 'internal'
            ? 'Thông báo nội bộ gửi tới bạn'
            : tab === 'customer'
              ? 'Nhật ký thông báo gửi tới khách hàng (Zalo Mini App)'
              : 'Toàn bộ thông báo của hệ thống'
        }
        left={
          <>
            <Input.Search
              allowClear
              placeholder="Tìm theo tiêu đề hoặc nội dung..."
              className="w-[260px]! max-w-[min(260px,46vw)] min-w-[140px]"
              value={searchText}
              onChange={(event) => setSearchText(event.target.value)}
              onSearch={(value) => {
                setKeyword(value.trim())
                setPage(1)
              }}
              aria-label="Tìm thông báo"
            />
            <Select
              className="w-[185px]"
              value={statusFilter}
              onChange={(value) => {
                setStatusFilter(value)
                setPage(1)
              }}
              options={[
                { value: 'all', label: 'Tất cả trạng thái' },
                { value: 'unread', label: 'Chưa đọc' },
                { value: 'read', label: 'Đã đọc' },
              ]}
            />
            <Select
              className="w-[165px]"
              value={channelFilter}
              onChange={(value) => {
                setChannelFilter(value)
                setPage(1)
              }}
              options={[
                { value: 'all', label: 'Tất cả kênh' },
                { value: 'app', label: tab === 'internal' ? 'Trong ứng dụng' : 'Zalo Mini App' },
                { value: 'email', label: 'Email' },
              ]}
            />
            <Select
              showSearch
              optionFilterProp="label"
              className="w-[225px]"
              value={eventFilter}
              onChange={(value) => {
                setEventFilter(value)
                setPage(1)
              }}
              options={[{ value: 'all', label: 'Tất cả loại thông báo' }, ...eventOptions]}
            />
            {(selectedIds.length > 0 || selectAllScope) && (
              <Button className="keep-label" icon={<CheckOutlined />} onClick={() => void markSelectedRead()}>
                {selectAllScope ? 'Đánh dấu tất cả đã đọc' : `Đánh dấu đã đọc (${selectedIds.length})`}
              </Button>
            )}
          </>
        }
        right={
          <Can I="CREATE" a="NOTIFICATION">
            <Button
              type="primary"
              className="keep-label max-md:col-span-full"
              icon={<SendOutlined />}
              onClick={() => {
                form.setFieldsValue({ audience: tab === 'internal' ? 'staff' : 'customer', channel: 'app', title: '', body: '', user_id: 'ALL' })
                setOpen(true)
              }}
            >
              Gửi thông báo
            </Button>
          </Can>
        }
      >
        Thông báo
      </PageTitle>

      {notificationsQuery.isError && (
        <Alert
          className="mb-4! max-lg:mb-3!"
          type="error"
          showIcon
          message="Không tải được danh sách thông báo"
          description={errorMessage(notificationsQuery.error)}
          action={<Button size="small" onClick={() => void notificationsQuery.refetch()}>Thử lại</Button>}
        />
      )}

      <Tabs
        className="mb-3!"
        activeKey={tab}
        onChange={(key) => {
          setTab(key as NotificationTab)
          setEventFilter('all')
          setPage(1)
          setSelectedIds([])
          setSelectAllScope(false)
        }}
        items={[
          ...(canReadAll
            ? [
                { key: 'all', label: 'Tất cả' },
                { key: 'customer', label: 'Thông báo Zalo Mini App' },
              ]
            : []),
          { key: 'internal', label: 'Thông báo nội bộ' },
        ]}
      />

      <Table
        className="desktop-only"
        rowKey={(group) => group.rep.id}
        loading={loading}
        dataSource={groups}
        pagination={false}
        locale={{ emptyText: <TableEmpty description="Chưa có thông báo nào" /> }}
        style={{ marginTop: 4 }}
        onRow={(group) => ({
          onMouseEnter: () => setHoveredRowId(group.rep.id),
          onMouseLeave: () => setHoveredRowId((current) => (current === group.rep.id ? null : current)),
        })}
        columns={[
          {
            title: (
              <span
                onMouseEnter={() => setHoverHeaderStt(true)}
                onMouseLeave={() => setHoverHeaderStt(false)}
                style={{ display: 'inline-block', minWidth: 32 }}
              >
                {hoverHeaderStt || allSelected
                  ? <Checkbox checked={allSelected} onChange={(e) => toggleSelectAll(e.target.checked)} />
                  : 'STT'}
              </span>
            ),
            key: 'stt',
            width: 64,
            align: 'center' as const,
            render: (_v, group: NotificationGroup<NotificationRow>) => {
              const checked = group.unreadIds.length > 0 && group.unreadIds.every((id) => selectedIds.includes(id))
              const isHovered = hoveredRowId === group.rep.id
              const index = groups.indexOf(group) + 1
              if (group.unreadIds.length === 0) return <span style={{ color: '#A9ADB2' }}>{index}</span>
              if (!isHovered && !checked && !allSelected) return index
              return <Checkbox checked={checked || allSelected} onChange={(e) => toggleRowSelect(group, e.target.checked)} />
            },
          },
          {
            title: 'Thông báo',
            dataIndex: 'title',
            render: (v, group: NotificationGroup<NotificationRow>) => (
              <div>
                <div style={{ fontWeight: 500 }}>{v}</div>
                <div style={{ fontSize: 12, color: '#6F7071' }}>{group.rep.body}</div>
              </div>
            ),
          },
          {
            title: 'Loại',
            dataIndex: 'event_key',
            width: 120,
            render: (v: string) => <Tag color={EVENT_META[v]?.color}>{eventLabel(v)}</Tag>,
          },
          {
            title: 'Kênh',
            dataIndex: 'channel',
            width: 110,
            render: (value?: string) => <Tag color={value === 'email' ? 'blue' : 'default'}>{value === 'email' ? 'Email' : 'Trong ứng dụng'}</Tag>,
          },
          { title: 'Đối tượng', key: 'audience', width: 180, render: (_, group: NotificationGroup<NotificationRow>) => audience(group) },
          { title: 'Thời gian', dataIndex: 'sent_at', width: 170, render: (v) => formatDateTime(v) },
          {
            title: 'Trạng thái',
            key: 'read',
            width: 110,
            render: (_, group: NotificationGroup<NotificationRow>) => (group.unreadIds.length === 0 ? <Tag>Đã đọc</Tag> : <Tag color="processing">Chưa đọc</Tag>),
          },
          {
            title: 'Thao tác', align: 'center' as const,
            key: 'actions',
            width: 90,
            fixed: 'right' as const,
            render: (_, group: NotificationGroup<NotificationRow>) => {
              const link = adminLinkOf(group.rep)
              const items = [
                ...(link ? [{ key: 'open', icon: <ExportOutlined />, label: 'Mở trang liên quan' }] : []),
                ...(group.unreadIds.length ? [{ key: 'mark_read', icon: <CheckOutlined />, label: 'Đánh dấu đã đọc' }] : []),
              ]
              if (!items.length) return undefined
              return (
                <RowActionsMenu
                  items={items}
                  onSelect={(key) => {
                    if (key === 'mark_read') void markRead(group)
                    if (key === 'open') {
                      if (group.unreadIds.length) void markRead(group)
                      openNotificationLink(link)
                    }
                  }}
                />
              )
            },
          },
        ]}
      />
      <MobileCards
        rows={groups}
        rowKey={(group) => group.rep.id}
        loading={loading}
        emptyText="Chưa có thông báo nào"
        renderCard={(group) => (
          <>
            <div className="mobile-card-head">
              <div>
                <div className="mobile-card-title">{group.title || 'Thông báo'}</div>
                <div className="mobile-card-sub">{group.body}</div>
              </div>
              {group.unreadIds.length === 0 ? <Tag>Đã đọc</Tag> : <Tag color="processing">Chưa đọc</Tag>}
            </div>
            <div className="mobile-card-rows">
              <MobileCardRow label="Loại" value={<Tag color={EVENT_META[group.event_key]?.color} style={{ margin: 0 }}>{eventLabel(group.event_key)}</Tag>} />
              <MobileCardRow label="Kênh" value={group.channel === 'email' ? 'Email' : 'Trong ứng dụng'} />
              <MobileCardRow label="Đối tượng" value={audience(group)} />
              <MobileCardRow label="Thời gian" value={formatDateTime(group.sent_at)} />
            </div>
            {(group.unreadIds.length > 0 || adminLinkOf(group.rep)) && (
              <div className="mobile-card-actions">
                {adminLinkOf(group.rep) && (
                  <Button
                    size="small"
                    icon={<ExportOutlined />}
                    onClick={() => {
                      if (group.unreadIds.length) void markRead(group)
                      openNotificationLink(adminLinkOf(group.rep))
                    }}
                  >
                    Mở trang
                  </Button>
                )}
                {group.unreadIds.length > 0 && (
                  <Button size="small" type="primary" icon={<CheckOutlined />} loading={markReadMutation.isPending} onClick={() => void markRead(group)}>Đánh dấu đã đọc</Button>
                )}
              </div>
            )}
          </>
        )}
      />
      <ListPagination
        page={page}
        limit={PAGE_SIZE}
        total={pickMeta(notificationsQuery.data)?.total ?? rows.length}
        onChange={(next) => {
          setPage(next)
          setSelectedIds([])
        }}
        noun="bản ghi thông báo"
      />

      <NotificationModal
        open={open}
        form={form}
        customers={profiles.map((p) => ({ id: p.user_id ?? p.id, name: p.full_name, phone: p.phone, email: p.email ?? undefined }))}
        customersLoading={profilesQuery.isFetching}
        sending={sending}
        staff={users.map((u) => ({ id: u.id, name: u.full_name || u.zalo_name || 'Nhân viên', phone: u.phone, email: u.email ?? undefined }))}
        onCustomerSearch={setCustomerSearchInput}
        onCancel={() => setOpen(false)}
        onSubmit={() => void submit()}
      />
    </MobileUI>
  )
}
