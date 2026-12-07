import ResponsiveTable from '@/components/base/ResponsiveTable'
import { useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Alert, Button, Form, Space, Switch, Tabs, Tooltip, Typography, message } from 'antd'
import { EditOutlined, LinkOutlined } from '@ant-design/icons'
import MobileUI from '@/components/base/MobileUI'
import PageTitle from '@/components/base/PageTitle'
import TableEmpty from '@/components/base/TableEmpty'
import { errorMessage, pickData } from '@/api/helpers'
import {
  getAdminNotificationTemplates,
  putAdminNotificationTemplate,
  putNotificationTemplate,
  type NotificationTemplate,
  type NotificationTemplateUpdate,
} from '@/api/notificationTemplates'
import {
  getGetNotificationTemplatesAdminQueryKey,
  useGetNotificationTemplatesAdmin,
} from '@/api/endpoints/notification-templates'
import { useProfileStore } from '@/stores/profile-store'
import NotificationTemplateModal from './components/NotificationTemplateModal'
import {
  ADMIN_EVENTS,
  CHANNELS,
  EVENTS,
  previewTemplate,
} from './components/constants'

type Audience = 'customer' | 'admin'

const ADMIN_QUERY_KEY = ['admin-notification-templates'] as const

const AUDIENCE_CONFIG = {
  customer: {
    events: EVENTS,
    channels: ['app', 'email'] as const,
    updateFn: putNotificationTemplate,
  },
  admin: {
    events: ADMIN_EVENTS,
    channels: ['app', 'email'] as const,
    updateFn: putAdminNotificationTemplate,
  },
}

function extractRows(data: unknown): NotificationTemplate[] {
  const payload = pickData<unknown>(data)
  if (Array.isArray(payload)) return payload as NotificationTemplate[]
  if (payload && typeof payload === 'object') {
    const { data: inner, rows } = payload as { data?: unknown; rows?: unknown }
    if (Array.isArray(inner)) return inner as NotificationTemplate[]
    if (Array.isArray(rows)) return rows as NotificationTemplate[]
  }
  return []
}

