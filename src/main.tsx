import React, { useMemo, useSyncExternalStore } from 'react'
import ReactDOM from 'react-dom/client'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { ConfigProvider } from 'antd'
import viVN from 'antd/locale/vi_VN'
import { theme } from './theme'
import { getPrimaryColor, subscribeTheme } from './themeRuntime'
import TableEmpty from '@/components/base/TableEmpty'
import App from './App'
import './oneSignal'
import './index.css'
import './mobile-ui.css'

if ('serviceWorker' in navigator && window.isSecureContext) {
  navigator.serviceWorker.register('/OneSignalSDKWorker.js').catch((error) => console.warn('SW register error', error))
}

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      gcTime: 10 * 60_000,
      refetchOnWindowFocus: false,
      retry: (failureCount, error) => {
        const status = (error as { response?: { status?: number } })?.response?.status
        if (status && [401, 403, 404].includes(status)) return false
        return failureCount < 3
      },
    },
  },
})

function Root() {
  const primary = useSyncExternalStore(subscribeTheme, getPrimaryColor)
  const merged = useMemo(
    () => ({
      ...theme,
      token: { ...theme.token, colorPrimary: primary, colorInfo: primary, colorLink: primary },
    }),
    [primary],
  )
  return (
    <ConfigProvider
      locale={viVN}
      theme={merged}
      renderEmpty={() => <TableEmpty />}
    >
      <QueryClientProvider client={queryClient}>
        <App />
      </QueryClientProvider>
    </ConfigProvider>
  )
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <Root />
  </React.StrictMode>,
)
