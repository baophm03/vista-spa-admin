import { BellOutlined, LogoutOutlined, MenuFoldOutlined, MenuOutlined, MenuUnfoldOutlined, UserOutlined } from '@ant-design/icons'
import { Avatar, Badge, Dropdown, Empty, Layout, Popover, Space, Typography, message } from 'antd'
import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import dayjs from 'dayjs'
import { useProfileStore } from '../stores/profile-store'
import {
  getGetNotificationsAdminQueryKey,
  postNotificationsIdReadAdmin,
  useGetNotificationsAdmin,
} from '@/api/endpoints/notifications'
import { errorMessage, pickData, pickMeta } from '../api/helpers'
import { postNotificationsReadAllAdmin } from '../api/notificationsReadAll'
import type { GetNotificationsAdminParams } from '../api/models/getNotificationsAdminParams'
import { groupNotifications, type NotificationGroup } from '../utils/notificationGroups'
import { useOpenNotificationLink } from '../utils/notificationLink'
import { fileSrc } from '../hooks/useFileUrl'

const { Header } = Layout

// Chuông: thông báo nội bộ gửi cho chính mình, chưa đọc lên trước; số chưa đọc lấy từ server (meta.unread)
const BELL_PARAMS = { audience: 'internal', limit: 10, unread_first: true } as unknown as GetNotificationsAdminParams

type AdminHeaderProps = {
  collapsed: boolean
  pageTitle: string
  onToggleCollapsed: () => void
  onOpenMobileMenu: () => void
  onNavigateNotifications: () => void
  onNavigateProfile: () => void
  onLogout: () => void
}