function TemplateTab({ audience }: { audience: Audience }) {
  const queryClient = useQueryClient()
  const [form] = Form.useForm<NotificationTemplateUpdate>()
  const profile = useProfileStore((state) => state.profile)
  const isAdmin = Boolean(profile?.is_admin || profile?.roles?.some((role) => role.trim().toLowerCase() === 'admin'))
  const [editing, setEditing] = useState<NotificationTemplate | null>(null)
  const config = AUDIENCE_CONFIG[audience]
  const appLabel = audience === 'customer' ? 'Zalo Mini App' : 'Trong ứng dụng'

  const customerQuery = useGetNotificationTemplatesAdmin({ query: { enabled: audience === 'customer' } })
  const adminQuery = useQuery({ queryKey: ADMIN_QUERY_KEY, queryFn: getAdminNotificationTemplates, enabled: audience === 'admin' })
  const templatesQuery = audience === 'customer' ? customerQuery : adminQuery
  const rows = useMemo(() => extractRows(templatesQuery.data), [templatesQuery.data])

  const updateMutation = useMutation({
    mutationFn: ({ id, data }: { id: string; data: NotificationTemplateUpdate }) => config.updateFn(id, data),
    onSuccess: async () => {
      message.success('Đã cập nhật mẫu thông báo')
      setEditing(null)
      await queryClient.invalidateQueries({
        queryKey: audience === 'customer' ? getGetNotificationTemplatesAdminQueryKey() : ADMIN_QUERY_KEY,
      })
    },
    onError: (error) => message.error(errorMessage(error, 'Không thể cập nhật mẫu thông báo')),
  })

  const openEditor = (template: NotificationTemplate) => {
    setEditing(template)
    form.setFieldsValue({ title: template.title ?? '', body: template.body ?? '', is_enabled: template.is_enabled, link: template.link ?? '' })
  }

  const save = async () => {
    if (!editing) return
    const values = await form.validateFields()
    updateMutation.mutate({ id: editing.id, data: { ...values, link: values.link?.trim() || null } })
  }

  const grouped = useMemo(() => {
    const byEvent = new Map(rows.map((template) => [`${template.event_key}:${template.channel}`, template]))
    return config.events.map((event) => ({
      ...event,
      app: byEvent.get(`${event.key}:app`),
      email: byEvent.get(`${event.key}:email`),
    }))
  }, [rows, config.events])

  const renderChannel = (template?: NotificationTemplate) => {
    if (!template) return <Typography.Text type="secondary">Mẫu chưa được khởi tạo</Typography.Text>
    const available = template.channel_available !== false
    const label = template.channel === 'app' ? appLabel : CHANNELS.find((channel) => channel.key === template.channel)?.label ?? template.channel
    return (
      <div className="min-w-[260px]">
        <div className="mb-2 flex items-center justify-between gap-2">
          <Space size={8}>
            <Tooltip title={!available ? 'Kết nối và bật Zalo OA trong phần Tích hợp trước khi bật mẫu.' : undefined}>
              <Switch
                size="small"
                checked={template.is_enabled}
                disabled={!isAdmin || !available}
                loading={updateMutation.isPending && updateMutation.variables?.id === template.id}
                checkedChildren="Bật"
                unCheckedChildren="Tắt"
                onChange={(checked) => updateMutation.mutate({
                  id: template.id,
                  data: { title: template.title ?? '', body: template.body ?? '', is_enabled: checked },
                })}
              />
            </Tooltip>
          </Space>
          {isAdmin && <Button size="small" icon={<EditOutlined />} onClick={() => openEditor(template)}>Sửa</Button>}
        </div>
        <Typography.Text strong className="block">{previewTemplate(template.title) || `Mẫu ${label}`}</Typography.Text>
        <Typography.Paragraph className="mb-0! mt-1!" type="secondary" ellipsis={{ rows: 2, tooltip: previewTemplate(template.body) }}>
          {previewTemplate(template.body) || 'Chưa có nội dung'}
        </Typography.Paragraph>
        {template.link && (
          <Typography.Text type="secondary" className="mt-1! block text-xs" ellipsis={{ tooltip: template.link }}>
            <LinkOutlined /> {template.link}
          </Typography.Text>
        )}
      </div>
    )
  }

  return (
    <>
      {templatesQuery.isError && (
        <Alert
          className="mb-4! max-lg:mb-3!"
          type="error"
          showIcon
          title="Không tải được danh sách mẫu thông báo"
          description={errorMessage(templatesQuery.error)}
          action={<Button size="small" onClick={() => void templatesQuery.refetch()}>Thử lại</Button>}
        />
      )}

      <ResponsiveTable
        rowKey="key"
        loading={templatesQuery.isLoading}
        dataSource={grouped}
        pagination={false}
        scroll={{ x: 1030 }}
        locale={{ emptyText: <TableEmpty description="Chưa có mẫu thông báo" /> }}
        columns={[
          {
            title: 'Sự kiện',
            dataIndex: 'label',
            width: 230,
            fixed: 'left',
            render: (_: string, row: (typeof grouped)[number]) => (
              <div>
                <Typography.Text strong>{row.label}</Typography.Text>
                <div><Typography.Text type="secondary" className="text-xs">{row.description}</Typography.Text></div>
              </div>
            ),
          },
          { title: appLabel, dataIndex: 'app', width: 390, render: renderChannel },
          { title: 'Email', dataIndex: 'email', width: 390, render: renderChannel },
        ]}
      />

      <NotificationTemplateModal
        editing={editing}
        onCancel={() => setEditing(null)}
        onSave={() => void save()}
        confirmLoading={updateMutation.isPending}
        form={form}
        appLabel={appLabel}
        audience={audience}
      />
    </>
  )
}

export default function NotificationTemplates() {
  return (
    <MobileUI>
      <PageTitle
        subtitle="Quản lý nội dung thông báo tự động theo sự kiện và kênh gửi"
      >
        Mẫu thông báo
      </PageTitle>

      <Tabs
        items={[
          { key: 'customer', label: 'Thông báo Zalo Mini App', children: <TemplateTab audience="customer" /> },
          { key: 'admin', label: 'Thông báo nội bộ', children: <TemplateTab audience="admin" /> },
        ]}
      />
    </MobileUI>
  )
}
