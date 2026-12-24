import { useEffect } from 'react'
import dayjs, { type Dayjs } from 'dayjs'
import { useQueryClient } from '@tanstack/react-query'
import { Button, Card, DatePicker, Form, Input, Tag, Typography, message } from 'antd'
import { LockOutlined } from '@ant-design/icons'
import { AvatarEditor } from '@/components/base/UserAvatar'
import PageTitle from '@/components/base/PageTitle'
import { errorMessage, pickData } from '@/api/helpers'
import { getGetAuthMeQueryKey, usePutAuthMe } from '@/api/endpoints/users'
import { usePostAuthChangePassword } from '@/api/endpoints/auth'
import { useProfileStore, type AdminProfile } from '@/stores/profile-store'
import { fileSrc } from '@/hooks/useFileUrl'
import { isTechnicianUser } from '@/utils/userRoles'
import { roleTagColor } from '../Users/components/constants'
import './profile.css'

const MIN_PASSWORD_LENGTH = 8

type MyProfile = AdminProfile & {
  zalo_id?: string | null
  birthday?: string | null
  address?: string | null
  created_at?: string
  branch?: { id?: string; name?: string } | null
  photo_file?: { path?: string | null } | null
  display_name?: string | null
  title?: string | null
  expertise?: string | null
  bio?: string | null
  show_in_app?: boolean
}

interface InfoValues { full_name?: string; birthday?: Dayjs | null; address?: string }
const infoValues = (profile: MyProfile): InfoValues => ({
  full_name: profile.full_name ?? '',
  birthday: profile.birthday ? dayjs(profile.birthday) : null,
  address: profile.address ?? '',
})

interface PasswordValues { current_password: string; new_password: string; confirm_password: string }

function InfoRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="pf-row">
      <dt>{label}</dt>
      <dd>{children || <span className="pf-empty">—</span>}</dd>
    </div>
  )
}

