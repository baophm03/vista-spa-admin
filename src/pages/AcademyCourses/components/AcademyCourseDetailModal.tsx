import { Button, Descriptions, Image, Modal, Tag } from 'antd'
import { fileSrc } from '@/hooks/useFileUrl'
import type { AcademyCourse } from '@/api/models/academyCourse'
import type { Branch } from '@/api/models/branch'
import type { CustomFieldDefWithOptions } from '@/components/CustomFieldFormItems'
import { formatCourseLevel } from './constants'

export default function AcademyCourseDetailModal({ detail, branches, courseFields, categoryOptions, levelOptions, formatMoney, onClose }: {
  detail: AcademyCourse | null
  branches: Branch[]
  courseFields: CustomFieldDefWithOptions[]
  categoryOptions: { value: string; label: string }[]
  levelOptions?: { value: string; label: string }[]
  formatMoney: (v?: number | null) => string
  onClose: () => void
}) {
  const resolveLevel = (value?: string | null) =>
    levelOptions?.find((item) => item.value === value)?.label ?? formatCourseLevel(value)
  return (
    <Modal
      title="Chi tiết khóa học"
      open={!!detail}
      onCancel={onClose}
      footer={<Button onClick={onClose}>Đóng</Button>}
      width={720}
    >
      {detail && (
        <Descriptions bordered size="small" column={1} style={{ marginTop: 12 }}>
          <Descriptions.Item label="Ảnh bìa">
            {fileSrc((detail as { cover_file?: { path?: string } }).cover_file)
              ? <Image src={fileSrc((detail as { cover_file?: { path?: string } }).cover_file) ?? undefined} alt="Ảnh bìa" width={160} style={{ borderRadius: 6, objectFit: 'cover' }} />
              : '—'}
          </Descriptions.Item>
          <Descriptions.Item label="Mã khóa">{detail.code}</Descriptions.Item>
          <Descriptions.Item label="Tên khóa học">{detail.name}</Descriptions.Item>
          <Descriptions.Item label="Danh mục">{categoryOptions.find((item) => item.value === detail.category)?.label ?? detail.category}</Descriptions.Item>
          <Descriptions.Item label="Trình độ">{resolveLevel(detail.level)}</Descriptions.Item>
          <Descriptions.Item label="Cơ sở">{detail.branch_id ? branches.find((branch) => branch.id === detail.branch_id)?.name ?? '—' : 'Tất cả cơ sở'}</Descriptions.Item>
          <Descriptions.Item label="Học phí tham khảo">{formatMoney(detail.tuition)}</Descriptions.Item>
          <Descriptions.Item label="Thời lượng">{detail.duration_hours ? `${detail.duration_hours} giờ` : '—'}</Descriptions.Item>
          <Descriptions.Item label="Mô tả">{detail.description || '—'}</Descriptions.Item>
          <Descriptions.Item label="Trạng thái"><Tag color={detail.is_active ? 'green' : 'default'}>{detail.is_active ? 'Đang mở' : 'Đã ẩn'}</Tag></Descriptions.Item>
          {Object.entries(detail.custom_fields ?? {}).map(([key, value]) => {
            const field = courseFields.find((item) => item.key === key)
            if (value === undefined || value === null || value === '') return null
            const text = Array.isArray(value)
              ? value.map(String).join(', ')
              : typeof value === 'boolean'
                ? value ? 'Có' : 'Không'
                : typeof value === 'object'
                  ? JSON.stringify(value)
                  : String(value)
            return <Descriptions.Item key={key} label={field?.label ?? key}>{text}</Descriptions.Item>
          })}
        </Descriptions>
      )}
    </Modal>
  )
}
