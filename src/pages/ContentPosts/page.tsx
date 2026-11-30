import ResponsiveTable from '@/components/base/ResponsiveTable'
import { useEffect, useMemo, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Alert, Button, Form, Image, Input, Modal, Select, Space, Tabs, Tag, Typography, message } from 'antd'
import { DeleteOutlined, EditOutlined, EyeInvisibleOutlined, EyeOutlined, PictureOutlined, PlusOutlined, SendOutlined, UndoOutlined } from '@ant-design/icons'
import dayjs from 'dayjs'
import MobileUI from '@/components/base/MobileUI'
import PageTitle from '@/components/base/PageTitle'
import ToolbarRow from '@/components/base/ToolbarRow'
import RowActionsMenu from '@/components/base/RowActionsMenu'
import ListPagination from '@/components/base/ListPagination'
import { errorMessage, pickData, pickMeta } from '@/api/helpers'
import type { ContentCategory } from '@/api/models/contentCategory'
import { getGetContentPostsAdminQueryKey, getGetContentCategoriesAdminQueryKey, useDeleteContentCategoriesIdAdmin, useDeleteContentPostsIdAdmin, useGetContentCategoriesAdmin, useGetContentPostsAdmin, usePostContentCategoriesAdmin, usePostContentPostsAdmin, usePutContentCategoriesIdAdmin, usePutContentPostsIdAdmin, usePutContentPostsIdUnpublishAdmin } from '@/api/endpoints/content'
import { apiClient } from '@/api/mutator/custom-instance'
import { Can, useAbility } from '@casl/react'
import { usePostFilesAdmin } from '@/api/endpoints/files'
import { objectKeySrc, registerUploadedFile, fileSrc, resolveFileSrc, useFileUrlMap } from '@/hooks/useFileUrl'
import ContentPostDrawer from './components/ContentPostDrawer'
import PostPreviewModal from './components/PostPreviewModal'
import CategoryModal from './components/CategoryModal'
import './content-posts.css'
import PublishModal from './components/PublishModal'
import { DISPLAY_TYPE_OPTIONS, makePostSlug } from './components/constants'
import type { ContentPostRow, PostFormValues, CategoryFormValues } from './components/constants'
import { useGetConfig } from '@/api/endpoints/config'

const STATUS_META: Record<string, { label: string; color: string }> = {
  DRAFT: { label: 'Nháp', color: 'default' },
  PUBLISHED: { label: 'Đã xuất bản', color: 'green' },
  ARCHIVED: { label: 'Đã gỡ', color: 'red' },
}

/** Gửi publish kèm notify — BE nhận body {notify} nhưng client sinh ra chưa khai báo
 * requestBody nên hook chỉ nhận id; giữ raw call với URL /admin mới. */
async function publishPost(id: string, notify: boolean) {
  await apiClient.put(`/content-posts/${id}/publish/admin`, { notify })
}