/** Thông tin cá nhân của tài khoản đang đăng nhập — mở từ menu avatar góc phải header */
export default function Profile() {
  const queryClient = useQueryClient()
  const profile = useProfileStore((state) => state.profile) as MyProfile | null
  const setProfile = useProfileStore((state) => state.setProfile)
  const [infoForm] = Form.useForm<InfoValues>()
  const [passwordForm] = Form.useForm<PasswordValues>()
  const updateMutation = usePutAuthMe()
  const passwordMutation = usePostAuthChangePassword()

  useEffect(() => {
    if (!profile || infoForm.isFieldsTouched()) return
    infoForm.setFieldsValue(infoValues(profile))
  }, [profile, infoForm])

  if (!profile) return null

  const name = profile.full_name || profile.zalo_name || profile.email || 'Tài khoản'
  // Chỉ ảnh hệ thống; chưa có (hoặc lỗi tải) → icon người như header
  const roles = (profile.user_roles ?? []).map(({ role }) => role).filter(Boolean)
  const isTechnician = isTechnicianUser(profile)

  const saveInfo = async () => {
    const values = await infoForm.validateFields()
    try {
      const result = await updateMutation.mutateAsync({
        data: {
          full_name: values.full_name?.trim() || null,
          birthday: values.birthday ? values.birthday.format('YYYY-MM-DD') : null,
          address: values.address?.trim() || null,
        },
      })
      const fresh = pickData<MyProfile>(result)
      // Cập nhật ngay tên trên header; refetch /auth/me để đồng bộ phần còn lại
      if (fresh) setProfile(fresh)
      infoForm.resetFields()
      await queryClient.invalidateQueries({ queryKey: getGetAuthMeQueryKey() })
      message.success('Đã lưu thông tin cá nhân')
    } catch (err) {
      message.error(errorMessage(err))
    }
  }

  /** Ảnh đại diện lưu ngay khi chọn / gỡ — header cập nhật theo */
  const changePhoto = async (fileId: string | null) => {
    try {
      const fresh = pickData<MyProfile>(await updateMutation.mutateAsync({ data: { photo_file_id: fileId } }))
      if (fresh) setProfile(fresh)
      await queryClient.invalidateQueries({ queryKey: getGetAuthMeQueryKey() })
      message.success(fileId ? 'Đã đổi ảnh đại diện' : 'Đã gỡ ảnh đại diện')
    } catch (err) {
      message.error(errorMessage(err))
    }
  }

  const changePassword = async () => {
    const values = await passwordForm.validateFields()
    try {
      await passwordMutation.mutateAsync({ data: { current_password: values.current_password, new_password: values.new_password } })
      passwordForm.resetFields()
      message.success('Đã đổi mật khẩu. Lần đăng nhập sau dùng mật khẩu mới.')
    } catch (err) {
      message.error(errorMessage(err))
    }
  }

  return (
    <div className="pf-page">
      <PageTitle subtitle="Xem tài khoản của bạn, cập nhật thông tin cá nhân và mật khẩu">Thông tin cá nhân</PageTitle>

      <div className="pf-layout">
        <Card className="pf-identity">
          <div className="pf-identity-head">
            {/* Không truyền name / ảnh Zalo → chưa có ảnh hệ thống thì hiện icon người như header */}
            <AvatarEditor systemSrc={fileSrc(profile.photo_file)} size={88} onChange={changePhoto} />
            <Typography.Title level={4} className="pf-name">{name}</Typography.Title>
            <div className="pf-tags">
              {roles.length
                ? roles.map((role) => <Tag key={role?.code || role?.role_name} color={roleTagColor(role?.code)}>{role?.role_name}</Tag>)
                : <Tag>Nhân viên</Tag>}
              {profile.is_active === false ? <Tag>Đã nghỉ việc</Tag> : <Tag color="green">Đang làm</Tag>}
            </div>
          </div>
          <dl className="pf-list">
            <InfoRow label="Email">{profile.email}</InfoRow>
            <InfoRow label="Điện thoại">{profile.phone}</InfoRow>
            <InfoRow label="Cơ sở">{profile.branch?.name || (profile.branch_id ? undefined : 'Toàn hệ thống')}</InfoRow>
            <InfoRow label="Tài khoản Zalo">{profile.zalo_id ? `Đã liên kết${profile.zalo_name ? ` (${profile.zalo_name})` : ''}` : 'Chưa liên kết'}</InfoRow>
            <InfoRow label="Ngày tạo">{profile.created_at ? dayjs(profile.created_at).format('DD/MM/YYYY') : undefined}</InfoRow>
          </dl>
          <Typography.Paragraph type="secondary" className="pf-footnote">
            Email, số điện thoại, vai trò và cơ sở do quản trị viên thay đổi. Liên hệ quản trị viên nếu thông tin chưa đúng.
          </Typography.Paragraph>
        </Card>

        <div className="pf-stack">
          <Card title="Thông tin cá nhân">
            <Form form={infoForm} layout="vertical" requiredMark={false}>
              <div className="pf-grid">
                <Form.Item name="full_name" label="Họ và tên" rules={[{ max: 255, message: 'Tối đa 255 ký tự' }]}>
                  <Input placeholder="VD: Nguyễn Thu Hà" autoComplete="name" />
                </Form.Item>
                <Form.Item name="birthday" label="Ngày sinh">
                  <DatePicker
                    className="w-full!"
                    format="DD/MM/YYYY"
                    placeholder="Chọn ngày sinh"
                    disabledDate={(current) => !!current && current.isAfter(dayjs(), 'day')}
                  />
                </Form.Item>
              </div>
              <Form.Item name="address" label="Địa chỉ" rules={[{ max: 500, message: 'Tối đa 500 ký tự' }]}>
                <Input placeholder="Số nhà, đường, phường/xã, tỉnh/thành" autoComplete="street-address" />
              </Form.Item>
              <Form.Item shouldUpdate noStyle>
                {() => (
                  <div className="pf-actions">
                    <Button disabled={!infoForm.isFieldsTouched()} onClick={() => { infoForm.resetFields(); infoForm.setFieldsValue(infoValues(profile)) }}>
                      Hủy thay đổi
                    </Button>
                    <Button type="primary" loading={updateMutation.isPending} disabled={!infoForm.isFieldsTouched()} onClick={() => void saveInfo()}>
                      Lưu thông tin
                    </Button>
                  </div>
                )}
              </Form.Item>
            </Form>
          </Card>

          <Card title="Đổi mật khẩu">
            <Form form={passwordForm} layout="vertical" requiredMark={false}>
              <Form.Item name="current_password" label="Mật khẩu hiện tại" rules={[{ required: true, message: 'Nhập mật khẩu hiện tại' }]}>
                <Input.Password prefix={<LockOutlined />} autoComplete="current-password" />
              </Form.Item>
              <div className="pf-grid">
                <Form.Item
                  name="new_password"
                  label="Mật khẩu mới"
                  extra={`Tối thiểu ${MIN_PASSWORD_LENGTH} ký tự`}
                  rules={[
                    { required: true, message: 'Nhập mật khẩu mới' },
                    { min: MIN_PASSWORD_LENGTH, message: `Mật khẩu mới cần tối thiểu ${MIN_PASSWORD_LENGTH} ký tự` },
                    ({ getFieldValue }) => ({
                      validator: async (_, value) => {
                        if (value && value === getFieldValue('current_password')) throw new Error('Mật khẩu mới phải khác mật khẩu hiện tại')
                      },
                    }),
                  ]}
                >
                  <Input.Password autoComplete="new-password" />
                </Form.Item>
                <Form.Item
                  name="confirm_password"
                  label="Nhập lại mật khẩu mới"
                  dependencies={['new_password']}
                  rules={[
                    { required: true, message: 'Nhập lại mật khẩu mới' },
                    ({ getFieldValue }) => ({
                      validator: async (_, value) => {
                        if (value && value !== getFieldValue('new_password')) throw new Error('Mật khẩu nhập lại không khớp')
                      },
                    }),
                  ]}
                >
                  <Input.Password autoComplete="new-password" />
                </Form.Item>
              </div>
              <div className="pf-actions">
                <Button type="primary" loading={passwordMutation.isPending} onClick={() => void changePassword()}>Đổi mật khẩu</Button>
              </div>
            </Form>
          </Card>

          {isTechnician && (
            <Card title="Hồ sơ trên Mini App" extra={<Tag color={profile.show_in_app === false ? 'default' : 'green'}>{profile.show_in_app === false ? 'Đã ẩn' : 'Đang hiện'}</Tag>}>
              <dl className="pf-list pf-list-grid">
                <InfoRow label="Tên hiển thị">{profile.display_name}</InfoRow>
                <InfoRow label="Chức danh">{profile.title}</InfoRow>
                <InfoRow label="Chuyên môn">{profile.expertise}</InfoRow>
                <InfoRow label="Giới thiệu">{profile.bio}</InfoRow>
              </dl>
              <Typography.Paragraph type="secondary" className="pf-footnote">
                Khách thấy các thông tin này khi chọn chuyên viên trên Mini App. Quản trị viên cập nhật ở trang Quản lý nhân sự.
              </Typography.Paragraph>
            </Card>
          )}
        </div>
      </div>
    </div>
  )
}
