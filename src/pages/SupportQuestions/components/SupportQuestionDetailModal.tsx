import { useEffect } from 'react'
import { Alert, Button, Descriptions, Form, Input, Modal, Skeleton, Tag, Typography, message } from 'antd'
import { CheckOutlined, UndoOutlined } from '@ant-design/icons'
import { Can } from '@casl/react'
import { errorMessage, pickData } from '@/api/helpers'
import { useGetSupportQuestionsIdAdmin, usePutSupportQuestionsIdAdmin } from '@/api/endpoints/support'
import type { SupportQuestion } from '@/api/models/supportQuestion'
import type { PutSupportQuestionsIdAdminBodyStatus } from '@/api/models/putSupportQuestionsIdAdminBodyStatus'
import { useBrandDateTime } from '@/themeRuntime'
import { STATUS_META } from './constants'

interface SupportQuestionDetailModalProps {
  questionId: string | null
  fallback: SupportQuestion | null
  onClose: () => void
  onChanged: () => Promise<void> | void
}

export default function SupportQuestionDetailModal({ questionId, fallback, onClose, onChanged }: SupportQuestionDetailModalProps) {
  const { formatDateTime } = useBrandDateTime()
  const [form] = Form.useForm<{ note?: string }>()
  const detailQuery = useGetSupportQuestionsIdAdmin(questionId ?? '', { query: { enabled: !!questionId } })
  const question = pickData<SupportQuestion | undefined>(detailQuery.data) ?? fallback
  const updateMutation = usePutSupportQuestionsIdAdmin()

  useEffect(() => {
    if (question) form.setFieldsValue({ note: question.note ?? '' })
  }, [question?.id, question?.note, form])

  const save = async (status?: PutSupportQuestionsIdAdminBodyStatus) => {
    if (!question) return
    try {
      const { note } = await form.validateFields()
      await updateMutation.mutateAsync({ id: question.id, data: { note: note?.trim() || null, ...(status ? { status } : {}) } })
      message.success(status === 'DONE' ? 'Đã đánh dấu đã xử lý' : status === 'NEW' ? 'Đã mở lại câu hỏi' : 'Đã lưu ghi chú')
      await Promise.all([onChanged(), detailQuery.refetch()])
      if (status === 'DONE') onClose()
    } catch (err) {
      if ((err as { errorFields?: unknown })?.errorFields) return
      message.error(errorMessage(err))
    }
  }

  const done = question?.status === 'DONE'

  return (
    <Modal
      title="Chi tiết câu hỏi hỗ trợ"
      open={!!questionId}
      onCancel={onClose}
      destroyOnHidden
      width={640}
      footer={question ? (
        <Can I="UPDATE" a="SUPPORT_QUESTION" passThrough>
          {({ isAllowed }) => isAllowed ? (
            <div className="flex flex-wrap justify-end gap-2">
              <Button loading={updateMutation.isPending} onClick={() => void save()}>Lưu ghi chú</Button>
              {done
                ? <Button icon={<UndoOutlined />} loading={updateMutation.isPending} onClick={() => void save('NEW')}>Mở lại</Button>
                : <Button type="primary" icon={<CheckOutlined />} loading={updateMutation.isPending} onClick={() => void save('DONE')}>Đánh dấu đã xử lý</Button>}
            </div>
          ) : <Button onClick={onClose}>Đóng</Button>}
        </Can>
      ) : null}
    >
      {!question ? (
        detailQuery.isError
          ? <Alert type="error" showIcon title="Không tải được câu hỏi" description={
              <Button size="small" onClick={() => void detailQuery.refetch()}>Thử lại</Button>
            } />
          : <Skeleton active paragraph={{ rows: 4 }} />
      ) : (
        <>
          <Descriptions column={1} size="small" bordered className="wrap-anywhere">
            <Descriptions.Item label="Khách hàng">{question.customer_name || 'Khách hàng'}</Descriptions.Item>
            <Descriptions.Item label="Số điện thoại">
              {question.phone ? <a className="text-(--brand-primary)" href={`tel:${question.phone}`}>{question.phone}</a> : '—'}
            </Descriptions.Item>
            <Descriptions.Item label="Gửi lúc">{question.created_at ? formatDateTime(question.created_at) : '—'}</Descriptions.Item>
            <Descriptions.Item label="Trạng thái">
              <Tag className="me-0!" color={STATUS_META[question.status]?.color}>{STATUS_META[question.status]?.label ?? question.status}</Tag>
            </Descriptions.Item>
            {done && (
              <Descriptions.Item label="Người xử lý">
                {question.handled_by_name || '—'}{question.handled_at ? ` · ${formatDateTime(question.handled_at)}` : ''}
              </Descriptions.Item>
            )}
          </Descriptions>
          <Typography.Text strong className="mt-4! mb-2! block">Câu hỏi</Typography.Text>
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 whitespace-pre-wrap wrap-anywhere">{question.question}</div>
          <Form form={form} layout="vertical" className="mt-4!">
            <Form.Item name="note" label="Ghi chú xử lý" rules={[{ max: 2000, message: 'Ghi chú tối đa 2.000 ký tự' }]} className="mb-0!">
              <Input.TextArea rows={3} placeholder="Vd: Đã gọi tư vấn, hẹn khách qua cơ sở..." />
            </Form.Item>
          </Form>
        </>
      )}
    </Modal>
  )
}