export default function ContentPosts() {
  const queryClient = useQueryClient()
  const ability = useAbility()
  const [tab, setTab] = useState('posts')
  const [postFilter, setPostFilter] = useState<{ status?: string; category_id?: string; q?: string }>({})
  const [postSearchInput, setPostSearchInput] = useState('')
  const [postPage, setPostPage] = useState(1)
  const [postModal, setPostModal] = useState(false)
  const [editingPost, setEditingPost] = useState<ContentPostRow | null>(null)
  const [publishTarget, setPublishTarget] = useState<ContentPostRow | null>(null)
  const [notify, setNotify] = useState(true)
  const configQuery = useGetConfig(undefined, { query: { staleTime: 60_000 } })
const notifyOnPublish = pickData<{ settings?: Record<string, unknown> }>(configQuery.data)?.settings?.['content.notify_on_publish'] !== false
  const [categoryModal, setCategoryModal] = useState(false)
  const [editingCategory, setEditingCategory] = useState<ContentCategory | null>(null)
  const [saving, setSaving] = useState(false)
  const [uploadingCover, setUploadingCover] = useState(false)
  const [slugManuallyEdited, setSlugManuallyEdited] = useState(false)
  const [previewOpen, setPreviewOpen] = useState(false)
  const [previewCoverSrc, setPreviewCoverSrc] = useState<string | null>(null)

  // Gõ tìm tiêu đề có debounce 400ms — giống các page danh sách khác
  useEffect(() => {
    const timer = setTimeout(() => {
      setPostPage(1)
      setPostFilter((f) => ({ ...f, q: postSearchInput.trim() || undefined }))
    }, 400)
    return () => clearTimeout(timer)
  }, [postSearchInput])
  const [previewData, setPreviewData] = useState<PostFormValues | null>(null)
  const [postForm] = Form.useForm<PostFormValues>()
  const [categoryForm] = Form.useForm<CategoryFormValues>()
  const uploadMutation = usePostFilesAdmin()
  const fileUrlMap = useFileUrlMap()

  const postsQuery = useGetContentPostsAdmin({ ...postFilter, page: postPage, limit: 20 })
  const categoriesQuery = useGetContentCategoriesAdmin()
  const posts = (pickData<ContentPostRow[]>(postsQuery.data) ?? []) as ContentPostRow[]
  const postTotal = pickMeta(postsQuery.data)?.total ?? posts.length
  const categories = (pickData<ContentCategory[]>(categoriesQuery.data) ?? []) as ContentCategory[]
  const categoryById = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories])

  const createPostMutation = usePostContentPostsAdmin()
  const updatePostMutation = usePutContentPostsIdAdmin()
  const deletePostMutation = useDeleteContentPostsIdAdmin()
  const unpublishMutation = usePutContentPostsIdUnpublishAdmin()
  const createCategoryMutation = usePostContentCategoriesAdmin()
  const updateCategoryMutation = usePutContentCategoriesIdAdmin()
  const deleteCategoryMutation = useDeleteContentCategoriesIdAdmin()

  const reload = async () => {
    await queryClient.invalidateQueries({ queryKey: getGetContentPostsAdminQueryKey() })
    await queryClient.invalidateQueries({ queryKey: getGetContentCategoriesAdminQueryKey() })
  }

  const openPostEditor = (row?: ContentPostRow) => {
    setEditingPost(row ?? null)
    setSlugManuallyEdited(Boolean(row?.slug))
    postForm.resetFields()
    postForm.setFieldsValue({
      ...row,
      cover_file_id: (row as any)?.cover_file?.id,
      slug: row?.slug ?? undefined,
      publish_at: row?.publish_at ? dayjs(row.publish_at) : null,
      expire_at: row?.expire_at ? dayjs(row.expire_at) : null,
    } as never)
    setPostModal(true)
  }

  const submitPost = async () => {
    try {
      const values = await postForm.validateFields()
      setSaving(true)
      const payload = {
        ...values,
        slug: values.slug?.trim() || makePostSlug(values.title),
        publish_at: values.publish_at ? values.publish_at.toISOString() : null,
        expire_at: values.expire_at ? values.expire_at.toISOString() : null,
      }
      if (editingPost) {
        await updatePostMutation.mutateAsync({ id: editingPost.id, data: payload as never })
        message.success('Đã lưu bài viết')
      } else {
        await createPostMutation.mutateAsync({ data: payload as never })
        message.success('Đã tạo bản nháp')
      }
      setPostModal(false)
      await reload()
    } catch (err) {
      if ((err as { errorFields?: unknown })?.errorFields) return
      message.error(errorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  const uploadCover = async (file: File) => {
    if (!file.type.startsWith('image/')) {
      message.error('Vui lòng chọn tệp ảnh')
      return false
    }
    if (file.size > 10 * 1024 * 1024) {
      message.error('Ảnh bìa không được vượt quá 10 MB')
      return false
    }
    setUploadingCover(true)
    try {
      const uploaded = pickData<{ id?: string; path?: string }>(await uploadMutation.mutateAsync({ data: { file } }))
      if (!uploaded?.id) throw new Error('Máy chủ không trả về file')
      registerUploadedFile(uploaded.id, uploaded.path)
      postForm.setFieldValue('cover_file_id', uploaded.id)
      message.success('Đã tải ảnh bìa lên')
    } catch (err) {
      message.error(`Tải ảnh lên thất bại: ${errorMessage(err)}`)
    } finally {
      setUploadingCover(false)
    }
    return false
  }

  const uploadContentImage = async (file: File) => {
    if (!file.type.startsWith('image/')) throw new Error('Tệp nhúng không phải ảnh')
    if (file.size > 10 * 1024 * 1024) throw new Error('Ảnh không được vượt quá 10 MB')
    // Ảnh nhúng trong nội dung HTML cần URL trực tiếp → FE tự ghép imageEndpoint + path
    const uploaded = pickData<{ id?: string; path?: string }>(await uploadMutation.mutateAsync({ data: { file } }))
    if (!uploaded?.path) throw new Error('Máy chủ không trả về file')
    registerUploadedFile(uploaded.id, uploaded.path)
    return objectKeySrc(uploaded.path) ?? ''
  }

  const openPreview = () => {
    setPreviewData(postForm.getFieldsValue(true))
    setPreviewCoverSrc(null)
    setPreviewOpen(true)
  }

  /** Xem chi tiết bài viết đã lưu — dựng dữ liệu preview từ row. */
  const openRowDetail = (row: ContentPostRow) => {
    const withFile = row as ContentPostRow & { cover_file?: { id?: string; path?: string }; cover_file_id?: string }
    setPreviewData({
      title: row.title,
      slug: row.slug ?? undefined,
      summary: row.summary ?? undefined,
      content: row.content ?? undefined,
      cover_file_id: withFile.cover_file?.id ?? withFile.cover_file_id,
      video_url: row.video_url ?? undefined,
    })
    setPreviewCoverSrc(fileSrc(withFile.cover_file))
    setPreviewOpen(true)
  }

  const doPublish = async () => {
    if (!publishTarget) return
    try {
      await publishPost(publishTarget.id, notifyOnPublish && notify)
      message.success('Đã xuất bản')
      setPublishTarget(null)
      setNotify(true)
      await reload()
    } catch (err) {
      message.error(errorMessage(err))
    }
  }

  const submitCategory = async () => {
    try {
      const values = await categoryForm.validateFields()
      setSaving(true)
      if (editingCategory) {
        await updateCategoryMutation.mutateAsync({ id: editingCategory.id, data: values as never })
        message.success('Đã lưu chuyên mục')
      } else {
        await createCategoryMutation.mutateAsync({ data: values as never })
        message.success('Đã tạo chuyên mục')
      }
      setCategoryModal(false)
      await reload()
    } catch (err) {
      if ((err as { errorFields?: unknown })?.errorFields) return
      message.error(errorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  const postColumns = [
    {
      title: 'Ảnh bìa', key: 'cover', width: 90,
      render: (_: unknown, row: ContentPostRow) => {
        const withFile = row as ContentPostRow & { cover_file?: { path?: string }; cover_file_id?: string }
        const src = fileSrc(withFile.cover_file) ?? resolveFileSrc(fileUrlMap, withFile.cover_file_id)
        return src ? (
          <Image src={src} alt={row.title} width={48} height={48} style={{ objectFit: 'cover', borderRadius: 8 }} />
        ) : (
          <div style={{ width: 48, height: 48, borderRadius: 8, background: 'var(--brand-bg)', display: 'grid', placeItems: 'center', color: '#B9BDC2' }}>
            <PictureOutlined />
          </div>
        )
      },
    },
    {
      title: 'Tiêu đề', dataIndex: 'title', key: 'title', render: (v: string, row: ContentPostRow) => (
        <Space size={6}>
          <Typography.Text className="content-post-title" title={v} strong={!!row.is_pinned}>{v}{row.is_pinned ? ' 📌' : ''}</Typography.Text>
        </Space>
      )
    },
    { title: 'Chuyên mục', key: 'category', width: 160, render: (_: unknown, row: ContentPostRow) => categoryById.get(row.category_id)?.name ?? '—' },
    { title: 'Trạng thái', dataIndex: 'status', key: 'status', width: 120, render: (v: string) => <Tag color={STATUS_META[v]?.color}>{STATUS_META[v]?.label ?? v}</Tag> },
    { title: 'Xuất bản', dataIndex: 'published_at', key: 'published_at', width: 130, render: (v: string) => (v ? dayjs(v).format('DD/MM/YYYY HH:mm') : '—') },
    { title: 'Lượt xem', dataIndex: 'view_count', key: 'view_count', width: 90, align: 'right' as const },
    {
      title: 'Thao tác', key: 'actions', width: 90, align: 'center' as const,
      render: (_: unknown, row: ContentPostRow) => (
        <RowActionsMenu
          dropdownOnly
          items={[
            { key: 'view', icon: <EyeOutlined />, label: 'Xem chi tiết' },
            ...(ability.can('UPDATE' as never, 'CONTENT')
              ? [
                ...(row.status !== 'PUBLISHED'
                  ? [{ key: 'publish', icon: <SendOutlined />, label: 'Xuất bản' }]
                  : [{ key: 'unpublish', icon: <UndoOutlined />, label: 'Gỡ bài' }]),
                { key: 'edit', icon: <EditOutlined />, label: 'Sửa' },
              ]
              : []),
            ...(ability.can('DELETE' as never, 'CONTENT') && row.status !== 'PUBLISHED'
              ? [{ key: 'delete', icon: <DeleteOutlined />, label: 'Xóa', danger: true }]
              : []),
          ]}
          onSelect={(key) => {
            if (key === 'view') openRowDetail(row)
            else if (key === 'publish') { setPublishTarget(row); setNotify(notifyOnPublish && !row.notified_at) }
            else if (key === 'unpublish') {
              Modal.confirm({
                title: 'Gỡ bài xuất bản?',
                okText: 'Gỡ bài',
                cancelText: 'Hủy',
                onOk: () => unpublishMutation.mutateAsync({ id: row.id }).then(reload).catch((e) => message.error(errorMessage(e))),
              })
            }
            else if (key === 'edit') openPostEditor(row)
            else if (key === 'delete') {
              Modal.confirm({
                title: 'Lưu trữ bài viết này?',
                okText: 'Xóa',
                okButtonProps: { danger: true },
                cancelText: 'Hủy',
                onOk: () => deletePostMutation.mutateAsync({ id: row.id }).then(reload).catch((e) => message.error(errorMessage(e))),
              })
            }
          }}
        />
      )
    },
  ]

  const categoryColumns = [
    { title: 'Tên chuyên mục', dataIndex: 'name', key: 'name' },
    { title: 'Slug', dataIndex: 'slug', key: 'slug', width: 180 },
    {
      title: 'Kiểu hiển thị', dataIndex: 'display_type', key: 'display_type', width: 170,
      render: (v: string) => DISPLAY_TYPE_OPTIONS.find((o) => o.value === v)?.label ?? v
    },
    { title: 'Thứ tự', dataIndex: 'sort_order', key: 'sort_order', width: 80, align: 'right' as const },
    {
      title: 'Trạng thái', dataIndex: 'is_active', key: 'is_active', width: 100,
      render: (v: boolean) => <Tag color={v ? 'green' : 'red'}>{v ? 'Hiện' : 'Ẩn'}</Tag>
    },
    {
      title: 'Thao tác', key: 'actions', width: 90, align: 'center' as const,
      render: (_: unknown, row: ContentCategory) => (
        <RowActionsMenu
          dropdownOnly
          items={[
            ...(ability.can('UPDATE' as never, 'CONTENT')
              ? [{ key: 'edit', icon: <EditOutlined />, label: 'Sửa' }]
              : []),
            ...(ability.can('UPDATE' as never, 'CONTENT') && row.is_active !== false
              ? [{ key: 'hide', icon: <EyeInvisibleOutlined />, label: 'Ẩn' }]
              : []),
            ...(ability.can('DELETE' as never, 'CONTENT')
              ? [{ key: 'delete', icon: <DeleteOutlined />, label: 'Xóa', danger: true }]
              : []),
          ]}
          onSelect={(key) => {
            if (key === 'edit') { setEditingCategory(row); categoryForm.resetFields(); categoryForm.setFieldsValue(row); setCategoryModal(true) }
            else if (key === 'hide') {
              updateCategoryMutation
                .mutateAsync({ id: row.id, data: { is_active: false } })
                .then(() => { message.success('Đã ẩn chuyên mục; chuyên mục vẫn còn trong danh sách quản trị'); reload() })
                .catch((e) => message.error(errorMessage(e)))
            }
            else if (key === 'delete') {
              Modal.confirm({
                title: 'Xóa chuyên mục này?',
                content: 'Bị chặn nếu chuyên mục còn bài viết tham chiếu.',
                okText: 'Xóa',
                okButtonProps: { danger: true },
                cancelText: 'Hủy',
                onOk: () => deleteCategoryMutation.mutateAsync({ id: row.id }).then(reload).catch((e) => message.error(errorMessage(e))),
              })
            }
          }}
        />
      )
    },
  ]

  return (
    <MobileUI>
      <PageTitle subtitle="Quản lý bài viết và chuyên mục hiển thị trên app">
        Bài viết App
      </PageTitle>
      {postsQuery.isError && <Alert type="error" showIcon message={errorMessage(postsQuery.error)} style={{ marginBottom: 12 }} />}
      <Tabs
        className="app-content-tabs"
        activeKey={tab}
        onChange={setTab}
        items={[
          {
            key: 'posts',
            label: 'Bài viết',
            children: (
              <>
                {/* Toolbar của tab — đặt dưới thanh tab */}
                <ToolbarRow className="max-md:grid max-md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]">
                  <Input.Search
                    allowClear
                    aria-label="Tìm tiêu đề bài viết"
                    placeholder="Tìm tiêu đề"
                    className="col-span-full w-full! md:w-[220px]!"
                    value={postSearchInput}
                    onChange={(event) => setPostSearchInput(event.target.value)}
                  />
                  <Select
                    allowClear
                    placeholder="Chuyên mục"
                    className="w-full min-w-0 md:w-[200px]"
                    options={categories.map((c) => ({ value: c.id, label: c.name }))}
                    value={postFilter.category_id}
                    onChange={(v) => { setPostFilter((f) => ({ ...f, category_id: v })); setPostPage(1) }}
                  />
                  <Select
                    allowClear
                    placeholder="Trạng thái"
                    className="w-full min-w-0 md:w-[150px]"
                    options={Object.entries(STATUS_META).map(([value, m]) => ({ value, label: m.label }))}
                    value={postFilter.status}
                    onChange={(v) => { setPostFilter((f) => ({ ...f, status: v })); setPostPage(1) }}
                  />
                  <Can I="CREATE" a="CONTENT">
                    <Button type="primary" icon={<PlusOutlined />} aria-label="Tạo bài viết" onClick={() => openPostEditor()}>Tạo bài viết</Button>
                  </Can>
                </ToolbarRow>
                <div className="content-post-list">
                  <ResponsiveTable
                    className="[&_.ant-table-thead_th]:whitespace-nowrap"
                    scroll={{ x: 760 }}
                    rowKey="id"
                    loading={postsQuery.isLoading}
                    columns={postColumns}
                    dataSource={posts}
                    pagination={false}
                  />
                </div>
                <ListPagination page={postPage} limit={20} total={postTotal} onChange={setPostPage} noun="bài viết" />
              </>
            ),
          },
          {
            key: 'categories',
            label: 'Chuyên mục',
            children: (
              <>
                <ToolbarRow>
                  <Can I="CREATE" a="CONTENT">
                    <Button type="primary" className="keep-label max-md:w-full" icon={<PlusOutlined />} onClick={() => { setEditingCategory(null); categoryForm.resetFields(); categoryForm.setFieldsValue({ display_type: 'NEWS', sort_order: 0, is_active: true }); setCategoryModal(true) }}>Tạo chuyên mục</Button>
                  </Can>
                </ToolbarRow>
                <ResponsiveTable
                  className="[&_.ant-table-thead_th]:whitespace-nowrap"
                  rowKey="id"
                  loading={categoriesQuery.isLoading}
                  columns={categoryColumns}
                  dataSource={categories}
                  pagination={false}
                />
              </>
            ),
          },
        ]}
      />

      <ContentPostDrawer
        open={postModal}
        editing={editingPost}
        form={postForm}
        categories={categories}
        saving={saving}
        uploadingCover={uploadingCover}
        slugManuallyEdited={slugManuallyEdited}
        setSlugManuallyEdited={setSlugManuallyEdited}
        onClose={() => setPostModal(false)}
        onPreview={openPreview}
        onSubmit={() => void submitPost()}
        uploadCover={uploadCover}
        uploadContentImage={uploadContentImage}
      />

      <PostPreviewModal open={previewOpen} data={previewData} coverSrc={previewCoverSrc} onClose={() => setPreviewOpen(false)} />

      <CategoryModal
        open={categoryModal}
        editing={editingCategory}
        form={categoryForm}
        saving={saving}
        onCancel={() => setCategoryModal(false)}
        onOk={() => void submitCategory()}
      />

      <PublishModal
        target={publishTarget}
        notify={notify}
         notifyEnabled={notifyOnPublish} 
        onNotifyChange={setNotify}
        onOk={() => void doPublish()}
        onCancel={() => setPublishTarget(null)}
      />
    </MobileUI>
  )
}
