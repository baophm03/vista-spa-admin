import { Alert } from 'antd'
import { errorMessage } from '@/api/helpers'

/** Thông báo thiếu quyền (403) hiển thị ngay tại vùng dữ liệu, thay cho lỗi "Không tải được ..." chung chung. */
export default function ForbiddenNotice({ error, className }: { error: unknown; className?: string }) {
  return <Alert className={className} type="warning" showIcon title="Bạn chưa được cấp quyền xem mục này" description={errorMessage(error)} />
}
