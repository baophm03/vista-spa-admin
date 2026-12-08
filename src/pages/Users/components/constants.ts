import type { StaffProfile } from '@/api/models/staffProfile'

export interface UserRow {
  id: string
  zalo_name?: string
  /** Ảnh Zalo lưu khi nhân viên cấp quyền trên Mini App */
  zalo_avatar?: string | null
  /** Zalo ID — có khi nhân viên đã đăng nhập Mini App bằng Zalo */
  zalo_id?: string | null
  full_name?: string | null
  email?: string
  phone?: string
  birthday?: string | null
  address?: string | null
  ref_code?: string | null
  note?: string | null
  created_at?: string
  branch_id?: string | null
  is_active?: boolean
  is_admin?: boolean
  is_super_admin?: boolean
  user_roles?: { role_id?: string; role?: { role_name?: string; code?: string | null } }[]
}

/** Nhận diện vai trò Admin (có thể là Admin cơ sở hoặc toàn hệ thống). */
export function isAdminRole(code?: string | null): boolean {
  return String(code || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase() === 'admin'
}

/** Vai trò thuộc trang quản lý nhân sự (loại trừ Khách hàng — customer chỉ được gán tự động). */
export function isUserRole(code?: string | null): boolean {
  return String(code || '').trim().toLowerCase() !== 'customer'
}

/** Màu badge vai trò: KTV/chuyên viên (staff) — xanh, lễ tân (rec) — cam, admin — đỏ, còn lại — tím. */
export function roleTagColor(code?: string | null): string {
  const normalized = String(code || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase()
  if (normalized === 'staff') return 'green'
  if (normalized === 'rec') return 'orange'
  if (normalized === 'admin') return 'red'
  return 'purple'
}

/** Giá trị form "Hồ sơ trên app" từ hồ sơ đã lưu (dùng khi mở hồ sơ và khi bấm Hủy) */
export function profileFormValues(profile: StaffProfile) {
  return {
    display_name: profile.display_name,
    title: profile.title ?? '',
    expertise: profile.expertise ?? '',
    bio: profile.bio ?? '',
    sort_order: profile.sort_order ?? 0,
    show_in_app: profile.show_in_app !== false,
  }
}
