import { Alert } from 'antd'
import { useGetConfig } from '@/api/endpoints/config'
import { pickData } from '@/api/helpers'

export function useModuleEnabled(moduleKey: string): boolean {
  const configQuery = useGetConfig(undefined, { query: { staleTime: 60_000 } })
  const settings = pickData<{ settings?: Record<string, unknown> }>(configQuery.data)?.settings
  if (!settings || !(moduleKey in settings)) return true
  return settings[moduleKey] !== false
}

interface ModuleDisabledAlertProps {
  enabled: boolean
  moduleName: string
  className?: string
}

export default function ModuleDisabledAlert({ enabled, moduleName, className }: ModuleDisabledAlertProps) {
  if (enabled) return null
  return (
    <Alert
      type="warning"
      showIcon
      className={className ?? 'mb-4!'}
      message={`Mô-đun ${moduleName} đang tắt`}
      description={`Bật mô-đun ${moduleName} trong mục Cài đặt hệ thống → Mô-đun chức năng để quản lý và hiển thị cho khách hàng.`}
    />
  )
}
