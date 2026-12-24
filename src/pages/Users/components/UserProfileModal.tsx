import { useState } from 'react'
import { Button, Col, Form, Input, InputNumber, Row, Switch } from 'antd'
import type { FormInstance } from 'antd'
import { useAbility } from '@casl/react'
import { CalendarOutlined, ClockCircleOutlined, HomeOutlined, IdcardOutlined } from '@ant-design/icons'
import DetailModal, { DetailCard, DetailChip } from '@/components/base/DetailModal'
import { AvatarEditor } from '@/components/base/UserAvatar'
import { fileSrc } from '@/hooks/useFileUrl'
import { isTechnicianUser } from '@/utils/userRoles'
import type { StaffProfile } from '@/api/models/staffProfile'
import { profileFormValues, type UserRow } from './constants'
import UserOverviewTab from './UserOverviewTab'
import UserAppointmentsTab from './UserAppointmentsTab'
import UserScheduleTab from './UserScheduleTab'
import './user-detail.css'

type TabKey = 'overview' | 'app' | 'appointments' | 'schedule'

interface UserProfileModalProps {
  form: FormInstance
  open: boolean
  profileUser: UserRow | null
  branchName?: string
  canUpdate: boolean
  profileDetails: StaffProfile | undefined
  saving: boolean
  onCancel: () => void
  onOk: () => void
  /** Có quyền quản lý tài khoản → "Chỉnh sửa" ở thẻ Thông tin tài khoản (mở form tài khoản) */
  onEditAccount?: () => void
  /** Đổi / gỡ ảnh hệ thống — lưu ngay như hồ sơ khách hàng */
  onPhotoChange: (fileId: string | null) => Promise<void>
}

