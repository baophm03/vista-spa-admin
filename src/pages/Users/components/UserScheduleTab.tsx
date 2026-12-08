import dayjs from 'dayjs'
import { Button } from 'antd'
import { ClockCircleOutlined } from '@ant-design/icons'
import { useNavigate } from 'react-router-dom'
import { errorMessage } from '@/api/helpers'
import { DetailCard, DetailChip, DetailEmpty, DetailLoading } from '@/components/base/DetailModal'
import { LEAVE_STATUS, SCHEDULE_DAYS, shiftLabel, useStaffSchedule, type StaffLeave } from './staffActivity'

const WEEKDAYS = ['Chủ nhật', 'Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7']
const dayKey = (value: string) => String(value).slice(0, 10)

/** Ca làm SCHEDULE_DAYS ngày tới (đánh dấu ca trùng đơn nghỉ) + các đơn xin nghỉ gần đây */
export default function UserScheduleTab({ staffId }: { staffId: string }) {
  const navigate = useNavigate()
  const { shifts, leaves, isLoading, error, refetch } = useStaffSchedule(staffId, true)

  if (isLoading) return <DetailLoading label="Đang tải lịch làm việc" />
  if (error) return <DetailEmpty icon={<ClockCircleOutlined />} title="Không tải được lịch làm việc" description={errorMessage(error)} action={<Button onClick={refetch}>Thử lại</Button>} />

  const today = dayjs().startOf('day')
  const activeLeaves = leaves.filter((leave) => leave.status === 'pending' || leave.status === 'approved')
  const leaveFor = (date: string, templateId?: string): StaffLeave | undefined =>
    activeLeaves.find((leave) => dayKey(leave.off_date) === date && (!leave.shift_template_id || leave.shift_template_id === templateId))
  const days = Array.from({ length: SCHEDULE_DAYS }, (_, index) => today.add(index, 'day'))
    .map((date) => {
      const key = date.format('YYYY-MM-DD')
      const dayShifts = shifts
        .filter((row) => dayKey(row.work_date) === key)
        .sort((a, b) => String(a.shift_template?.start_time).localeCompare(String(b.shift_template?.start_time)))
      return { date, key, dayShifts, dayLeave: leaveFor(key) }
    })
    .filter(({ dayShifts, dayLeave }) => dayShifts.length || dayLeave)
  const sortedLeaves = [...leaves].sort((a, b) => dayKey(b.off_date).localeCompare(dayKey(a.off_date)))

  return (
    <div className="dm-stack">
      <DetailCard
        title={`Ca làm ${SCHEDULE_DAYS} ngày tới`}
        extra={<button type="button" className="dm-link" onClick={() => navigate('/schedule')}>Mở lịch làm việc</button>}
      >
        {!days.length ? (
          <div className="dm-label">Chưa đăng ký ca làm nào trong {SCHEDULE_DAYS} ngày tới.</div>
        ) : (
          <div className="dm-list">
            {days.map(({ date, key, dayShifts, dayLeave }) => (
              <div key={key} className="dm-list-item ud-day">
                <div className="dm-list-main">
                  <div className="dm-value">
                    {date.isSame(today, 'day') ? 'Hôm nay' : WEEKDAYS[date.day()]}, {date.format('DD/MM')}
                  </div>
                  {dayLeave?.reason && <div className="dm-label">Lý do nghỉ: {dayLeave.reason}</div>}
                </div>
                <div className="ud-shifts">
                  {dayShifts.map((row) => {
                    const leave = leaveFor(key, row.shift_template_id)
                    return (
                      <DetailChip key={row.id} tone={leave ? (leave.status === 'approved' ? 'neutral' : 'pending') : 'primary'}>
                        {shiftLabel(row.shift_template)}{leave ? (leave.status === 'approved' ? ' (nghỉ)' : ' (xin nghỉ)') : ''}
                      </DetailChip>
                    )
                  })}
                  {!dayShifts.length && dayLeave && <DetailChip tone="neutral">Nghỉ cả ngày</DetailChip>}
                </div>
              </div>
            ))}
          </div>
        )}
      </DetailCard>

      <DetailCard title="Đơn xin nghỉ" extra={<span className="dm-extra">{leaves.length} đơn</span>}>
        {!sortedLeaves.length ? (
          <div className="dm-label">Không có đơn xin nghỉ trong 30 ngày qua và 60 ngày tới.</div>
        ) : (
          <div className="dm-list">
            {sortedLeaves.map((leave) => {
              const status = LEAVE_STATUS[leave.status ?? '']
              return (
                <div key={leave.id} className="dm-list-item">
                  <div className="dm-list-main">
                    <div className="dm-value">
                      {dayjs(leave.off_date).format('DD/MM/YYYY')} · {leave.shift_template_id ? shiftLabel(leave.shift_template) : 'Cả ngày'}
                    </div>
                    <div className="dm-label">{leave.status === 'rejected' && leave.reject_reason ? `Từ chối: ${leave.reject_reason}` : leave.reason || 'Không ghi lý do'}</div>
                  </div>
                  <DetailChip tone={status?.tone ?? 'neutral'}>{status?.label ?? leave.status ?? '—'}</DetailChip>
                </div>
              )
            })}
          </div>
        )}
      </DetailCard>
    </div>
  )
}
