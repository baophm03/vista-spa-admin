export interface RoleRow {
  id: string
  role_name: string
  code?: string | null
  description?: string | null
  [k: string]: unknown
}

export interface PermRow {
  id: string
  key: string
  module: string
  action: string
  description?: string
}

export const SYSTEM_ROLES = ['Admin']

/** Nhãn tiếng Việt cho module quyền. */
export const MODULE_LABELS: Record<string, string> = {
  academy: 'Học viện',
  academy_course: 'Khóa học đào tạo',
  academy_registration: 'Đăng ký học viên',
  access_log: 'Nhật ký truy cập',
  appointment: 'Lịch hẹn',
  branch: 'Cơ sở',
  card_rank: 'Hạng thẻ',
  commission: 'Hoa hồng',
  content: 'Nội dung ứng dụng',
  customer: 'Khách hàng',
  custom_field: 'Trường tùy chỉnh',
  day_off: 'Ngày nghỉ',
  discount: 'Giảm giá & ưu đãi',
  favorite: 'Yêu thích',
  file: 'Tệp & hình ảnh',
  health_metric: 'Chỉ số sức khỏe',
  health_record: 'Sổ sức khỏe',
  import: 'Nhập dữ liệu',
  integration: 'Tích hợp dịch vụ',
  invoice: 'Hóa đơn',
  lookup: 'Danh mục chọn',
  membership: 'Hội viên & điểm',
  membership_transaction: 'Lịch sử điểm',
  notification: 'Thông báo',
  notification_template: 'Mẫu thông báo',
  package_type: 'Loại gói liệu trình',
  page_config: 'Cấu hình trang',
  payment: 'Thanh toán',
  permission: 'Phân quyền',
  policy: 'Chính sách & FAQ',
  product: 'Sản phẩm',
  product_category: 'Danh mục sản phẩm',
  product_order: 'Đơn hàng sản phẩm',
  referral: 'Giới thiệu khách',
  report: 'Báo cáo',
  reward: 'Quà đổi điểm',
  reward_redemption: 'Lượt đổi quà',
  role: 'Vai trò',
  schedule: 'Lịch làm việc',
  screening: 'Sàng lọc sức khỏe',
  service: 'Dịch vụ',
  session: 'Buổi điều trị',
  setting: 'Cấu hình hệ thống',
  shift_template: 'Ca làm việc',
  staff: 'Nhân sự',
  staff_profile: 'Hồ sơ nhân sự',
  support: 'Hỗ trợ & liên hệ',
  support_question: 'Câu hỏi hỗ trợ',
  system_audit: 'Nhật ký hệ thống',
  treatment: 'Liệu trình khách hàng',
  treatment_package: 'Gói liệu trình',
  treatment_session: 'Buổi điều trị',
  user: 'Người dùng',
  voucher: 'Voucher',
  warranty_claim: 'Bảo hành liệu trình',
  wheel: 'Vòng quay may mắn',
}

/** Nhãn tiếng Việt cho action; vài cặp (module, action) cần nhãn riêng. */
export const ACTION_LABELS: Record<string, string> = {
  create: 'Thêm mới',
  read: 'Xem',
  update: 'Sửa',
  delete: 'Xóa',
  approve: 'Duyệt',
  start: 'Bắt đầu',
  done: 'Kết thúc buổi',
  complete: 'Hoàn tất buổi',
  export: 'Xuất dữ liệu',
  all: 'Toàn bộ cơ sở',
  manage: 'Quản lý',
  points_adjust: 'Điều chỉnh điểm',
  rank_override: 'Gán hạng',
  recalculate: 'Tính lại hạng',
  redeem_admin: 'Đổi hộ khách',
  spin_admin: 'Quản lý lượt quay',
  revenue: 'Doanh thu',
  debt: 'Công nợ',
  customer: 'Khách hàng',
  rank: 'Hạng thẻ',
  appointment: 'Lịch hẹn',
  session: 'Buổi điều trị',
  commission: 'Hoa hồng',
  adjust: 'Điều chỉnh gói',
  convert: 'Chuyển buổi tặng',
}

export const ACTION_OVERRIDES: Record<string, string> = {
  'report.customer.read': 'Khách mới',
  'report.read': 'Báo cáo tổng hợp',
  'report.rank.read': 'Cơ cấu hạng thẻ',
  'report.session.read': 'Buổi đã sử dụng',
}

const readableToken = (value: string) =>
  value
    .replaceAll('_', ' ')
    .replaceAll('.', ' ')
    .replace(/\b\w/g, (character) => character.toLocaleUpperCase('vi-VN'))

export const moduleLabel = (module: string) =>
  MODULE_LABELS[module.trim().toLowerCase()] ?? readableToken(module)

export const actionLabel = (permission: PermRow) =>
  permission.description?.trim() ||
  ACTION_OVERRIDES[permission.key.toLowerCase()] ||
  ACTION_LABELS[permission.action.toLowerCase()] ||
  readableToken(permission.action)