/** Chi tiết nhân sự: tài khoản + Zalo + hồ sơ hiển thị trên Mini App; KTV có thêm lịch hẹn phụ trách, lịch làm việc */
export default function UserProfileModal({
  form,
  open,
  profileUser,
  branchName,
  canUpdate,
  profileDetails,
  saving,
  onCancel,
  onOk,
  onEditAccount,
  onPhotoChange,
}: UserProfileModalProps) {
  const ability = useAbility()
  // Mở nhân viên khác → quay về tab Tổng quan
  const [tabState, setTabState] = useState<{ id?: string; tab: TabKey }>({ tab: 'overview' })
  // Ảnh vừa đổi hiển thị ngay, chờ tải lại hồ sơ (undefined = dùng ảnh từ hồ sơ)
  const [photoOverride, setPhotoOverride] = useState<{ id?: string; src: string | null }>()
  if (!profileUser) return null

  const user = profileUser
  const isTechnician = isTechnicianUser(user)
  const canReadAppointments = ability.can('READ' as never, 'APPOINTMENT' as never)
  const canReadSchedule = ability.can('READ' as never, 'SCHEDULE' as never)
  const role = user.user_roles?.[0]?.role
  const roleName = role?.role_name || 'Nhân viên'
  const systemPhoto = photoOverride?.id === user.id ? photoOverride.src : fileSrc((profileDetails as any)?.photo_file) ?? null
  const name = profileDetails?.display_name || user.zalo_name || user.email || 'Nhân viên'

  const tabs = [
    { key: 'overview' as const, label: 'Tổng quan', icon: <HomeOutlined /> },
    { key: 'app' as const, label: 'Hồ sơ trên app', icon: <IdcardOutlined /> },
    ...(isTechnician && canReadAppointments ? [{ key: 'appointments' as const, label: 'Lịch hẹn', icon: <CalendarOutlined /> }] : []),
    ...(canReadSchedule ? [{ key: 'schedule' as const, label: 'Lịch làm việc', icon: <ClockCircleOutlined /> }] : []),
  ]
  const requested = tabState.id === user.id ? tabState.tab : 'overview'
  const tab = tabs.some((item) => item.key === requested) ? requested : 'overview'
  const setTab = (next: TabKey) => setTabState({ id: user.id, tab: next })

  const changePhoto = async (fileId: string | null, src: string | null) => {
    await onPhotoChange(fileId)
    setPhotoOverride({ id: user.id, src })
  }

  return (
    <DetailModal<TabKey>
      open={open}
      onClose={() => { setTabState({ tab: 'overview' }); onCancel() }}
      navLabel="Mục hồ sơ nhân viên"
      width={1200}
      leading={(
        <AvatarEditor
          systemSrc={systemPhoto}
          zaloSrc={user.zalo_avatar}
          name={name}
          editable={canUpdate}
          onChange={changePhoto}
        />
      )}
      title={name}
      meta={(
        <>
          <DetailChip tone="primary">{roleName}</DetailChip>
          {user.is_active === false ? <DetailChip tone="neutral">Đã nghỉ việc</DetailChip> : <DetailChip tone="success">Đang làm</DetailChip>}
          {profileDetails?.title && <span className="ud-head-title">{profileDetails.title}</span>}
        </>
      )}
      tabs={tabs}
      activeTab={tab}
      onTabChange={setTab}
      footer={tab === 'app' && canUpdate ? (
        <>
          <Button onClick={() => { if (profileDetails) form.setFieldsValue(profileFormValues(profileDetails)); setTab('overview') }}>Hủy</Button>
          <Button type="primary" loading={saving} onClick={onOk}>Lưu hồ sơ</Button>
        </>
      ) : undefined}
    >
      {/* Form luôn gắn với modal để giữ giá trị khi chuyển tab; các ô chỉ hiện ở tab Hồ sơ trên app */}
      <Form form={form} layout="vertical" component={false}>
        {tab === 'overview' && (
          <UserOverviewTab
            user={user}
            profile={profileDetails}
            photoSrc={systemPhoto}
            roleName={roleName}
            branchName={branchName}
            isTechnician={isTechnician}
            canReadAppointments={canReadAppointments}
            canReadSchedule={canReadSchedule}
            onEdit={onEditAccount}
            canUpdateProfile={canUpdate}
            onOpenAppProfile={() => setTab('app')}
          />
        )}
        {tab === 'app' && (
          <DetailCard title="Hồ sơ hiển thị trên Mini App">
            <div className="dm-label ud-form-hint">
              Khách thấy các thông tin này ở mục Chuyên viên và khi chọn người thực hiện lúc đặt lịch. Ảnh đại diện đổi ở đầu hồ sơ.
            </div>
            <Form.Item
              name="display_name"
              label="Tên hiển thị trên app"
              rules={[{ required: true, whitespace: true, message: 'Nhập tên hiển thị' }]}
            >
              <Input disabled={!canUpdate} maxLength={255} placeholder="VD: KTV Minh" />
            </Form.Item>
            <Row gutter={12}>
              <Col xs={24} sm={12}>
                <Form.Item name="title" label="Chức danh">
                  <Input disabled={!canUpdate} maxLength={255} placeholder="VD: Chuyên viên da liễu" />
                </Form.Item>
              </Col>
              <Col xs={24} sm={12}>
                <Form.Item name="expertise" label="Chuyên môn chính">
                  <Input disabled={!canUpdate} maxLength={500} placeholder="VD: Trị mụn, trẻ hóa" />
                </Form.Item>
              </Col>
            </Row>
            <Form.Item name="bio" label="Giới thiệu tóm tắt">
              <Input.TextArea disabled={!canUpdate} rows={4} maxLength={2000} showCount={canUpdate} placeholder="Tiểu sử ngắn hiển thị trên Mini App" />
            </Form.Item>
            <Row gutter={12}>
              <Col xs={24} sm={12}>
                <Form.Item name="sort_order" label="Thứ tự sắp xếp" initialValue={0} extra="Số nhỏ hiện trước">
                  <InputNumber disabled={!canUpdate} min={0} className="w-full!" />
                </Form.Item>
              </Col>
              <Col xs={24} sm={12}>
                <Form.Item name="show_in_app" label="Hiển thị trên Mini App" valuePropName="checked" initialValue={true}>
                  <Switch disabled={!canUpdate} />
                </Form.Item>
              </Col>
            </Row>
          </DetailCard>
        )}
        {tab === 'appointments' && <UserAppointmentsTab key={user.id} staffId={user.id} />}
        {tab === 'schedule' && <UserScheduleTab key={user.id} staffId={user.id} />}
      </Form>
    </DetailModal>
  )
}
