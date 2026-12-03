export const EVENTS = [
  { key: 'APPT_REMINDER', label: 'Nhắc lịch hẹn', description: 'Gửi theo mốc nhắc lịch đã cấu hình.' },
  { key: 'BIRTHDAY', label: 'Chúc mừng sinh nhật', description: 'Gửi vào ngày sinh nhật của khách.' },
  { key: 'CONTENT_PUBLISHED', label: 'Nội dung mới', description: 'Gửi khi bài viết được xuất bản và chọn thông báo.' },
  { key: 'NEXT_SESSION_REMINDER', label: 'Nhắc buổi liệu trình tiếp theo', description: 'Nhắc khách trước ngày buổi điều trị đã lên lịch.' },
  { key: 'RANK_NEAR', label: 'Sắp đạt hạng', description: 'Gửi khi khách gần đạt điều kiện lên hạng.' },
  { key: 'RANK_UP', label: 'Khách được nâng hạng', description: 'Gửi khi khách được nâng hạng thành viên.' },
  { key: 'SESSION_THANKS', label: 'Cảm ơn sau buổi điều trị', description: 'Gửi sau khi buổi dịch vụ hoặc liệu trình hoàn tất.' },
  { key: 'WHEEL_RESULT', label: 'Kết quả vòng quay', description: 'Gửi kết quả lượt quay may mắn.' },
  { key: 'APPT_STATUS_CHANGED', label: 'Trạng thái lịch hẹn', description: 'Gửi khi lịch hẹn được duyệt, bị từ chối hoặc tự hủy do quá hạn duyệt.' },
  { key: 'TREATMENT_EXPIRING', label: 'Gói liệu trình sắp hết hạn', description: 'Nhắc khách trước khi gói liệu trình hết hạn (số ngày cấu hình trong Cài đặt hệ thống).' },
  { key: 'VOUCHER_ASSIGNED', label: 'Được tặng voucher', description: 'Gửi khi nhân viên gán voucher cho khách.' },
  { key: 'ORDER_STATUS_CHANGED', label: 'Trạng thái đơn hàng', description: 'Gửi khi đơn hàng được xác nhận, hoàn tất hoặc hủy.' },
  { key: 'WARRANTY_RESULT', label: 'Kết quả yêu cầu bảo hành', description: 'Gửi khi yêu cầu bảo hành được duyệt hoặc bị từ chối.' },
]

export const ADMIN_EVENTS = [
  { key: 'APPT_CANCELLED', label: 'Lịch hẹn bị hủy', description: 'Gửi admin, lễ tân và KTV phụ trách khi lịch hẹn bị hủy.' },
  { key: 'DAY_OFF_REQUESTED', label: 'KTV gửi đơn xin nghỉ', description: 'Gửi admin và lễ tân khi KTV gửi đơn nghỉ.' },
  { key: 'DAY_OFF_APPROVED', label: 'Đơn nghỉ được duyệt', description: 'Gửi KTV khi đơn nghỉ được duyệt.' },
  { key: 'DAY_OFF_REJECTED', label: 'Đơn nghỉ bị từ chối', description: 'Gửi KTV khi đơn nghỉ bị từ chối.' },
  { key: 'SUPPORT_QUESTION', label: 'Khách gửi câu hỏi hỗ trợ', description: 'Gửi admin và lễ tân khi khách đặt câu hỏi trên mini app.' },
  { key: 'APPT_CREATED', label: 'Khách đặt lịch mới', description: 'Gửi admin và lễ tân khi khách đặt lịch trên mini app.' },
  { key: 'APPT_ASSIGNED', label: 'Được phân công lịch hẹn', description: 'Gửi KTV khi được chọn hoặc phân công vào lịch hẹn.' },
  { key: 'APPT_RESCHEDULED', label: 'Khách đổi lịch hẹn', description: 'Gửi admin, lễ tân và KTV phụ trách khi khách đổi lịch.' },
  { key: 'ORDER_PLACED', label: 'Khách đặt đơn hàng', description: 'Gửi admin và lễ tân khi có đơn hàng mới.' },
  { key: 'WARRANTY_REQUESTED', label: 'Yêu cầu bảo hành mới', description: 'Gửi admin và lễ tân khi khách gửi yêu cầu bảo hành.' },
  { key: 'ACADEMY_REGISTERED', label: 'Đăng ký khóa học mới', description: 'Gửi admin và lễ tân khi khách đăng ký khóa học.' },
]

