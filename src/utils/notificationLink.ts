import { useCallback, useEffect, useRef } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { canAccessPage, getProfileRoleNames } from '@/layouts/sidebarMenu'
import { useProfileStore } from '@/stores/profile-store'

export const NOTIFICATIONS_PATH = '/notifications'

/**
 * Mở link đích của thông báo nội bộ: URL ngoài → tab mới; đường dẫn admin → chỉ chuyển tới
 * khi người dùng có quyền vào trang đó, ngược lại (hoặc không có link) → trang Thông báo chung.
 */
export function useOpenNotificationLink() {
  const navigate = useNavigate()
  const profile = useProfileStore((state) => state.profile)

  return useCallback(
    (link?: string | null, options?: { replace?: boolean }) => {
      if (link?.startsWith('https://')) {
        window.open(link, '_blank', 'noopener')
        return
      }
      const isGlobalAdmin = Boolean(profile?.is_admin || profile?.is_super_admin)
      const pathname = link?.startsWith('/') ? link.split(/[?#]/)[0] : ''
      const allowed = Boolean(pathname) && canAccessPage(pathname, getProfileRoleNames(profile), isGlobalAdmin)
      navigate(allowed ? link! : NOTIFICATIONS_PATH, options)
    },
    [navigate, profile],
  )
}

/** Deep-link từ thông báo (vd `?order_id=`): đọc 1 lần, xoá param khỏi URL rồi gọi `onValue`. */
export function useDeepLinkParam(name: string, onValue: (value: string) => void) {
  const [searchParams, setSearchParams] = useSearchParams()
  const value = searchParams.get(name)
  const onValueRef = useRef(onValue)
  onValueRef.current = onValue

  useEffect(() => {
    if (!value) return
    setSearchParams((current) => {
      const next = new URLSearchParams(current)
      next.delete(name)
      return next
    }, { replace: true })
    onValueRef.current(value)
  }, [name, value, setSearchParams])
}
