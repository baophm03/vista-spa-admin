import { useState } from 'react'
import { displayName } from '@/utils/displayName'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Alert, Button, Card, Form, Grid, Input, Modal, Popover, Select, Space, Spin, Switch, Tag, Tooltip, Typography, message } from 'antd'
import { BellOutlined, FilterOutlined } from '@ant-design/icons'
import { useAbility } from '@casl/react'
import ListPagination from '@/components/base/ListPagination'
import ResponsiveTable from '@/components/base/ResponsiveTable'
import { getGetConfigQueryKey } from '@/api/endpoints/config'
import { getUsersCustomersAdmin, useGetUsersCustomersAdmin } from '@/api/endpoints/customers'
import { postNotificationsAdmin } from '@/api/endpoints/notifications'
import { useGetLuckyWheelsIdEligibleCustomersAdmin } from '@/api/endpoints/lucky-wheels'
import { getGetSettingsAdminQueryKey, putSettingsAdmin, useGetSettingsAdmin } from '@/api/endpoints/settings'
import { errorMessage, pickData, pickMeta } from '@/api/helpers'
import type { Customer } from '@/api/models/customer'
import type { GetUsersCustomersAdminParams } from '@/api/models/getUsersCustomersAdminParams'
import type { Notification } from '@/api/models/notification'
import type { LuckyWheel } from '@/api/models/luckyWheel'
import type { GetLuckyWheelsIdEligibleCustomersAdmin200AllOfResponseDataItem } from '@/api/models/getLuckyWheelsIdEligibleCustomersAdmin200AllOfResponseDataItem'
import type { SystemSetting, SystemSettingUpdate } from '@/components/settings/systemSettings'
import type { PutSettingsAdminBody } from '@/api/models/putSettingsAdminBody'

const CUSTOMER_DEFAULT_SETTING = 'lucky_wheel.customer_default_enabled'
const CUSTOMER_OVERRIDES_SETTING = 'lucky_wheel.customer_overrides'
const CUSTOMER_PAGE_SIZE = 10
const NOTIFICATION_RECIPIENTS_PAGE_SIZE = 200

interface WheelCustomerOverride {
  user_id: string
  enabled: boolean
  /** Có wheel_id: chỉ áp cho vòng quay đó. Không có: áp cho cả khách (tắt = ẩn hẳn May mắn cùng Vista). */
  wheel_id?: string
}

interface SettingMutation {
  updates: SystemSettingUpdate[]
  successMessage: string
}

interface WheelNotificationFormValues {
  channel: 'app' | 'email'
  title: string
  body: string
}

interface WheelNotificationInput extends WheelNotificationFormValues {
  recipients: Array<{ userId?: string | null; customerProfileId?: string }>
}

type WheelNotificationTarget =
  | { type: 'all' }
  | { type: 'customer'; customerProfileId: string; userId?: string | null; email?: string | null; customerName: string }

async function getAllUsersCustomers(): Promise<Customer[]> {
  const firstPage = await getUsersCustomersAdmin({ page: 1, limit: NOTIFICATION_RECIPIENTS_PAGE_SIZE })
  const firstRows = pickData<Customer[]>(firstPage) ?? []
  const total = pickMeta(firstPage)?.total ?? firstRows.length
  const pageCount = Math.ceil(total / NOTIFICATION_RECIPIENTS_PAGE_SIZE)
  if (pageCount <= 1) return firstRows

  const remainingPages = await Promise.all(Array.from({ length: pageCount - 1 }, (_, index) =>
    getUsersCustomersAdmin({ page: index + 2, limit: NOTIFICATION_RECIPIENTS_PAGE_SIZE }),
  ))
  return [
    ...firstRows,
    ...remainingPages.flatMap((page) => pickData<Customer[]>(page) ?? []),
  ]
}

interface Props {
  canEdit: boolean
  wheels: LuckyWheel[]
  wheelsLoading?: boolean
}

