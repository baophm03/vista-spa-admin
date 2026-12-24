import { useRef } from 'react'
import type { CSSProperties } from 'react'
import { Form, type FormInstance, Input, Modal, Space, Switch, Typography } from 'antd'
import type { NotificationTemplate, NotificationTemplateUpdate } from '@/api/notificationTemplates'
import VariableEditor, { VARIABLE_DRAG_TYPE, dragState, type VariableEditorHandle } from './VariableEditor'
import {
  ADMIN_EVENTS,
  CHANNELS,
  EVENTS,
  VARIABLE_LABELS,
  previewTemplate,
} from './constants'

const chipStyle: CSSProperties = {
  display: 'inline-block',
  padding: '0 8px',
  borderRadius: 6,
  border: '1px solid #d9b8df',
  background: '#f6ecf8',
  color: '#6f2278',
  fontSize: 13,
  lineHeight: '22px',
  userSelect: 'none',
}

interface NotificationTemplateModalProps {
  editing: NotificationTemplate | null
  onCancel: () => void
  onSave: () => void
  confirmLoading: boolean
  form: FormInstance<NotificationTemplateUpdate>
  appLabel?: string
  audience?: 'customer' | 'admin'
}

export default function NotificationTemplateModal({
  editing,
  onCancel,
  onSave,
  confirmLoading,
  form,
  appLabel,
  audience = 'customer',
}: NotificationTemplateModalProps) {
  const titleRef = useRef<VariableEditorHandle>(null)
  const bodyRef = useRef<VariableEditorHandle>(null)
  const activeFieldRef = useRef<'title' | 'body'>('body')

  const previewTitle = Form.useWatch('title', form)
  const previewBody = Form.useWatch('body', form)

  const insertVariable = (variable: string) => {
    const target = activeFieldRef.current === 'title' ? titleRef : bodyRef
    target.current?.insertVariable(variable)
    form.setFields([{ name: activeFieldRef.current, errors: [] }])
  }

  const insertLinkVariable = (variable: string) => {
    form.setFieldValue('link', `${form.getFieldValue('link') ?? ''}{{${variable}}}`)
    void form.validateFields(['link']).catch(() => undefined)
  }

  return (
    <Modal
      title="Chỉnh sửa mẫu thông báo"
      open={Boolean(editing)}
      onCancel={onCancel}
      onOk={onSave}
      okText="Lưu"
      cancelText="Hủy"
      confirmLoading={confirmLoading}
      destroyOnHidden
      width={720}
    >
      {editing && (
        <>
          <div className="mb-3">
            <Typography.Text strong>{[...EVENTS, ...ADMIN_EVENTS].find((event) => event.key === editing.event_key)?.label ?? editing.event_key}</Typography.Text>
            <Typography.Text type="secondary"> · {editing.channel === 'app' && appLabel ? appLabel : CHANNELS.find((channel) => channel.key === editing.channel)?.label}</Typography.Text>
          </div>
          <Typography.Text className="mb-2! block">Kéo biến thả vào ô soạn thảo, hoặc bấm để chèn tại vị trí con trỏ:</Typography.Text>
          <Space size={[6, 6]} wrap className="mb-4! max-lg:mb-3!">
            {editing.allowed_variables.map((variable) => (
              <span
                key={variable}
                draggable
                role="button"
                tabIndex={0}
                onDragStart={(event) => {
                  dragState.name = variable
                  event.dataTransfer.setData(VARIABLE_DRAG_TYPE, variable)
                  event.dataTransfer.effectAllowed = 'copy'
                }}
                onDragEnd={() => { dragState.name = '' }}
                onClick={() => insertVariable(variable)}
                onKeyDown={(event) => { if (event.key === 'Enter') insertVariable(variable) }}
                style={{ ...chipStyle, cursor: 'grab' }}
              >
                {VARIABLE_LABELS[variable] ?? variable}
              </span>
            ))}
          </Space>
          <Form form={form} layout="vertical">
            <Form.Item name="title" label="Tiêu đề" rules={[{ required: true, message: 'Nhập tiêu đề mẫu' }, { max: 255, message: 'Tiêu đề tối đa 255 ký tự' }]}>
              <VariableEditor ref={titleRef} onFocus={() => { activeFieldRef.current = 'title' }} />
            </Form.Item>
            <Form.Item name="body" label="Nội dung" rules={[{ required: true, message: 'Nhập nội dung mẫu' }]}>
              <VariableEditor ref={bodyRef} multiline onFocus={() => { activeFieldRef.current = 'body' }} />
            </Form.Item>
            <Form.Item
              name="link"
              label="Link đích khi bấm thông báo"
              extra={(
                <>
                  {audience === 'admin' ? 'Đường dẫn trang admin' : 'Đường dẫn trang mini app'} (bắt đầu bằng "/") hoặc https://... Để trống = không điều hướng.
                  {!!editing.allowed_link_variables?.length && (
                    <Space size={[6, 6]} wrap className="mt-2! flex!">
                      {editing.allowed_link_variables.map((variable) => (
                        <span
                          key={variable}
                          role="button"
                          tabIndex={0}
                          onClick={() => insertLinkVariable(variable)}
                          onKeyDown={(event) => { if (event.key === 'Enter') insertLinkVariable(variable) }}
                          style={{ ...chipStyle, cursor: 'pointer' }}
                        >
                          {VARIABLE_LABELS[variable] ?? variable}
                        </span>
                      ))}
                    </Space>
                  )}
                </>
              )}
              rules={[
                { max: 500, message: 'Link tối đa 500 ký tự' },
                { pattern: /^(\/|https:\/\/|\{\{)\S*$/, message: 'Link phải bắt đầu bằng "/" hoặc "https://" và không chứa khoảng trắng' },
              ]}
            >
              <Input allowClear placeholder={audience === 'admin' ? '/appointments?appointment_id={{appointment_id}}' : '/appointments/{{appointment_id}}'} />
            </Form.Item>
            <Form.Item name="is_enabled" label="Trạng thái" valuePropName="checked">
              <Switch
                checkedChildren="Bật"
                unCheckedChildren="Tắt"
                disabled={editing.channel === 'zalo' && editing.channel_available === false}
              />
            </Form.Item>
          </Form>
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
            <Typography.Text strong>Xem trước</Typography.Text>
            <Typography.Title level={5} className="mb-2! mt-3!">{previewTemplate(previewTitle ?? editing.title)}</Typography.Title>
            <Typography.Paragraph className="mb-0! whitespace-pre-wrap">{previewTemplate(previewBody ?? editing.body)}</Typography.Paragraph>
          </div>
        </>
      )}
    </Modal>
  )
}

