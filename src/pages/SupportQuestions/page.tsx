import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Alert, Button, Input, Select, Table, Tag, Typography } from 'antd'
import type { TableColumnsType } from 'antd'
import { CheckCircleOutlined, ClockCircleOutlined, QuestionCircleOutlined } from '@ant-design/icons'
import PageTitle from '@/components/base/PageTitle'
import StatCards from '@/components/base/StatCards'
import ListPagination from '@/components/base/ListPagination'
import MobileCards, { MobileCardRow } from '@/components/base/MobileCards'
import TableEmpty from '@/components/base/TableEmpty'
import { errorMessage, pickData, pickMeta } from '@/api/helpers'
import { getGetSupportQuestionsAdminQueryKey, useGetSupportQuestionsAdmin } from '@/api/endpoints/support'
import type { SupportQuestion } from '@/api/models/supportQuestion'
import type { GetSupportQuestionsAdminStatus } from '@/api/models/getSupportQuestionsAdminStatus'
import { useBrandDateTime } from '@/themeRuntime'
import { useDeepLinkParam } from '@/utils/notificationLink'
import SupportQuestionDetailModal from './components/SupportQuestionDetailModal'
import { STATUS_FILTER_OPTIONS, STATUS_META } from './components/constants'
import './support-questions.css'

const PAGE_SIZE = 10

