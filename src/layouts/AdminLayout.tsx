import { useEffect, useState } from 'react'
import { ConfigProvider, Layout } from 'antd'
import { useQueryClient } from '@tanstack/react-query'
import { Navigate, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useGetAuthMe } from '@/api/endpoints/users'
import { clearAuth } from '../api/mutator/custom-instance'
import { AdminHeader, AdminSidebar, getPageTitle } from '.'
import { canAccessPage, getProfileRoleNames, isKtvRoleName, isReceptionistRoleName } from './sidebarMenu'
import PermissionGate from './PermissionGate'
import MobileUI from '@/components/base/MobileUI'
import { ability } from '../configs/casl/ability'
import { AbilityProvider } from '@casl/react'
import { useAuthStore } from '../stores/auth-store'
import { useProfileStore } from '../stores/profile-store'
import { refreshThemeFromServer } from '../themeRuntime'
import { oneSignalLogout } from '../oneSignal'
import PushNotificationBridge from './PushNotificationBridge'

const { Content } = Layout

export default function AdminLayout() {
  const navigate = useNavigate()
  const location = useLocation()
  const queryClient = useQueryClient()
  const accessToken = useAuthStore((state) => state.accessToken)
  const profile = useProfileStore((state) => state.profile)
  const setProfile = useProfileStore((state) => state.setProfile)
  const profileQuery = useGetAuthMe({ query: { enabled: Boolean(accessToken) } })
  const [collapsed, setCollapsed] = useState(false)
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)

  const responseProfile = profileQuery.data
    ? ((profileQuery.data.responseData ?? (profileQuery.data as any).data ?? profileQuery.data) as Record<string, unknown>)
    : null
  const activeProfile = profile ?? responseProfile

  const pageTitle = getPageTitle(location.pathname)
  const isSchedulePage = location.pathname === '/schedule'
  const isAppointmentsPage = /^\/appointments\/?$/.test(location.pathname)
  const usesFullHeightContent = isSchedulePage || isAppointmentsPage
  // Chuẩn mobile (docs/mobile-design-guide.md) áp cho mọi trang, trừ Dashboard
  const usesMobileUI = location.pathname !== '/'

  useEffect(() => {
    // Chỉ gọi API khi đã có token — tránh bắn request lỗi trước khi guard redirect
    if (accessToken) refreshThemeFromServer()
  }, [accessToken])

  useEffect(() => {
    const response = profileQuery.data
    if (!response) return
    setProfile((response.responseData ?? (response as any).data ?? response) as Record<string, unknown>)
  }, [profileQuery.data, setProfile])

  const logout = () => {
    oneSignalLogout()
    queryClient.clear()
    clearAuth()
    navigate('/login', { replace: true })
  }

  // Chưa login → redirect ngay trong render, KHÔNG mount Outlet (children sẽ không chạy effect/fetch API)
  if (!accessToken) return <Navigate to="/login" replace />

  // Chuyển non-admin khỏi trang chủ khi Dashboard không được phép truy cập.
  if (location.pathname === '/' && activeProfile) {
    const roles = getProfileRoleNames(activeProfile as Parameters<typeof getProfileRoleNames>[0])
    const isGlobalAdmin = Boolean(activeProfile.is_admin || activeProfile.is_super_admin)
    if (!canAccessPage('/', roles, isGlobalAdmin)) {
      const landingPath = roles.some(isKtvRoleName)
        ? '/my-sessions'
        : roles.some(isReceptionistRoleName)
          ? '/treatment-customers'
          : '/appointments'
      return <Navigate to={landingPath} replace />
    }
  }

  // Khi mở thẳng trang chủ sau khi profile chưa được khôi phục, chờ myInfo để chọn đúng trang.
  if (location.pathname === '/' && !activeProfile && profileQuery.isLoading) {
    return <div className="grid h-screen place-items-center text-sm text-[#8a8494]">Đang tải tài khoản...</div>
  }

  // AbilityProvider — giống admin/layout của meu, để <Can> trong pages đọc ability từ context
  return (
    <AbilityProvider value={ability}>
    <ConfigProvider
      theme={{
        components: {
          Menu: {
            itemHeight: 40,
            itemBorderRadius: 8,
            itemMarginInline: 12,
            itemMarginBlock: 3,
            itemSelectedBg: 'var(--brand-primary)',
            itemSelectedColor: 'var(--brand-on-primary)',
            itemHoverBg: 'var(--brand-hover)',
            activeBarBorderWidth: 0,
            fontSize: 14,
          },
        },
      }}
    >
      <Layout className="h-screen! overflow-hidden! bg-[var(--brand-bg)]!">
        <AdminSidebar
          collapsed={collapsed}
          mobileOpen={mobileMenuOpen}
          pathname={location.pathname}
          onNavigate={navigate}
          onMobileClose={() => setMobileMenuOpen(false)}
        />

        <Layout className="flex h-screen! flex-col!">
          <AdminHeader
            collapsed={collapsed}
            pageTitle={pageTitle}
            onToggleCollapsed={() => setCollapsed((current) => !current)}
            onOpenMobileMenu={() => setMobileMenuOpen(true)}
            onNavigateNotifications={() => navigate('/notifications')}
            onNavigateProfile={() => navigate('/profile')}
            onLogout={logout}
          />

          <Content className={`min-h-0 flex-1 overflow-y-auto bg-[var(--brand-bg)]! px-3! pb-3! sm:px-4! sm:pb-4! lg:px-6! lg:pb-6! [&::-webkit-scrollbar]:w-2 [&::-webkit-scrollbar-thumb]:rounded-lg [&::-webkit-scrollbar-thumb]:bg-[var(--brand-border)] ${isAppointmentsPage ? 'pt-2!' : 'pt-3! sm:pt-4! lg:pt-6!'} ${isSchedulePage ? 'md:overflow-hidden' : ''}`}>
            <PushNotificationBridge />
            {/* Nền trang theo brand.background_color — bảng/card bên trong có nền trắng riêng nên vẫn dễ đọc */}
            {usesMobileUI ? (
              <MobileUI className={usesFullHeightContent ? 'min-h-full md:h-full md:min-h-0' : 'min-h-full'}>
                <PermissionGate>
                  <Outlet />
                </PermissionGate>
              </MobileUI>
            ) : (
              <div className="min-h-full">
                <PermissionGate>
                  <Outlet />
                </PermissionGate>
              </div>
            )}
          </Content>
        </Layout>
      </Layout>
    </ConfigProvider>
    </AbilityProvider>
  )
}
