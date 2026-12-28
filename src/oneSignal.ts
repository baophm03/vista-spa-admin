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

export const oneSignalLogin = (userId: string) => run((sdk) => sdk.login(userId))

export const oneSignalLogout = () => run((sdk) => sdk.logout())

export const requestPushPermission = () => run((sdk) => sdk.Notifications.requestPermission())

export function onForegroundPush(handler: (notification: PushNotification, pageVisible: boolean) => void) {
  let off: (() => void) | undefined
  let cancelled = false
  run((sdk) => {
    const listener = (event: ForegroundEvent) => {
      const pageVisible = document.visibilityState === 'visible'
      handler(event.notification, pageVisible)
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
