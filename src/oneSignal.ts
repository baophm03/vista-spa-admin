import links from './configs/links'

type OneSignalSdk = {
  init(options: { appId: string; allowLocalhostAsSecureOrigin: boolean }): Promise<void>
}

const isLocalhost = ['localhost', '127.0.0.1'].includes(window.location.hostname)
const appId = isLocalhost ? links.oneSignalDevAppId : undefined

if (appId && window.isSecureContext && 'serviceWorker' in navigator && 'PushManager' in window) {
  const oneSignalWindow = window as Window & {
    OneSignalDeferred?: Array<(sdk: OneSignalSdk) => Promise<void>>
  }
  oneSignalWindow.OneSignalDeferred ??= []
  oneSignalWindow.OneSignalDeferred.push(async (sdk) => {
    try {
      await sdk.init({ appId, allowLocalhostAsSecureOrigin: isLocalhost })
    } catch (error) {
      console.warn('OneSignal initialization failed', error)
    }
  })

  const script = document.createElement('script')
  script.src = 'https://cdn.onesignal.com/sdks/web/v16/OneSignalSDK.page.js'
  document.head.append(script)
}
