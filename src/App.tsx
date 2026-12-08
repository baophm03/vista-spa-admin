import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import AdminLayout from './layouts/AdminLayout'
import Login from './pages/Login/page'
import Dashboard from './pages/Dashboard/page'
import Vouchers from './pages/Vouchers/page'
import VoucherCustomers from './pages/VoucherCustomers/page'
import Services from './pages/services/page'
import ServiceCategoryDetail from './pages/services/CategoryDetail'
import Appointments from './pages/Appointments/page'
import Treatments from './pages/Treatments/page'
import TreatmentCustomers from './pages/TreatmentCustomers/page'
import StandaloneServices from './pages/StandaloneServices/page'
import StandaloneServiceCustomers from './pages/StandaloneServiceCustomers/page'
import MySessions from './pages/MySessions/page'
import Payments from './pages/Payments/page'
import Users from './pages/Users/page'
import Notifications from './pages/Notifications/page'
import NotificationTemplates from './pages/NotificationTemplates/page'
import Products from './pages/Products/page'
import Points from './pages/Points/page'
import HealthRecords from './pages/HealthRecords/page'
import Roles from './pages/Roles/page'
import Orders from './pages/Orders/page'
import StaffSchedule from './pages/StaffSchedule/page'
import ScheduleErrorBoundary from './pages/schedule/ScheduleErrorBoundary'
import LuckyWheel from './pages/LuckyWheel/page'
import Branches from './pages/Branches/page'
import LookupLists from './pages/LookupLists/page'
import BrandSettings from './pages/BrandSettings/page'
import IntegrationSettings from './pages/IntegrationSettings/page'
import SystemSettings from './pages/SystemSettings/page'
import CustomerDataConfig from './pages/CustomerDataConfig/page'
import Rewards from './pages/Rewards/page'
import AcademyCourses from './pages/AcademyCourses/page'
import AccessLogs from './pages/AccessLogs/page'
import WarrantyClaims from './pages/WarrantyClaims/page'
import SupportQuestions from './pages/SupportQuestions/page'
import Commissions from './pages/Commissions/page'
import DiscountRules from './pages/DiscountRules/page'
import ContentPosts from './pages/ContentPosts/page'
import ContentVideos from './pages/ContentPosts/ContentVideos'
import AcademyRegistrations from './pages/AcademyRegistrations/page'
import Imports from './pages/Imports/page'
import Customers from './pages/Customers/page'
import Profile from './pages/Profile/page'

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route element={<AdminLayout />}>
          <Route path="/" element={<Dashboard />} />
          <Route path="/customers" element={<Customers />} />
          <Route path="/vouchers" element={<Vouchers />} />
          <Route path="/voucher-customers" element={<VoucherCustomers />} />
          <Route path="/services" element={<Services />} />
          <Route path="/services/categories/:id" element={<ServiceCategoryDetail />} />
          <Route path="/appointments" element={<Appointments />} />
          <Route path="/treatments" element={<Treatments />} />
          <Route path="/academy/courses" element={<AcademyCourses />} />
          <Route path="/academy/registrations" element={<AcademyRegistrations />} />
          <Route path="/treatment-customers" element={<TreatmentCustomers />} />
          <Route path="/standalone-service-customers" element={<StandaloneServiceCustomers />} />
          <Route path="/standalone-services" element={<StandaloneServices />} />
          <Route path="/my-sessions" element={<MySessions />} />
          <Route path="/payments" element={<Payments />} />
          <Route path="/users" element={<Users />} />
          <Route path="/notifications" element={<Notifications />} />
          <Route path="/notification-templates" element={<NotificationTemplates />} />
          <Route path="/access-logs" element={<AccessLogs />} />
          <Route path="/products" element={<Products />} />
          <Route path="/content-posts" element={<ContentPosts />} />
          <Route path="/content-videos" element={<ContentVideos />} />
          <Route path="/points" element={<Points />} />
          <Route path="/orders" element={<Orders />} />
          <Route path="/schedule" element={<ScheduleErrorBoundary><StaffSchedule /></ScheduleErrorBoundary>} />
          <Route path="/luckywheel" element={<LuckyWheel />} />
          <Route path="/health-records" element={<HealthRecords />} />
          <Route path="/rewards" element={<Rewards />} />
          <Route path="/warranty-claims" element={<WarrantyClaims />} />
          <Route path="/support-questions" element={<SupportQuestions />} />
          <Route path="/commissions" element={<Commissions />} />
          <Route path="/discount-rules" element={<DiscountRules />} />
          <Route path="/branches" element={<Branches />} />
          <Route path="/imports" element={<Imports />} />
          <Route path="/customer-data-config" element={<CustomerDataConfig />} />
          <Route path="/settings/lookups" element={<LookupLists />} />
          <Route path="/settings/brand" element={<BrandSettings />} />
          <Route path="/settings/system" element={<SystemSettings />} />
          <Route path="/settings/integrations" element={<IntegrationSettings />} />
          <Route path="/roles" element={<Roles />} />
          <Route path="/profile" element={<Profile />} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  )
}
