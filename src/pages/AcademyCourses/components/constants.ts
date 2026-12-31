import type { Dayjs } from 'dayjs'
import type { AcademyCourse } from '@/api/models/academyCourse'

export type CourseFormValues = Omit<AcademyCourse, 'id' | 'created_at' | 'updated_at' | 'custom_fields' | 'start_date' | 'end_date' | 'level'> & {
  level: string
  start_date?: Dayjs | null
  end_date?: Dayjs | null
  cover_file_id?: string | null
  custom_fields?: Record<string, unknown>
}

export const CATEGORY_OPTIONS = [
  { value: 'SKINCARE', label: 'Chăm sóc da' },
  { value: 'ACNE', label: 'Điều trị mụn' },
  { value: 'MELASMA', label: 'Điều trị nám' },
  { value: 'SCAR', label: 'Điều trị sẹo' },
  { value: 'OTHER', label: 'Khác' },
]

export const LEVEL_OPTIONS = [
  { value: 'BASIC', label: 'Cơ bản' },
  { value: 'ADVANCED', label: 'Nâng cao' },
]

export const LEGACY_LEVEL_LABELS: Record<string, string> = {
  BASIC: 'Cơ bản',
  ADVANCED: 'Nâng cao',
}

export function formatCourseLevel(value?: string | null): string {
  if (!value) return '—'
  return LEGACY_LEVEL_LABELS[value] ?? value
}

export function buildCourseLevelOptions(configured: unknown, currentValue?: string | null): { value: string; label: string }[] {
  const levels = Array.isArray(configured)
    ? [...new Set(configured.map((item) => String(item ?? '').trim()).filter(Boolean))]
    : []
  const list = levels.length ? levels : ['Cơ bản', 'Nâng cao']
  const options = list.map((label) => ({ value: label, label }))
  if (currentValue) {
    const mapped = LEGACY_LEVEL_LABELS[currentValue] ?? currentValue
    if (!options.some((item) => item.value === currentValue) && !options.some((item) => item.value === mapped)) {
      options.push({ value: currentValue, label: mapped })
    }
  }
  return options
}