export const CHANNELS = [
  { key: 'app', label: 'Trong ứng dụng' },
  { key: 'email', label: 'Email' },
  { key: 'zalo', label: 'Zalo OA' },
] as const

export const VARIABLE_LABELS: Record<string, string> = {
  customer_name: 'Tên khách hàng',
  appt_date: 'Ngày hẹn',
  appt_time: 'Giờ hẹn',
  service_name: 'Dịch vụ / liệu trình',
  branch_name: 'Cơ sở',
  rank_name: 'Hạng thành viên',
  progress_percent: 'Mức độ đạt hạng',
  remaining_amount: 'Số tiền còn thiếu',
  session_date: 'Ngày điều trị',
  session_time: 'Giờ điều trị',
  staff_name: 'Kỹ thuật viên',
  prize_name: 'Quà nhận được',
  content_title: 'Tiêu đề nội dung',
  content_summary: 'Mô tả nội dung',
  cancelled_title: 'Tiêu đề hủy lịch (tự động)',
  off_date: 'Ngày nghỉ',
  reject_reason: 'Lý do từ chối',
  question: 'Nội dung câu hỏi',
  phone: 'Số điện thoại khách',
  phone_line: 'Dòng SĐT (tự động)',
  appt_status: 'Trạng thái lịch hẹn (tự động)',
  appt_note: 'Ghi chú / lý do (tự động)',
  warranty_status: 'Kết quả bảo hành (tự động)',
  warranty_note: 'Ghi chú / lý do (tự động)',
  package_name: 'Tên liệu trình / dịch vụ',
  expires_date: 'Ngày hết hạn',
  days_left: 'Số ngày còn lại',
  voucher_name: 'Tên voucher',
  order_code: 'Mã đơn hàng',
  order_status: 'Trạng thái đơn hàng',
  total_amount: 'Tổng tiền',
  old_time: 'Thời gian cũ',
  new_time: 'Thời gian mới',
  reason: 'Lý do / nội dung',
  course_name: 'Tên khóa học',
}

export const PREVIEW_VALUES: Record<string, string> = {
  customer_name: 'Nguyễn Minh Anh', appt_date: '05/11/2026', appt_time: '09:00', service_name: 'Peel da sinh học',
  branch_name: 'NewSky Vista®', rank_name: 'Vàng', progress_percent: '90', remaining_amount: '1.000.000 ₫',
  session_date: '05/11/2026', session_time: '09:00', staff_name: 'Nguyễn Minh Anh', prize_name: 'Giảm 50.000 ₫',
  content_title: 'Chăm sóc da mùa hanh khô', content_summary: 'Khám phá các bước chăm sóc da phù hợp trong mùa hanh khô.',
  cancelled_title: 'Khách hủy lịch hẹn', off_date: '05/11/2026', reject_reason: 'Lý do: Thiếu nhân sự',
  question: 'Cho mình hỏi về liệu trình peel da?',
  phone: '0901234567', phone_line: '\nSĐT: 0901234567',
  appt_status: 'chưa thể xác nhận', appt_note: 'Lý do: Khung giờ đã kín',
  warranty_status: 'chưa thể duyệt', warranty_note: 'Lý do: Quá thời hạn bảo hành',
  package_name: 'Liệu trình trẻ hóa da', expires_date: '05/12/2026', days_left: '7', voucher_name: 'Giảm 10% dịch vụ chăm sóc da',
  order_code: 'DH-0001', order_status: 'đã được xác nhận', total_amount: '1.500.000 ₫',
  old_time: '09:00 05/11/2026', new_time: '14:00 06/11/2026', reason: 'Da bị kích ứng sau liệu trình', course_name: 'Kỹ thuật viên spa cơ bản',
}

export function previewTemplate(text: string | null | undefined) {
  return String(text ?? '').replace(/\{\{\s*([a-zA-Z][a-zA-Z0-9_]*)\s*\}\}/g, (_match, key: string) => PREVIEW_VALUES[key] ?? `{{${key}}}`)
}

