import dayjs from 'dayjs'
import { Typography } from 'antd'
import { EditOutlined, UserOutlined } from '@ant-design/icons'
import { DetailCard, DetailChip, DetailField, DetailHero, DetailNote, type DetailStat } from '@/components/base/DetailModal'
import { UserAvatar } from '@/components/base/UserAvatar'
import { displayName } from '@/utils/displayName'
import type { StaffProfile } from '@/api/models/staffProfile'
import type { UserRow } from './constants'
import { apptStart, isUpcoming, useStaffAppointments, useStaffSchedule } from './staffActivity'

interface UserOverviewTabProps {
  user: UserRow
  profile: StaffProfile | undefined
  photoSrc: string | null
  roleName: string
  branchName?: string
  isTechnician: boolean
  canReadAppointments: boolean
  canReadSchedule: boolean
  onEdit?: () => void
  canUpdateProfile: boolean
  onOpenAppProfile: () => void
}

const formatDate = (value?: string | null) => (value ? dayjs(value).format('DD/MM/YYYY') : undefined)

export default function UserOverviewTab({
  user,
  profile,
  photoSrc,
  roleName,
  branchName,
  isTechnician,
  canReadAppointments,
  canReadSchedule,
  onEdit,
  canUpdateProfile,
  onOpenAppProfile,
}: UserOverviewTabProps) {
  const showAppointments = isTechnician && canReadAppointments
  const appointments = useStaffAppointments(user.id, showAppointments)
  const schedule = useStaffSchedule(user.id, canReadSchedule)

  const monthStart = dayjs().startOf('month')
  const monthRows = appointments.rows.filter((row) => !apptStart(row).isBefore(monthStart) && apptStart(row).isBefore(monthStart.add(1, 'month')))
  const upcoming = appointments.rows.filter(isUpcoming).sort((a, b) => apptStart(a).valueOf() - apptStart(b).valueOf())
  const next = upcoming[0]
  const weekShifts = schedule.shifts.filter((row) => dayjs(row.work_date).isBefore(dayjs().startOf('day').add(7, 'day'))).length
  const pendingLeaves = schedule.leaves.filter((row) => row.status === 'pending').length

  const stats: DetailStat[] = [
    ...(showAppointments ? [
      { label: 'Lịch sắp tới', value: appointments.isLoading ? '–' : upcoming.length.toLocaleString('vi-VN') },
      { label: 'Hoàn tất tháng này', value: appointments.isLoading ? '–' : monthRows.filter((row) => row.status === 'completed').length.toLocaleString('vi-VN'), tone: 'success' as const },
    ] : []),
    ...(canReadSchedule ? [
      { label: 'Ca làm 7 ngày tới', value: schedule.isLoading ? '–' : weekShifts.toLocaleString('vi-VN') },
      ...(!showAppointments ? [{ label: 'Đơn nghỉ chờ duyệt', value: schedule.isLoading ? '–' : pendingLeaves.toLocaleString('vi-VN'), tone: pendingLeaves ? 'pending' as const : undefined }] : []),
    ] : []),
  ]

  const nextLabel = next
    ? `Lịch kế tiếp: ${apptStart(next).format('HH:mm DD/MM')}${next.user ? ` với ${displayName(next.user)}` : ''}`
    : 'Chưa có lịch hẹn sắp tới'

  return (
    <div className="dm-stack">
      {showAppointments ? (
        <DetailHero
          caption={`Lịch hẹn tháng ${monthStart.format('MM/YYYY')}`}
          title={appointments.isLoading ? '—' : `${monthRows.length.toLocaleString('vi-VN')} lịch hẹn`}
          sub={appointments.isLoading ? 'Đang tải lịch hẹn…' : nextLabel}
          stats={stats}
        />
      ) : (
        <DetailHero
          caption={user.is_active === false ? 'Đã nghỉ việc' : 'Đang làm việc tại'}
          title={branchName || 'Toàn hệ thống'}
          sub={user.created_at ? `Tham gia từ ${formatDate(user.created_at)}` : undefined}
          stats={stats}
        />
      )}

      <div className="dm-overview">
        <div className="dm-stack">
          <DetailCard
            title="Thông tin tài khoản"
            extra={onEdit && (
              <button type="button" className="dm-link" onClick={onEdit}>
                <EditOutlined /> Chỉnh sửa
              </button>
            )}
          >
            <div className="dm-grid">
              <DetailField label="Họ và tên" value={user.full_name || user.zalo_name} emptyText="—" />
              <DetailField label="Vai trò" value={roleName} />
              <DetailField label="Điện thoại" value={user.phone && <a href={`tel:${user.phone}`}>{user.phone}</a>} emptyText="—" />
              <DetailField label="Email" value={user.email && <a href={`mailto:${user.email}`}>{user.email}</a>} emptyText="—" />
              <DetailField label="Cơ sở" value={branchName || 'Toàn hệ thống'} />
              <DetailField label="Ngày sinh" value={formatDate(user.birthday)} emptyText="—" />
              <DetailField label="Ngày tạo tài khoản" value={formatDate(user.created_at)} emptyText="—" />
              <DetailField
                label="Mã giới thiệu"
                value={user.ref_code && (
                  <Typography.Text className="dm-code" copyable={{ text: user.ref_code, tooltips: ['Sao chép mã', 'Đã sao chép'] }}>
                    {user.ref_code}
                  </Typography.Text>
                )}
                emptyText="—"
              />
              <DetailField wide label="Địa chỉ" value={user.address} emptyText="—" />
            </div>
            {user.note && <DetailNote title="Ghi chú">{user.note}</DetailNote>}
          </DetailCard>

          <DetailCard title="Tài khoản Zalo" extra={<DetailChip tone={user.zalo_id ? 'success' : 'neutral'}>{user.zalo_id ? 'Đã liên kết' : 'Chưa liên kết'}</DetailChip>}>
            <div className="ud-zalo">
              <UserAvatar src={user.zalo_avatar} name={user.zalo_name || user.email} size={48} />
              <div className="min-w-0">
                <div className="dm-value">{user.zalo_name || 'Chưa có tên Zalo'}</div>
                <div className="dm-label">
                  {user.zalo_id ? 'Đăng nhập Mini App bằng Zalo' : 'Nhân viên chưa đăng nhập Mini App bằng Zalo'}
                </div>
              </div>
            </div>
          </DetailCard>
        </div>

        <DetailCard
          title="Hồ sơ trên Mini App"
          extra={(
            <button type="button" className="dm-link" onClick={onOpenAppProfile}>
              {canUpdateProfile ? <><EditOutlined /> Chỉnh sửa</> : "Xem chi tiết"}
            </button>
          )}
        >
          <div className="dm-media">
            <figure className="ud-preview" aria-label="Xem trước thẻ chuyên viên trên Mini App">
              <div className="ud-preview-photo">
                {/* Mini App chỉ hiện ảnh hệ thống — không có thì icon, không lấy ảnh Zalo */}
                {photoSrc ? <img src={photoSrc} alt="" /> : <UserOutlined aria-hidden />}
                {profile?.show_in_app === false && <span className="ud-preview-hidden">Đang ẩn</span>}
              </div>
              <figcaption className="ud-preview-body">
                <span className="ud-preview-name">{profile?.display_name || user.zalo_name || user.email}</span>
                <span className="ud-preview-sub">{profile?.title || 'Chưa có chức danh'}</span>
                {profile?.expertise && <span className="ud-preview-sub ud-preview-expertise">{profile.expertise}</span>}
              </figcaption>
            </figure>
          </div>
          <div className="dm-grid">
            <DetailField label="Trạng thái" value={profile?.show_in_app === false ? 'Đã ẩn khỏi app' : 'Đang hiện trên app'} />
            <DetailField label="Thứ tự" value={String(profile?.sort_order ?? 0)} />
          </div>
          {profile?.bio && <DetailNote title="Giới thiệu">{profile.bio}</DetailNote>}
        </DetailCard>
      </div>
    </div>
  )
}