export default function AdminHeader({
  collapsed,
  pageTitle,
  onToggleCollapsed,
  onOpenMobileMenu,
  onNavigateNotifications,
  onNavigateProfile,
  onLogout,
}: AdminHeaderProps) {
  const profile = useProfileStore((state) => state.profile)
  const queryClient = useQueryClient()
  const [bellOpen, setBellOpen] = useState(false)
  const openNotificationLink = useOpenNotificationLink()
  const notificationsQuery = useGetNotificationsAdmin(BELL_PARAMS, { query: { refetchInterval: 60_000 } })
  const notificationRows = pickData<NotificationGroup['rep'][] | { rows?: NotificationGroup['rep'][] }>(notificationsQuery.data)
  const groups = groupNotifications(Array.isArray(notificationRows) ? notificationRows : notificationRows?.rows ?? [])
  // Tổng số chưa đọc thật (toàn bộ, không phụ thuộc số dòng đang tải)
  const unreadCount = Number((pickMeta(notificationsQuery.data) as { unread?: number } | undefined)?.unread ?? 0)
  // Popover chuông: 5 thông báo (chưa đọc trước); chi tiết đầy đủ ở trang Thông báo
  const latestGroups = groups.slice(0, 5)
  const displayName =
    (profile?.full_name as string | undefined) ||
    (profile?.zalo_name as string | undefined) ||
    (profile?.email as string | undefined) ||
    'Admin'
  // Quyền admin hệ thống xác định theo mã vai trò (roles.code = 'admin').
  const roleList = (profile?.user_roles as { role?: { code?: string | null; role_name?: string } }[] | undefined) ?? []
  const isAdminRole = roleList.some(({ role }) =>
    String(role?.code || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase() === 'admin',
  )
  const roleLabel = isAdminRole ? 'Quản trị viên' : 'Nhân viên'

  const markRead = async (ids: string[]) => {
    await Promise.all(ids.map((id) => postNotificationsIdReadAdmin(id)))
    // Không truyền params → làm mới mọi danh sách thông báo (chuông + trang Thông báo)
    await queryClient.invalidateQueries({ queryKey: getGetNotificationsAdminQueryKey() })
  }

  const openGroup = (group: NotificationGroup<NotificationGroup['rep']>) => {
    if (group.unreadIds.length) void markRead(group.unreadIds).catch(() => undefined)
    setBellOpen(false)
    openNotificationLink(group.rep.link)
  }

  const markAllRead = async () => {
    try {
      await postNotificationsReadAllAdmin('internal')
      await queryClient.invalidateQueries({ queryKey: getGetNotificationsAdminQueryKey() })
    } catch (err) {
      message.error(errorMessage(err, 'Không thể đánh dấu đã đọc'))
    }
  }

  const notificationPanel = (
    <div className="notification-panel" style={{ width: 380, maxWidth: '100%' }}>
      <div className="flex items-center justify-between gap-3 border-b border-[var(--brand-border-soft)] px-3 py-2.5">
        <Typography.Text strong style={{ fontSize: 15 }}>Thông báo</Typography.Text>
        {unreadCount > 0 && (
          <button
            type="button"
            onClick={() => void markAllRead()}
            className="cursor-pointer whitespace-nowrap border-0 bg-transparent p-0 text-xs font-semibold text-[var(--brand-primary)] hover:underline"
          >
            Đọc tất cả
          </button>
        )}
      </div>
      {latestGroups.length === 0 ? (
        <Empty description="Chưa có thông báo" image={Empty.PRESENTED_IMAGE_SIMPLE} style={{ padding: '16px 0' }} />
      ) : (
        <div style={{ maxHeight: 360, overflowY: 'auto' }}>
          {latestGroups.map((group) => {
            const hasUnread = group.unreadIds.length > 0
            return (
              <div
                key={group.id}
                onClick={() => openGroup(group)}
                style={{
                  cursor: 'pointer',
                  padding: '8px 12px',
                  borderBottom: '1px solid var(--brand-border-soft, #F0F0F0)',
                  background: hasUnread ? 'rgba(112, 31, 125, 0.04)' : undefined,
                }}
              >
                <div style={{ fontWeight: hasUnread ? 600 : 400, fontSize: 13, display: 'flex', alignItems: 'center', gap: 6 }}>
                  {hasUnread && <span style={{ width: 6, height: 6, borderRadius: 999, background: 'var(--brand-primary)', flexShrink: 0 }} />}
                  <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {group.title || group.event_key}
                  </span>
                </div>
                {group.body && (
                  <div
                    style={{
                      fontSize: 12,
                      color: '#6F7071',
                      marginTop: 2,
                      display: '-webkit-box',
                      WebkitLineClamp: 2,
                      WebkitBoxOrient: 'vertical',
                      overflow: 'hidden',
                    }}
                  >
                    {group.body}
                  </div>
                )}
                <div style={{ fontSize: 11, color: '#A9ADB2', marginTop: 2 }}>
                  {group.sent_at ? dayjs(group.sent_at).format('DD/MM/YYYY HH:mm') : ''}
                </div>
              </div>
            )
          })}
        </div>
      )}
      <div
        onClick={() => {
          setBellOpen(false)
          onNavigateNotifications()
        }}
        className="cursor-pointer border-t border-[var(--brand-border-soft)] px-3 py-2 text-center text-[13px] font-semibold text-[var(--brand-primary)] hover:bg-[var(--brand-primary-soft, #F7F2FA)]"
      >
        Xem tất cả thông báo
      </div>
    </div>
  )

  return (
    <Header className="flex! h-16! shrink-0! items-center! justify-between! gap-4! border-b! border-[var(--brand-border-soft)]! bg-white! px-4! py-0! leading-normal! lg:px-6!">
      <div className="flex flex-1 items-center justify-start gap-4">
        <button
          type="button"
          aria-label="Mở menu"
          className="cursor-pointer border-0 bg-transparent p-0 text-lg leading-none text-[var(--brand-dark)] lg:hidden"
          onClick={onOpenMobileMenu}
        >
          <MenuOutlined />
        </button>
        <button
          type="button"
          aria-label={collapsed ? 'Mở rộng menu' : 'Thu gọn menu'}
          className="hidden cursor-pointer border-0 bg-transparent p-0 text-lg leading-none text-[var(--brand-dark)] lg:inline-block"
          onClick={onToggleCollapsed}
        >
          {collapsed ? <MenuUnfoldOutlined /> : <MenuFoldOutlined />}
        </button>
        <Typography.Text strong className="text-base text-[#3A2C44]!">
          {pageTitle}
        </Typography.Text>
      </div>

      <Space size={20}>
        <Popover
          content={notificationPanel}
          open={bellOpen}
          onOpenChange={setBellOpen}
          trigger="click"
          placement="bottomRight"
          arrow={false}
          styles={{ content: { padding: 8 } }}
          // Mobile: rootClassName để CSS ghim popover vào mép phải viewport (antd
          // canh theo chuông nên hay bị đẩy tràn mép trái màn hình hẹp)
          rootClassName="notification-popover"
        >
          <Badge count={unreadCount} size="small" overflowCount={99}>
            <button
              type="button"
              aria-label="Thông báo"
              className="cursor-pointer border-0 bg-transparent p-0 text-lg leading-none text-[#6F7071]"
            >
              <BellOutlined />
            </button>
          </Badge>
        </Popover>
        <div className="h-6 w-px bg-[var(--brand-border-soft)]" />
        <Dropdown
          menu={{
            items: [
              {
                key: 'account',
                disabled: true,
                style: { cursor: 'default', paddingTop: 8, paddingBottom: 8 },
                label: (
                  // Khối thông tin tài khoản — cần thiết trên mobile vì header chỉ hiện avatar
                  <div style={{ lineHeight: 1.35 }}>
                    <div style={{ fontSize: 13.5, fontWeight: 600, color: '#282335' }}>{displayName}</div>
                    {typeof profile?.email === 'string' && profile.email && (
                      <div style={{ fontSize: 12, color: '#655E71', overflowWrap: 'anywhere' }}>{profile.email}</div>
                    )}
                    <div style={{ marginTop: 4 }}>
                      <span
                        style={{
                          display: 'inline-block',
                          padding: '1px 8px',
                          borderRadius: 7,
                          background: '#f2e5f4',
                          color: 'var(--brand-primary)',
                          fontSize: 11,
                          fontWeight: 500,
                        }}
                      >
                        {roleLabel}
                      </span>
                    </div>
                  </div>
                ),
              },
              { type: 'divider' },
              { key: 'profile', icon: <UserOutlined />, label: 'Thông tin cá nhân', onClick: onNavigateProfile },
              { type: 'divider' },
              { key: 'logout', icon: <LogoutOutlined />, label: 'Đăng xuất', onClick: onLogout },
            ],
          }}
        >
          <Space className="cursor-pointer">
            <Avatar size={34} src={fileSrc(profile?.photo_file as { path?: string | null } | null) || undefined} className="bg-[var(--brand-primary)]!" icon={<UserOutlined />}>
              {displayName.charAt(0).toUpperCase()}
            </Avatar>
            {/* Mobile: chỉ còn khung avatar; tên + vai trò chỉ hiện từ lg trở lên */}
            <div className="hidden leading-[1.2] lg:block">
              <div className="text-[13px] font-semibold">{displayName}</div>
              <div className="text-[11px] text-[#A9ADB2]">{roleLabel}</div>
            </div>
          </Space>
        </Dropdown>
      </Space>
    </Header>
  )
}
