import links from './configs/links'

type PushNotification = { title?: string; body?: string; launchURL?: string }
type ForegroundEvent = { notification: PushNotification; preventDefault: () => void }

type OneSignalSdk = {
  init(options: { appId: string; allowLocalhostAsSecureOrigin: boolean }): Promise<void>
  login(externalId: string): Promise<void>
  logout(): Promise<void>
  Notifications: {
    permission: boolean
    requestPermission(): Promise<void>
    addEventListener(event: 'foregroundWillDisplay', listener: (event: ForegroundEvent) => void): void
    removeEventListener(event: 'foregroundWillDisplay', listener: (event: ForegroundEvent) => void): void
  }
}

type OneSignalWindow = Window & { OneSignalDeferred?: Array<(sdk: OneSignalSdk) => void | Promise<void>> }

const isLocalhost = ['localhost', '127.0.0.1'].includes(window.location.hostname)
// Domain thật dùng app OneSignal riêng (VITE_ONESIGNAL_APP_ID); localhost dùng app dev
const appId: string | undefined = import.meta.env.VITE_ONESIGNAL_APP_ID || (isLocalhost ? links.oneSignalDevAppId : undefined)

export const isPushSupported = Boolean(
  appId && window.isSecureContext && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window,
)

const run = (task: (sdk: OneSignalSdk) => void | Promise<void>) => {
  if (!isPushSupported) return
  const w = window as OneSignalWindow
  w.OneSignalDeferred ??= []
  w.OneSignalDeferred.push(async (sdk) => {
    try {
      await task(sdk)
    } catch (error) {
      console.warn('OneSignal error', error)
    }
  })
}

if (isPushSupported && appId) {
  run((sdk) => sdk.init({ appId, allowLocalhostAsSecureOrigin: isLocalhost }))
  const script = document.createElement('script')
  script.src = 'https://cdn.onesignal.com/sdks/web/v16/OneSignalSDK.page.js'
  script.defer = true
  document.head.append(script)
}

/** Gắn thiết bị với nhân viên (external_id = users.id) để BE đẩy đúng người. */
export const oneSignalLogin = (userId: string) => run((sdk) => sdk.login(userId))

/** Gỡ thiết bị khỏi nhân viên khi đăng xuất, tránh máy dùng chung nhận nhầm thông báo. */
export const oneSignalLogout = () => run((sdk) => sdk.logout())

/** Xin quyền thông báo (phải gọi từ thao tác bấm của người dùng). */
export const requestPushPermission = () => run((sdk) => sdk.Notifications.requestPermission())

/** Thông báo đến khi trang đang mở: báo cho trang hiện toast (nếu đang xem) và hủy bản hệ điều hành. Trả về hàm hủy đăng ký. */
export function onForegroundPush(handler: (notification: PushNotification, pageVisible: boolean) => void) {
  let off: (() => void) | undefined
  let cancelled = false
  run((sdk) => {
    const listener = (event: ForegroundEvent) => {
      const pageVisible = document.visibilityState === 'visible'
      handler(event.notification, pageVisible)
      // Trang đang xem: ẩn bản của hệ điều hành (đã có toast). Phiên bản SDK cũ không hỗ trợ thì bỏ qua.
      if (pageVisible) {
        try {
          event.preventDefault()
        } catch (error) {
          console.warn('OneSignal preventDefault unsupported', error)
        }
      }
    }
    if (cancelled) return
    sdk.Notifications.addEventListener('foregroundWillDisplay', listener)
    off = () => sdk.Notifications.removeEventListener('foregroundWillDisplay', listener)
  })

  return () => {
    cancelled = true
    off?.()
  }
}
