import dayjs from 'dayjs'
import { pickData } from '@/api/helpers'
import { useGetAppointmentsAdmin } from '@/api/endpoints/appointments'
import { useGetStaffDaysOffAdmin, useGetStaffScheduleDatesAdmin } from '@/api/endpoints/staff'
import type { Appointment } from '@/api/models/appointment'
import type { StaffDayOff } from '@/api/models/staffDayOff'
import type { StaffScheduleDate } from '@/api/models/staffScheduleDate'
import type { ShiftTemplate } from '@/api/models/shiftTemplate'
import type { ChipTone } from '@/components/base/DetailModal'

export type StaffAppointment = Appointment & {
  service?: { title?: string } | null
  user?: { full_name?: string | null; zalo_name?: string | null; phone?: string | null } | null
}
export type StaffShift = StaffScheduleDate & { shift_template?: ShiftTemplate | null }
export type StaffLeave = StaffDayOff & { shift_template?: ShiftTemplate | null }

export const APPOINTMENT_STATUS: Record<string, { label: string; tone: ChipTone }> = {
  pending: { label: 'Chờ duyệt', tone: 'pending' },
  approved: { label: 'Đã duyệt', tone: 'primary' },
  in_progress: { label: 'Đang thực hiện', tone: 'primary' },
  completed: { label: 'Hoàn tất', tone: 'success' },
  cancelled: { label: 'Đã hủy', tone: 'neutral' },
  rejected: { label: 'Từ chối', tone: 'danger' },
}

export const LEAVE_STATUS: Record<string, { label: string; tone: ChipTone }> = {
  pending: { label: 'Chờ duyệt', tone: 'pending' },
  approved: { label: 'Đã duyệt', tone: 'success' },
  rejected: { label: 'Từ chối', tone: 'danger' },
}

/** Số ngày lịch làm việc hiển thị trong hồ sơ, tính từ hôm nay */
export const SCHEDULE_DAYS = 14

export const apptStart = (row: StaffAppointment) => dayjs(`${String(row.appt_date).slice(0, 10)} ${row.start_time?.slice(0, 5) || '00:00'}`)
export const isUpcoming = (row: StaffAppointment) =>
  ['pending', 'approved', 'in_progress'].includes(row.status ?? '') && !apptStart(row).isBefore(dayjs().startOf('day'))
export const shiftLabel = (template?: ShiftTemplate | null) =>
  template ? `${template.name} ${template.start_time.slice(0, 5)}–${template.end_time.slice(0, 5)}` : 'Ca làm'

/** Lịch hẹn được gán cho KTV (dùng chung cho Tổng quan và tab Lịch hẹn — cùng query key nên chỉ tải 1 lần) */
export function useStaffAppointments(staffId: string, enabled: boolean) {
  const query = useGetAppointmentsAdmin({ staff_id: staffId, page: 1, limit: 200 }, { query: { enabled } })
  const rows = (pickData<StaffAppointment[]>(query.data) ?? []) as StaffAppointment[]
  return { ...query, rows: Array.isArray(rows) ? rows : [] }
}

/** Ca làm trong SCHEDULE_DAYS ngày tới + đơn nghỉ quanh hiện tại */
export function useStaffSchedule(staffId: string, enabled: boolean) {
  const today = dayjs().startOf('day')
  const shiftsQuery = useGetStaffScheduleDatesAdmin(
    { staff_id: staffId, from_date: today.format('YYYY-MM-DD'), to_date: today.add(SCHEDULE_DAYS - 1, 'day').format('YYYY-MM-DD') },
    { query: { enabled } },
  )
  const leavesQuery = useGetStaffDaysOffAdmin(
    { staff_id: staffId, from_date: today.subtract(30, 'day').format('YYYY-MM-DD'), to_date: today.add(60, 'day').format('YYYY-MM-DD') },
    { query: { enabled } },
  )
  const shifts = (pickData<StaffShift[]>(shiftsQuery.data) ?? []) as StaffShift[]
  const leaves = (pickData<StaffLeave[]>(leavesQuery.data) ?? []) as StaffLeave[]
  return {
    shifts: (Array.isArray(shifts) ? shifts : []).filter((row) => row.is_active !== false && row.staff_id === staffId),
    leaves: (Array.isArray(leaves) ? leaves : []).filter((row) => row.staff_id === staffId),
    isLoading: shiftsQuery.isLoading || leavesQuery.isLoading,
    error: shiftsQuery.error || leavesQuery.error,
    refetch: () => { void shiftsQuery.refetch(); void leavesQuery.refetch() },
  }
}
