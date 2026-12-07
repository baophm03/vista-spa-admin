import { useEffect, useState } from 'react'
import { Alert, Button, notification } from 'antd'
import { useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { getGetNotificationsAdminQueryKey } from '@/api/endpoints/notifications'
import { isPushSupported, onForegroundPush, oneSignalLogin, requestPushPermission } from '@/oneSignal'
import { useProfileStore } from '../stores/profile-store'

const DISMISS_KEY = 'admin-push-banner-dismissed'

/**
 * Cầu nối thông báo đẩy OneSignal cho admin:
 * - gắn thiết bị với nhân viên đang đăng nhập;
 * - trang đang mở: hiện toast + làm mới chuông (thay vì thông báo hệ điều hành);
 * - nút xin quyền thông báo (trình duyệt chỉ cho xin khi người dùng bấm).
 */
export default function PushNotificationBridge() {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const userId = useProfileStore((state) => state.profile?.id)
  const [permission, setPermission] = useState<NotificationPermission>(() =>
    isPushSupported ? Notification.permission : 'denied',
  )
  const [dismissed, setDismissed] = useState(() => localStorage.getItem(DISMISS_KEY) === '1')

  useEffect(() => {
    if (userId) oneSignalLogin(String(userId))
  }, [userId])

  useEffect(
    () =>
      onForegroundPush((pushed, pageVisible) => {
        void queryClient.invalidateQueries({ queryKey: getGetNotificationsAdminQueryKey() })
        if (!pageVisible) return
        notification.info({
          message: pushed.title || 'Thông báo mới',
          description: pushed.body,
          placement: 'topRight',
          onClick: () => {
            const target = pushed.launchURL
            if (!target) return navigate('/notifications')
            try {
              const url = new URL(target, window.location.origin)
              if (url.origin === window.location.origin) navigate(url.pathname + url.search)
              else window.location.assign(url.toString())
            } catch {
              navigate('/notifications')
            }
          },
        })
      }),
    [navigate, queryClient],
  )

  if (!isPushSupported || permission !== 'default' || dismissed) return null

  return (
    <Alert
      type="info"
      showIcon
      closable={{
        onClose: () => {
          localStorage.setItem(DISMISS_KEY, '1')
          setDismissed(true)
        },
      }}
      style={{ marginBottom: 12 }}
      message="Bật thông báo đẩy để nhận thông báo mới ngay cả khi không mở trang admin."
      action={
        <Button
          size="small"
          type="primary"
          onClick={() => {
            requestPushPermission()
            // Trạng thái quyền đổi sau khi người dùng chọn trên hộp thoại của trình duyệt
            const timer = window.setInterval(() => {
              if (Notification.permission !== 'default') {
                setPermission(Notification.permission)
                window.clearInterval(timer)
              }
            }, 500)
          }}
        >
          Bật thông báo
        </Button>
      }
    />
  )
}
