import { useState } from 'react'
import { Button, Segmented } from 'antd'
import { CalendarOutlined, RightOutlined } from '@ant-design/icons'
import { useNavigate } from 'react-router-dom'
import { errorMessage } from '@/api/helpers'
import ListPagination from '@/components/base/ListPagination'
import { DetailCard, DetailChip, DetailEmpty, DetailLoading } from '@/components/base/DetailModal'
import { displayName } from '@/utils/displayName'
import { paginateRows } from '@/utils/listTable'
import { APPOINTMENT_STATUS, apptStart, isUpcoming, useStaffAppointments } from './staffActivity'

type Scope = 'upcoming' | 'all'
const PAGE_SIZE = 8

/** Lịch hẹn được gán cho KTV — sắp tới (gần nhất trước) hoặc toàn bộ (mới nhất trước) */
export default function UserAppointmentsTab({ staffId }: { staffId: string }) {
  const navigate = useNavigate()
  const { rows, isLoading, error, refetch } = useStaffAppointments(staffId, true)
  const [scope, setScope] = useState<Scope>('upcoming')
  const [page, setPage] = useState(1)

  if (isLoading) return <DetailLoading label="Đang tải lịch hẹn" />
  if (error) return <DetailEmpty icon={<CalendarOutlined />} title="Không tải được lịch hẹn" description={errorMessage(error)} action={<Button onClick={() => void refetch()}>Thử lại</Button>} />
  if (!rows.length) return <DetailEmpty icon={<CalendarOutlined />} title="Chưa có lịch hẹn nào được gán cho nhân viên này" />

  const upcoming = rows.filter(isUpcoming).sort((a, b) => apptStart(a).valueOf() - apptStart(b).valueOf())
  const visible = scope === 'upcoming' ? upcoming : [...rows].sort((a, b) => apptStart(b).valueOf() - apptStart(a).valueOf())

  return (
    <DetailCard
      title="Lịch hẹn phụ trách"
      extra={(
        <Segmented<Scope>
          size="small"
          value={scope}
          onChange={(next) => { setScope(next); setPage(1) }}
          options={[
            { value: 'upcoming', label: `Sắp tới (${upcoming.length})` },
            { value: 'all', label: `Tất cả (${rows.length})` },
          ]}
        />
      )}
    >
      {!visible.length ? (
        <div className="dm-label">Không có lịch hẹn sắp tới.</div>
      ) : (
        <div className="dm-list">
          {paginateRows(visible, page, PAGE_SIZE).map((row) => {
            const status = APPOINTMENT_STATUS[row.status?.toLowerCase() ?? '']
            return (
              <button
                key={row.id}
                type="button"
                className="dm-list-item dm-list-link"
                aria-label={`Mở chi tiết lịch hẹn ${row.service?.title || ''}`.trim()}
                onClick={() => navigate(`/appointments?appointment_id=${encodeURIComponent(row.id)}&detail=1`)}
              >
                <div className="dm-list-main">
                  <div className="dm-value">{row.user ? displayName(row.user) : 'Khách hàng'}</div>
                  <div className="dm-label">
                    {[apptStart(row).format(row.start_time ? 'DD/MM/YYYY HH:mm' : 'DD/MM/YYYY'), row.service?.title, row.note].filter(Boolean).join(' · ')}
                  </div>
                </div>
                <DetailChip tone={status?.tone ?? 'neutral'}>{status?.label ?? row.status ?? '—'}</DetailChip>
                <RightOutlined className="dm-list-chevron" />
              </button>
            )
          })}
        </div>
      )}
      <ListPagination page={page} limit={PAGE_SIZE} total={visible.length} onChange={setPage} noun="lịch hẹn" />
    </DetailCard>
  )
}