/** Câu hỏi khách gửi từ trang Liên hệ & hỗ trợ (/support) của mini app — admin / lễ tân theo dõi và đánh dấu đã xử lý. */
export default function SupportQuestions() {
  const queryClient = useQueryClient()
  const { formatDateTime } = useBrandDateTime()
  const [page, setPage] = useState(1)
  const [searchText, setSearchText] = useState('')
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<GetSupportQuestionsAdminStatus | undefined>()
  const [detailId, setDetailId] = useState<string | null>(null)
  // Deep-link từ thông báo "Câu hỏi từ khách": ?question_id=<id>
  useDeepLinkParam('question_id', setDetailId)

  const listQuery = useGetSupportQuestionsAdmin({
    page,
    limit: PAGE_SIZE,
    ...(search ? { q: search } : {}),
    ...(statusFilter ? { status: statusFilter } : {}),
  })
  const rows = (pickData<SupportQuestion[]>(listQuery.data) ?? []) as SupportQuestion[]
  const total = pickMeta(listQuery.data)?.total ?? rows.length
  const totalQuery = useGetSupportQuestionsAdmin({ page: 1, limit: 1 })
  const newQuery = useGetSupportQuestionsAdmin({ page: 1, limit: 1, status: 'NEW' })
  const doneQuery = useGetSupportQuestionsAdmin({ page: 1, limit: 1, status: 'DONE' })
  const countOf = (query: typeof totalQuery) => pickMeta(query.data)?.total?.toLocaleString('vi-VN') ?? '—'

  const applySearch = (value: string) => {
    setSearchText(value)
    setSearch(value.trim())
    setPage(1)
  }
  const invalidate = () => queryClient.invalidateQueries({ queryKey: getGetSupportQuestionsAdminQueryKey() })
  const filtered = Boolean(search || statusFilter)
  const emptyText = filtered ? 'Không tìm thấy câu hỏi phù hợp' : 'Chưa có câu hỏi nào từ khách'
  const statusTag = (status?: string) => (
    <Tag className="me-0!" color={STATUS_META[status ?? '']?.color}>{STATUS_META[status ?? '']?.label ?? status ?? '—'}</Tag>
  )

  const columns: TableColumnsType<SupportQuestion> = [
    {
      title: 'Khách hàng', key: 'customer', width: 220,
      render: (_v, row) => (
        <div>
          <div className="font-medium">{row.customer_name || 'Khách hàng'}</div>
          {row.phone && <Typography.Text type="secondary" className="text-xs">{row.phone}</Typography.Text>}
        </div>
      ),
    },
    {
      title: 'Câu hỏi', dataIndex: 'question',
      render: (v: string) => <Typography.Paragraph className="mb-0!" ellipsis={{ rows: 2, tooltip: v }}>{v}</Typography.Paragraph>,
    },
    { title: 'Gửi lúc', dataIndex: 'created_at', width: 170, render: (v?: string) => (v ? formatDateTime(v) : '—') },
    { title: 'Người xử lý', dataIndex: 'handled_by_name', width: 170, render: (v: string | null | undefined, row) => (row.status === 'DONE' ? v || '—' : '—') },
    { title: 'Trạng thái', dataIndex: 'status', width: 130, render: (v?: string) => statusTag(v) },
  ]

  return (
    <>
      <PageTitle
        className="support-questions-title"
        summary={(
          <div className="support-questions-stats">
            <StatCards items={[
              { key: 'total', label: 'Tổng câu hỏi', value: countOf(totalQuery), icon: <QuestionCircleOutlined /> },
              { key: 'new', label: 'Chưa xử lý', value: countOf(newQuery), icon: <ClockCircleOutlined />, tone: 'tertiary' },
              { key: 'done', label: 'Đã xử lý', value: countOf(doneQuery), icon: <CheckCircleOutlined />, tone: 'secondary' },
            ]} />
          </div>
        )}
        subtitle="Câu hỏi khách gửi từ trang Liên hệ & hỗ trợ trên mini app"
        left={
          <>
            <Input.Search
              allowClear
              placeholder="Tìm câu hỏi, tên, SĐT"
              className="support-questions-search"
              value={searchText}
              onChange={(e) => { setSearchText(e.target.value); if (!e.target.value) applySearch('') }}
              onSearch={applySearch}
            />
            <Select
              allowClear
              aria-label="Lọc theo trạng thái"
              placeholder="Trạng thái"
              className="support-questions-status"
              value={statusFilter}
              onChange={(value) => { setStatusFilter(value); setPage(1) }}
              options={STATUS_FILTER_OPTIONS}
            />
          </>
        }
      >
        Câu hỏi hỗ trợ
      </PageTitle>
      {listQuery.isError && (
        <Alert
          className="mb-4! wrap-anywhere max-lg:mb-3!" type="error" showIcon title="Không tải được danh sách câu hỏi"
          description={<>
            {errorMessage(listQuery.error)}
            <div className="mt-2"><Button size="small" loading={listQuery.isFetching} onClick={() => void listQuery.refetch()}>Thử lại</Button></div>
          </>}
        />
      )}
      <Table<SupportQuestion>
        className="desktop-only max-lg:hidden!"
        rowKey="id"
        loading={listQuery.isFetching}
        dataSource={rows}
        columns={columns}
        pagination={false}
        locale={{ emptyText: <TableEmpty description={emptyText} /> }}
        onRow={(row) => ({ onClick: () => setDetailId(row.id), style: { cursor: 'pointer' } })}
      />
      <MobileCards
        className="support-question-cards"
        rows={rows}
        rowKey={(row) => row.id}
        loading={listQuery.isFetching}
        emptyText={emptyText}
        onCardClick={(row) => setDetailId(row.id)}
        renderCard={(row) => (
          <>
            <div className="mobile-card-head flex-wrap">
              <div className="min-w-0">
                <div className="mobile-card-title">{row.customer_name || 'Khách hàng'}</div>
                {row.phone && <div className="mobile-card-sub">{row.phone}</div>}
              </div>
              {statusTag(row.status)}
            </div>
            <div className="mobile-card-rows">
              <MobileCardRow label="Câu hỏi" value={<span className="line-clamp-3 whitespace-pre-wrap">{row.question}</span>} />
              <MobileCardRow label="Gửi lúc" value={row.created_at ? formatDateTime(row.created_at) : '—'} />
              {row.status === 'DONE' && <MobileCardRow label="Người xử lý" value={row.handled_by_name || '—'} />}
            </div>
          </>
        )}
      />
      <ListPagination page={page} limit={PAGE_SIZE} total={total} onChange={setPage} noun="câu hỏi" />

      <SupportQuestionDetailModal
        questionId={detailId}
        fallback={rows.find((row) => row.id === detailId) ?? null}
        onClose={() => setDetailId(null)}
        onChanged={invalidate}
      />
    </>
  )
}