type CustomerRow = Pick<Customer, 'id' | 'user_id' | 'full_name' | 'customer_code' | 'phone' | 'email'>
type WheelEligibleCustomer = GetLuckyWheelsIdEligibleCustomersAdmin200AllOfResponseDataItem & { user_id?: string | null; email?: string | null }

export default function CustomerVisibilityTab({ canEdit, wheels, wheelsLoading = false }: Props) {
  const isMobile = !Grid.useBreakpoint().md
  const canSendNotifications = useAbility().can('CREATE', 'NOTIFICATION')
  const queryClient = useQueryClient()
  const [searchText, setSearchText] = useState('')
  const [appliedSearch, setAppliedSearch] = useState('')
  const [customerPage, setCustomerPage] = useState(1)
  const [selectedWheelId, setSelectedWheelId] = useState<string>()
  const [notificationOpen, setNotificationOpen] = useState(false)
  const [notificationTarget, setNotificationTarget] = useState<WheelNotificationTarget>({ type: 'all' })
  const [notificationForm] = Form.useForm<WheelNotificationFormValues>()
  const notificationChannel = Form.useWatch('channel', notificationForm) ?? 'app'
  const settingsQuery = useGetSettingsAdmin()
  const settingRows = (pickData<SystemSetting[]>(settingsQuery.data) ?? []) as SystemSetting[]
  const defaultSetting = settingRows.find((item) => item.key === CUSTOMER_DEFAULT_SETTING)
  const overrideSetting = settingRows.find((item) => item.key === CUSTOMER_OVERRIDES_SETTING)
  const featureModule = settingRows.find((item) => item.key === 'module.lucky_wheel')
  const defaultEnabled = defaultSetting?.value !== false
  const moduleEnabled = featureModule?.value !== false
  const overrideValue = overrideSetting?.value
  const overrides: WheelCustomerOverride[] = Array.isArray(overrideValue)
    ? overrideValue.filter((item): item is WheelCustomerOverride =>
        Boolean(item && typeof item === 'object'
          && typeof (item as WheelCustomerOverride).user_id === 'string'
          && typeof (item as WheelCustomerOverride).enabled === 'boolean'),
      )
    : []

  // Cùng danh sách với trang Khách hàng: gồm cả tài khoản KTV/lễ tân dùng thử vòng quay (include_staff)
  const customerParams = {
    page: customerPage,
    limit: CUSTOMER_PAGE_SIZE,
    include_staff: 'true',
    ...(appliedSearch ? { q: appliedSearch } : {}),
  } as GetUsersCustomersAdminParams
  const customerQuery = useGetUsersCustomersAdmin(customerParams)
  const eligibleCustomerParams = { search: appliedSearch || undefined, limit: 200 }
  const eligibleCustomerQuery = useGetLuckyWheelsIdEligibleCustomersAdmin(
    selectedWheelId ?? '',
    eligibleCustomerParams as never,
    { query: { enabled: Boolean(selectedWheelId) } },
  )
  const profileRows = pickData<Customer[]>(customerQuery.data) ?? []
  const eligibleWheelRows = (eligibleCustomerQuery.data?.responseData ?? []) as WheelEligibleCustomer[]
  const eligibleCustomerRows: CustomerRow[] = eligibleWheelRows
    .filter((customer) => Boolean(customer.user_id))
    .map((customer) => ({
      id: customer.user_id!,
      user_id: customer.user_id ?? null,
      full_name: customer.full_name ?? '',
      customer_code: customer.customer_code ?? '',
      phone: customer.phone ?? '',
      email: customer.email ?? null,
    }))
  const customers: CustomerRow[] = selectedWheelId
    ? eligibleCustomerRows.slice((customerPage - 1) * CUSTOMER_PAGE_SIZE, customerPage * CUSTOMER_PAGE_SIZE)
    : profileRows
  const customerTotal = selectedWheelId
    ? eligibleCustomerRows.length
    : pickMeta(customerQuery.data)?.total ?? profileRows.length
  const customerLoading = selectedWheelId
    ? eligibleCustomerQuery.isLoading || eligibleCustomerQuery.isFetching
    : customerQuery.isLoading || customerQuery.isFetching
  const customerError = selectedWheelId ? eligibleCustomerQuery.error : customerQuery.error
  const notificationCustomersQuery = useQuery({
    queryKey: ['lucky-wheel-notification-recipients'],
    queryFn: getAllUsersCustomers,
    enabled: notificationOpen && notificationTarget.type === 'all',
  })
  const notificationCustomers = pickData<Customer[]>(notificationCustomersQuery.data) ?? []
  /** Quyền của khách: tắt hẳn thì mọi vòng đều tắt; đang lọc một vòng thì ưu tiên cài riêng cho vòng đó. */
  const isEnabledFor = (customerId: string) => {
    const customerLevel = overrides.find((item) => item.user_id === customerId && !item.wheel_id)
    if (customerLevel?.enabled === false) return false
    if (selectedWheelId) {
      const perWheel = overrides.find((item) => item.user_id === customerId && item.wheel_id === selectedWheelId)
      if (perWheel) return perWheel.enabled
    }
    return customerLevel ? customerLevel.enabled : defaultEnabled
  }

  const getNotificationRecipients = (channel: 'app' | 'email') => {
    if (!moduleEnabled) return []
    if (notificationTarget.type === 'customer') {
      if (!isEnabledFor(notificationTarget.customerProfileId)) return []
      if (channel === 'app') return notificationTarget.userId ? [{ userId: notificationTarget.userId }] : []
      return notificationTarget.email || notificationTarget.userId
        ? [{ userId: notificationTarget.userId, customerProfileId: notificationTarget.customerProfileId }]
        : []
    }

    const activeCustomers = notificationCustomers.filter((customer) => isEnabledFor(customer.id))
    if (channel === 'app') {
      return [...new Set(activeCustomers.map((customer) => customer.user_id).filter((userId): userId is string => Boolean(userId)))].map((userId) => ({ userId }))
    }
    return activeCustomers
      .filter((customer) => Boolean(customer.email || customer.user_id))
      .map((customer) => ({ userId: customer.user_id, customerProfileId: customer.id }))
  }

  const notificationRecipients = getNotificationRecipients(notificationChannel)

  const updateMutation = useMutation({
    mutationFn: async ({ updates }: SettingMutation) => putSettingsAdmin({ items: updates } as PutSettingsAdminBody),
    onSuccess: async (_, variables) => {
      message.success(variables.successMessage)
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: getGetSettingsAdminQueryKey() }),
        queryClient.invalidateQueries({ queryKey: getGetConfigQueryKey() }),
      ])
    },
    onError: (error) => message.error(errorMessage(error, 'Không thể cập nhật quyền tham gia vòng quay')),
  })

  const sendNotificationMutation = useMutation({
    mutationFn: async ({ recipients, channel, title, body }: WheelNotificationInput) => {
      let sent = 0
      let failed = 0
      for (let index = 0; index < recipients.length; index += 10) {
        const batch = recipients.slice(index, index + 10)
        const results = await Promise.allSettled(batch.map(({ userId, customerProfileId }) => postNotificationsAdmin({
          event_key: 'SYSTEM',
          channel,
          title,
          body,
          user_id: userId ?? null,
          ...(channel === 'email' && customerProfileId ? { user_id: customerProfileId } : {}),
        } as unknown as Notification)))
        sent += results.filter((result) => result.status === 'fulfilled').length
        failed += results.filter((result) => result.status === 'rejected').length
      }
      return { sent, failed }
    },
  })

  const saveOverrides = (nextOverrides: WheelCustomerOverride[], successMessage: string) => {
    updateMutation.mutate({
      updates: [{ key: CUSTOMER_OVERRIDES_SETTING, value: nextOverrides }],
      successMessage,
    })
  }

  const changeCustomerAccess = (customerId: string, enabled: boolean) => {
    const customerLevel = overrides.find((item) => item.user_id === customerId && !item.wheel_id)

    if (selectedWheelId) {
      // Đang lọc một vòng quay: chỉ bật/tắt riêng vòng này
      if (enabled && customerLevel?.enabled === false) {
        message.warning('Khách đang bị tắt hẳn vòng quay. Bỏ lọc vòng quay để bật lại cho khách này.')
        return
      }
      const rest = overrides.filter((item) => !(item.user_id === customerId && item.wheel_id === selectedWheelId))
      const base = customerLevel ? customerLevel.enabled : defaultEnabled
      if (enabled !== base) rest.push({ user_id: customerId, enabled, wheel_id: selectedWheelId })
      saveOverrides(rest, enabled ? 'Đã bật vòng quay này cho khách hàng' : 'Đã tắt vòng quay này cho khách hàng')
      return
    }

    // Không lọc vòng quay: bật/tắt hẳn cho khách (tắt thì khách không còn thấy mục May mắn cùng Vista)
    const rest = overrides.filter((item) => !(item.user_id === customerId && !item.wheel_id))
    if (enabled !== defaultEnabled) rest.push({ user_id: customerId, enabled })
    saveOverrides(rest, enabled ? 'Đã bật lại vòng quay cho khách hàng' : 'Đã tắt hẳn vòng quay của khách hàng')
  }

  const applyToAllCustomers = (enabled: boolean) => {
    const apply = () => updateMutation.mutateAsync({
      updates: [
        { key: CUSTOMER_DEFAULT_SETTING, value: enabled },
        { key: CUSTOMER_OVERRIDES_SETTING, value: [] },
      ],
      successMessage: enabled ? 'Đã bật vòng quay cho tất cả khách' : 'Đã tắt vòng quay cho tất cả khách',
    })

    if (overrides.length) {
      Modal.confirm({
        title: enabled ? 'Bật vòng quay cho tất cả khách?' : 'Tắt vòng quay với tất cả khách?',
        content: `Thao tác này sẽ xóa ${overrides.length} cấu hình riêng của khách và áp dụng trạng thái chung cho mọi người.`,
        okText: enabled ? 'Bật tất cả' : 'Tắt tất cả',
        cancelText: 'Hủy',
        onOk: apply,
      })
      return
    }

    void apply()
  }

  const sendWheelNotification = async () => {
    let values: WheelNotificationFormValues
    try {
      values = await notificationForm.validateFields()
    } catch {
      return
    }
    if (notificationTarget.type === 'all' && notificationCustomersQuery.isError) {
      message.error('Không tải được danh sách khách để gửi thông báo')
      return
    }
    if (notificationTarget.type === 'all' && notificationCustomersQuery.isLoading) return
    const recipients = getNotificationRecipients(values.channel)
    if (!recipients.length) {
      message.warning(values.channel === 'email'
        ? 'Không có khách nào đang bật vòng quay và có email nhận thư'
        : 'Không có khách nào đang bật vòng quay và liên kết tài khoản ứng dụng')
      return
    }

    try {
      const result = await sendNotificationMutation.mutateAsync({
        recipients,
        channel: values.channel,
        title: values.title.trim(),
        body: values.body.trim(),
      })
      if (result.sent > 0) {
        message.success(`Đã gửi ${values.channel === 'email' ? 'email' : 'thông báo'} đến ${result.sent.toLocaleString('vi-VN')} khách hàng`)
        setNotificationOpen(false)
        notificationForm.resetFields()
      }
      if (result.failed > 0) {
        message.warning(`Gửi chưa thành công đến ${result.failed.toLocaleString('vi-VN')} khách hàng`)
      }
    } catch (error) {
      message.error(errorMessage(error, 'Không thể gửi thông báo cho khách hàng'))
    }
  }

  // Nội dung mời quay — điền sẵn theo đích gửi (áp lại sau khi modal mở xong để chắc chắn ăn)
  const applyWheelNotificationPreset = (target: WheelNotificationTarget) => {
    notificationForm.setFieldsValue({
      channel: target.type === 'customer' && !target.userId ? 'email' : 'app',
      title: 'Vòng quay may mắn đang mở',
      body: 'Vòng quay may mắn của NewSky Vista đang mở. Hãy vào ứng dụng để tham gia và nhận quà nhé!',
    })
  }

  const openNotificationModal = (target: WheelNotificationTarget) => {
    setNotificationTarget(target)
    applyWheelNotificationPreset(target)
    setNotificationOpen(true)
  }

  if (settingsQuery.isError) {
    return <Alert type="error" showIcon message="Không tải được cài đặt vòng quay" description={errorMessage(settingsQuery.error)} />
  }

  const wheelFilter = (
    <Select
      allowClear
      showSearch
      optionFilterProp="label"
      className="lucky-wheel-filter-select"
      prefix={isMobile ? undefined : <FilterOutlined />}
      aria-label="Lọc theo vòng quay"
      placeholder="Tất cả vòng quay"
      loading={wheelsLoading}
      value={selectedWheelId}
      options={wheels.map((wheel) => ({
        value: wheel.id,
        label: wheel.is_active ? wheel.name : `${wheel.name} (Đã tắt)`,
      }))}
      onChange={(wheelId) => {
        setSelectedWheelId(wheelId || undefined)
        setCustomerPage(1)
      }}
    />
  )

  return (
    <Spin spinning={settingsQuery.isLoading}>
      <Space direction="vertical" className="w-full" size={16}>
        {!moduleEnabled && (
          <Alert
            type="warning"
            showIcon
            message="Mô-đun vòng quay đang tắt"
            description="Bật mô-đun Vòng quay may mắn trong mục Mô-đun chức năng để khách có thể xem và tham gia."
          />
        )}

        <Card className="lucky-wheel-panel lucky-wheel-visibility-panel">
          <Space direction="vertical" className="w-full" size={12}>
            <div className="lucky-wheel-visibility-toolbar">
            <div className="lucky-wheel-visibility-controls flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <Typography.Title level={5} className="m-0!">Quyền quay toàn hệ thống</Typography.Title>
                <Switch
                  checked={defaultEnabled}
                  disabled={!canEdit || settingsQuery.isLoading || updateMutation.isPending}
                  loading={updateMutation.isPending}
                  aria-label="Bật hoặc tắt vòng quay cho tất cả khách hàng"
                  onChange={applyToAllCustomers}
                />
              </div>
                {canSendNotifications && (
                  <Button
                    className="lucky-wheel-visibility-notify"
                    aria-label="Thông báo chung"
                    title="Thông báo chung"
                    icon={<BellOutlined />}
                    disabled={!moduleEnabled || (!defaultEnabled && !overrides.some((item) => item.enabled)) || sendNotificationMutation.isPending}
                    onClick={() => openNotificationModal({ type: 'all' })}
                  >
                    <span className="lucky-wheel-visibility-notify-label">Thông báo chung</span>
                  </Button>
                )}
            </div>

            <div className="lucky-wheel-visibility-list-heading flex flex-wrap items-center gap-2">
                <Typography.Title level={5} className="m-0!">Danh sách khách hàng</Typography.Title>
                <Tag className="m-0!">{customerTotal.toLocaleString('vi-VN')} khách</Tag>
              </div>
                <div className="lucky-wheel-customer-filter">
                  <Input.Search
                    allowClear
                    className="lucky-wheel-customer-search"
                    aria-label="Tìm khách hàng"
                    placeholder={selectedWheelId
                      ? 'Tìm theo tên hoặc số điện thoại'
                      : 'Tìm theo tên, mã hoặc số điện thoại'}
                    value={searchText}
                    onChange={(event) => {
                      setSearchText(event.target.value)
                      if (!event.target.value) { setAppliedSearch(''); setCustomerPage(1) }
                    }}
                    onSearch={(value) => { setAppliedSearch(value.trim()); setCustomerPage(1) }}
                  />
                  {isMobile ? (
                    <Popover trigger="click" placement="bottomRight" title="Lọc theo vòng quay" content={wheelFilter}>
                      <Button className="lucky-wheel-filter-button" type={selectedWheelId ? 'primary' : 'default'} icon={<FilterOutlined />} aria-label="Lọc theo vòng quay" />
                    </Popover>
                  ) : wheelFilter}
                </div>
            </div>
            <div>
              <Space direction="vertical" className="w-full" size={8}>
                {selectedWheelId && !customerLoading && !customerError && (
                  <Typography.Text type="secondary">
                    Danh sách chỉ gồm khách đủ điều kiện tham gia vòng quay đã chọn.
                  </Typography.Text>
                )}
                {customerError && <Typography.Text type="danger">{errorMessage(customerError)}</Typography.Text>}
                <ResponsiveTable<CustomerRow>
                  rowKey="id"
                  size="small"
                  loading={customerLoading}
                  dataSource={customers}
                  pagination={false}
                  mobileTitleKey="customer"
                  mobileStatusKey="access"
                  columns={[
                    {
                      title: 'Khách hàng',
                      key: 'customer',
                      render: (_, customer) => (
                        <div className="lucky-wheel-visibility-customer">
                          <span className="lucky-wheel-visibility-initial" aria-hidden="true">
                            {displayName(customer).trim().split(/\s+/).at(-1)?.slice(0, 1).toLocaleUpperCase('vi-VN')}
                          </span>
                          <div className="min-w-0">
                          <Typography.Text strong>{displayName(customer)}</Typography.Text>
                          <Typography.Text type="secondary" className="lucky-wheel-visibility-contact block md:ml-2 md:inline">
                            {customer.customer_code || customer.phone || '—'}
                            {customer.customer_code && customer.phone ? ` · ${customer.phone}` : ''}
                          </Typography.Text>
                          </div>
                        </div>
                      ),
                    },
                    {
                      title: 'Quyền tham gia',
                      key: 'access',
                      width: 180,
                      render: (_, customer) => {
                        const enabled = isEnabledFor(customer.id)
                        return <Tag color={enabled ? 'green' : 'default'}>{enabled ? 'Được phép' : 'Đã tắt'}</Tag>
                      },
                    },
                    {
                      title: 'Bật/tắt',
                      key: 'toggle',
                      width: 130,
                      render: (_, customer) => {
                        const enabled = isEnabledFor(customer.id)
                        return (
                          <Switch
                            checked={enabled}
                            disabled={!canEdit || updateMutation.isPending || customerLoading}
                            loading={updateMutation.isPending}
                            aria-label={`Bật hoặc tắt vòng quay cho ${displayName(customer)}`}
                            onChange={(nextEnabled) => changeCustomerAccess(customer.id, nextEnabled)}
                          />
                        )
                      },
                    },
                    {
                      title: 'Thông báo riêng',
                      key: 'notify',
                      width: 170,
                      align: 'center' as const,
                      render: (_, customer) => {
                        const enabled = isEnabledFor(customer.id)
                        const hasRecipient = Boolean(customer.user_id || customer.email)
                        const canNotifyCustomer = moduleEnabled && enabled && hasRecipient && canSendNotifications
                        const disabledReason = !canSendNotifications
                          ? 'Bạn không có quyền gửi thông báo'
                          : !enabled
                          ? 'Khách đang tắt vòng quay'
                          : !moduleEnabled
                            ? 'Mô-đun vòng quay đang tắt'
                            : 'Khách chưa có tài khoản ứng dụng hoặc email'
                        return (
                          <Tooltip title={canNotifyCustomer ? `Gửi thông báo cho ${displayName(customer)}` : disabledReason}>
                            <span>
                              <Button
                                type="link"
                                size="small"
                                icon={<BellOutlined />}
                                className="!px-2 font-medium"
                                disabled={!canNotifyCustomer || sendNotificationMutation.isPending}
                                onClick={() => openNotificationModal({
                                  type: 'customer',
                                  customerProfileId: customer.id,
                                  userId: customer.user_id,
                                  email: customer.email,
                                  customerName: displayName(customer),
                                })}
                              >
                                Gửi thông báo
                              </Button>
                            </span>
                          </Tooltip>
                        )
                      },
                    },
                  ]}
                  locale={{ emptyText: selectedWheelId
                    ? appliedSearch ? 'Không có khách đủ điều kiện phù hợp.' : 'Vòng quay này chưa có khách đủ điều kiện.'
                    : appliedSearch ? 'Không tìm thấy khách hàng phù hợp.' : 'Chưa có khách hàng nào.' }}
                />
                <ListPagination
                  page={customerPage}
                  limit={CUSTOMER_PAGE_SIZE}
                  total={customerTotal}
                  onChange={setCustomerPage}
                  noun="khách hàng"
                />
              </Space>
            </div>
          </Space>
        </Card>
        <Modal
          className="lucky-wheel-form-modal"
          title={notificationTarget.type === 'all' ? 'Thông báo chung' : 'Thông báo riêng'}
          open={notificationOpen}
          onCancel={() => setNotificationOpen(false)}
          onOk={() => void sendWheelNotification()}
          okText="Gửi thông báo"
          cancelText="Để sau"
          confirmLoading={sendNotificationMutation.isPending}
          okButtonProps={{ disabled: (notificationTarget.type === 'all' && (notificationCustomersQuery.isLoading || notificationCustomersQuery.isError)) || notificationRecipients.length === 0 }}
          forceRender
          afterOpenChange={(open) => {
            if (open) applyWheelNotificationPreset(notificationTarget)
          }}
        >
          <Space direction="vertical" className="w-full" size={12}>
            <Alert
              type={notificationTarget.type === 'all' && notificationCustomersQuery.isError ? 'error' : 'info'}
              showIcon
              message={notificationTarget.type === 'all' && notificationCustomersQuery.isError
                ? 'Không tải được danh sách khách hàng'
                : notificationTarget.type === 'all' && notificationCustomersQuery.isLoading
                  ? 'Đang kiểm tra danh sách khách hàng…'
                  : notificationTarget.type === 'all'
                    ? `${notificationRecipients.length.toLocaleString('vi-VN')} khách sẽ nhận qua ${notificationChannel === 'email' ? 'email' : 'ứng dụng'}`
                    : `Người nhận: ${notificationTarget.customerName}`}
              description={notificationChannel === 'email'
                ? 'Email sẽ gửi đến địa chỉ trong hồ sơ khách hàng hoặc tài khoản đã liên kết.'
                : 'Thông báo sẽ gửi trong ứng dụng cho khách đang được bật quyền quay.'}
            />
            <Form form={notificationForm} layout="vertical">
              <Form.Item name="channel" label="Gửi bằng" rules={[{ required: true, message: 'Chọn cách gửi thông báo' }]}>
                <Select
                  options={[
                    {
                      value: 'app',
                      label: 'Thông báo trong ứng dụng',
                      disabled: notificationTarget.type === 'customer'
                        ? !notificationTarget.userId
                        : !notificationCustomers.some((customer) => {
                            return Boolean(customer.user_id) && isEnabledFor(customer.id)
                          }),
                    },
                    {
                      value: 'email',
                      label: 'Email',
                      disabled: notificationTarget.type === 'customer'
                        ? !notificationTarget.email && !notificationTarget.userId
                        : !notificationCustomers.some((customer) => {
                            return Boolean(customer.email || customer.user_id) && isEnabledFor(customer.id)
                          }),
                    },
                  ]}
                />
              </Form.Item>
              <Form.Item name="title" label="Tiêu đề" rules={[{ required: true, whitespace: true, message: 'Vui lòng nhập tiêu đề' }]}>
                <Input maxLength={150} />
              </Form.Item>
              <Form.Item name="body" label="Nội dung" rules={[{ required: true, whitespace: true, message: 'Vui lòng nhập nội dung' }]}>
                <Input.TextArea rows={4} maxLength={1000} showCount />
              </Form.Item>
            </Form>
          </Space>
        </Modal>
      </Space>
    </Spin>
  )
}
