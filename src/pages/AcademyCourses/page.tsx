import ResponsiveTable from '@/components/base/ResponsiveTable'
import { useQueryClient } from '@tanstack/react-query'
import { Alert, Button, Form, Image, Input, Modal, Space, Tag, message } from 'antd'
import { AppstoreOutlined, BookOutlined, CheckCircleOutlined, DeleteOutlined, EditOutlined, EyeInvisibleOutlined, EyeOutlined, PictureOutlined, PlusOutlined } from '@ant-design/icons'
import PageTitle from '@/components/base/PageTitle'
import StatCards, { type StatItem } from '@/components/base/StatCards'
import RowActionsMenu from '@/components/base/RowActionsMenu'
import ListPagination from '@/components/base/ListPagination'
import { normalizeCustomFieldValues } from '@/components/CustomFieldFormItems'
import { errorMessage, pickData } from '@/api/helpers'
import { fileSrc } from '@/hooks/useFileUrl'
import type { AcademyCourse } from '@/api/models/academyCourse'
import type { Branch } from '@/api/models/branch'
import { getGetAcademyCoursesAdminQueryKey, useDeleteAcademyCoursesIdAdmin, useGetAcademyCoursesAdmin, usePostAcademyCoursesAdmin, usePutAcademyCoursesIdAdmin } from '@/api/endpoints/academy'
import { useGetBranchesAdmin } from '@/api/endpoints/branches'
import { getGetLookupListsAdminQueryKey, useGetLookupListsAdmin } from '@/api/endpoints/lookup-lists'
import LookupItemsManager from '@/components/LookupItemsManager'
import type { LookupItem } from '@/api/models/lookupItem'
import type { LookupList } from '@/api/models/lookupList'
import useCustomFieldDefinitions from '@/hooks/useCustomFieldDefinitions'
import { Can, useAbility } from '@casl/react'
import { useState } from 'react'
import { useBrandCurrency } from '@/themeRuntime'
import { useCustomerProfileAccess } from '@/utils/customerProfileAccess'
import AcademyCourseDetailModal from './components/AcademyCourseDetailModal'
import AcademyCourseFormModal from './components/AcademyCourseFormModal'
import { CATEGORY_OPTIONS, formatCourseLevel, LEVEL_OPTIONS, type CourseFormValues } from './components/constants'
import './academy-courses.css'


export default function AcademyCourses() {
  const queryClient = useQueryClient()
  const { format: formatMoney, symbol: currencySymbol } = useBrandCurrency()
  const courseFields = useCustomFieldDefinitions('COURSE')
  const [page, setPage] = useState(1)
  const [limit] = useState(10)
  const [searchText, setSearchText] = useState('')
  const [search, setSearch] = useState('')
  const coursesQuery = useGetAcademyCoursesAdmin({ page, limit, ...(search ? { q: search } : {}) } as never)
  const branchesQuery = useGetBranchesAdmin()
  const rows = (pickData<AcademyCourse[]>(coursesQuery.data) ?? []) as AcademyCourse[]
  const total = (coursesQuery.data as unknown as { meta?: { total?: number } })?.meta?.total ?? rows.length
  const statsMeta = (coursesQuery.data as unknown as { meta?: { stats?: { total: number; active: number; hidden: number } } })?.meta?.stats
  const [detail, setDetail] = useState<AcademyCourse | null>(null)
  const branches = (pickData<Branch[]>(branchesQuery.data) ?? []) as Branch[]
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState<AcademyCourse | null>(null)
  const [saving, setSaving] = useState(false)
  const [form] = Form.useForm<CourseFormValues>()
  const [catOpen, setCatOpen] = useState(false)
  // Danh mục khóa học = lookup list động academy.categories (md 34 §4.1); fallback enum cũ khi list chưa có
  const academyCatQuery = useGetLookupListsAdmin({ key: 'academy.categories', items_is_active: 'true' } as never)
  const academyCatList = (pickData<(LookupList & { lookup_items?: LookupItem[] })[]>(academyCatQuery.data) ?? [])[0]
  const categoryOptions = academyCatList?.lookup_items?.length
    ? academyCatList.lookup_items.map((item) => ({ value: item.code, label: item.label }))
    : CATEGORY_OPTIONS
  // Cấp độ khóa học đồng bộ trực tiếp từ lookup list động academy.levels (cùng nguồn với Danh mục chọn & Cài đặt hệ thống)
  const academyLevelQuery = useGetLookupListsAdmin({ key: 'academy.levels' } as never)
  const academyLevelList = (pickData<(LookupList & { lookup_items?: LookupItem[] })[]>(academyLevelQuery.data) ?? [])[0]
  const allLevelItems = [...(academyLevelList?.lookup_items ?? [])].sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0) || a.code.localeCompare(b.code))
  const allLevelOptions = allLevelItems.length
    ? allLevelItems.map((item) => ({ value: item.code, label: item.label }))
    : LEVEL_OPTIONS
  const activeLevelOptions = allLevelItems.length
    ? allLevelItems.filter((item) => item.is_active !== false).map((item) => ({ value: item.code, label: item.label }))
    : LEVEL_OPTIONS
  const resolveLevelLabel = (value?: string | null) =>
    allLevelOptions.find((item) => item.value === value)?.label ?? formatCourseLevel(value)
  const formLevelOptions = (() => {
    const base = activeLevelOptions.length ? [...activeLevelOptions] : [...LEVEL_OPTIONS]
    if (editing?.level && !base.some((item) => item.value === editing.level)) {
      base.push({ value: editing.level, label: resolveLevelLabel(editing.level) })
    }
    return base
  })()

  const applySearch = (nextKeyword: string) => {
    setSearchText(nextKeyword)
    setSearch(nextKeyword.trim())
    setPage(1)
  }
  const createMutation = usePostAcademyCoursesAdmin()
  const updateMutation = usePutAcademyCoursesIdAdmin()
  const deleteMutation = useDeleteAcademyCoursesIdAdmin()
  const ability = useAbility()
  const { isAdmin } = useCustomerProfileAccess()
  const canUpdate = isAdmin && ability.can('UPDATE', 'ACADEMY_COURSE')
  const canDelete = isAdmin && ability.can('DELETE', 'ACADEMY_COURSE')
  const canManageCategories = isAdmin && ability.can('READ' as never, 'LOOKUP')

  const reload = async () => {
    await queryClient.invalidateQueries({ queryKey: getGetAcademyCoursesAdminQueryKey() })
  }

  // Thống kê đầu trang — tính phía server qua meta.stats
  const statItems: StatItem[] = [
    { key: 'total', label: 'Tổng khóa học', value: (statsMeta?.total ?? 0).toLocaleString('vi-VN'), icon: <BookOutlined />, tone: 'primary' },
    { key: 'active', label: 'Đang mở', value: (statsMeta?.active ?? 0).toLocaleString('vi-VN'), icon: <CheckCircleOutlined />, tone: 'secondary' },
    { key: 'hidden', label: 'Đã ẩn', value: (statsMeta?.hidden ?? 0).toLocaleString('vi-VN'), icon: <EyeInvisibleOutlined />, tone: 'neutral' },
  ]

  const openEditor = (row?: AcademyCourse) => {
    setEditing(row ?? null)
    form.resetFields()
    const normalizedRowLevel = row
      ? row.level
      : (activeLevelOptions[0]?.value ?? 'BASIC')
    form.setFieldsValue(row ? {
      ...row,
      level: normalizedRowLevel,
      // DECIMAL từ Sequelize trả về string → ép số để rule type:'number' pass
      tuition: Number(row.tuition),
      start_date: undefined,
      end_date: undefined,
      cover_file_id: (row as { cover_file?: { id?: string } }).cover_file?.id ?? (row as { cover_file_id?: string }).cover_file_id ?? null,
      custom_fields: row.custom_fields ?? {},
    } : {
      name: '',
      category: (categoryOptions[0]?.value ?? 'OTHER') as CourseFormValues['category'],
      level: normalizedRowLevel,
      tuition: 0,
      is_active: true,
      custom_fields: {},
    })
    setOpen(true)
  }

  const save = async () => {
    try {
      const values = await form.validateFields()
      setSaving(true)
      const dto = {
        ...values,
        name: values.name.trim(),
        custom_fields: normalizeCustomFieldValues(courseFields, values.custom_fields ?? {}, editing?.custom_fields ?? {}),
      }
      if (editing) await updateMutation.mutateAsync({ id: editing.id, data: { ...editing, ...dto } as never })
      else await createMutation.mutateAsync({ data: dto as never })
      message.success(editing ? 'Đã cập nhật khóa học' : 'Đã tạo khóa học')
      setOpen(false)
      await reload()
    } catch (error) {
      if ((error as { errorFields?: unknown })?.errorFields) return
      message.error(errorMessage(error))
    } finally {
      setSaving(false)
    }
  }

  // Ẩn/mở = PUT is_active; DELETE riêng là xóa mềm (is_deleted).
  const toggleActive = async (row: AcademyCourse) => {
    try {
      await updateMutation.mutateAsync({ id: row.id, data: { ...row, is_active: !row.is_active } as never })
      message.success(row.is_active ? 'Đã ẩn khóa học; khóa học vẫn còn trong danh sách quản trị' : 'Đã mở khóa học')
      await reload()
    } catch (error) {
      message.error(errorMessage(error))
    }
  }

  const remove = async (row: AcademyCourse) => {
    try {
      await deleteMutation.mutateAsync({ id: row.id })
      message.success('Đã xóa khóa học')
      await reload()
    } catch (error) {
      message.error(errorMessage(error))
    }
  }

  const renderCourseActions = (row: AcademyCourse, dropdownOnly = false) => (
    <RowActionsMenu
      dropdownOnly={dropdownOnly}
      items={[
        ...(canUpdate ? [{ key: 'edit', icon: <EditOutlined />, label: 'Sửa' }] : []),
        ...(canUpdate ? [{
          key: 'toggle',
          icon: row.is_active ? <EyeInvisibleOutlined /> : <EyeOutlined />,
          danger: row.is_active,
          label: row.is_active ? 'Ẩn' : 'Mở lại',
        }] : []),
        ...(canDelete ? [{ key: 'delete', icon: <DeleteOutlined />, danger: true, label: 'Xóa' }] : []),
      ]}
      onSelect={(key) => {
        if (key === 'edit') openEditor(row)
        else if (key === 'toggle') {
          Modal.confirm({
            title: row.is_active ? 'Ẩn khóa học này?' : 'Mở lại khóa học này?',
            content: row.is_active ? 'Khóa học bị ẩn khỏi app nhưng vẫn còn trong danh sách quản trị.' : undefined,
            okText: row.is_active ? 'Ẩn' : 'Mở',
            okButtonProps: row.is_active ? { danger: true } : undefined,
            cancelText: 'Hủy',
            onOk: () => void toggleActive(row),
          })
        } else if (key === 'delete') {
          Modal.confirm({
            title: 'Xóa khóa học này?',
            content: 'Xóa mềm (is_deleted). Không xóa được khóa học đã có học viên đăng ký.',
            okText: 'Xóa',
            okButtonProps: { danger: true },
            cancelText: 'Hủy',
            onOk: () => void remove(row),
          })
        }
      }}
    />
  )

  return (
    <>
      <PageTitle
        className="academy-courses-page-title"
        summary={<div className="academy-course-stats"><StatCards items={statItems} /></div>}
        subtitle="Khóa học đào tạo spa của trung tâm"
        left={
          <Input.Search
            allowClear
            placeholder="Tìm tên khóa học"
            className="academy-course-search"
            value={searchText}
            onChange={(e) => { setSearchText(e.target.value); if (!e.target.value) applySearch('') }}
            onSearch={(v) => applySearch(v)}
          />
        }
        right={
          isAdmin ? (
            <Space wrap>
              {canManageCategories && (
                <Button
                  className="keep-label"
                  icon={<AppstoreOutlined />}
                  aria-label="Quản lí danh mục khóa học"
                  title="Quản lí danh mục khóa học"
                  onClick={() => setCatOpen(true)}
                >Quản lí danh mục</Button>
              )}
              <Can I="CREATE" a="ACADEMY_COURSE">
                <Button
                  type="primary"
                  className="academy-course-create-button keep-label"
                  icon={<PlusOutlined />}
                  aria-label="Thêm khóa học"
                  title="Thêm khóa học"
                  onClick={() => openEditor()}
                >Thêm khóa học</Button>
              </Can>
            </Space>
          ) : undefined
        }
      >
        Khóa học đào tạo
      </PageTitle>
      {coursesQuery.isError && <Alert type="error" showIcon message="Không tải được danh sách khóa học" description={errorMessage(coursesQuery.error)} style={{ marginBottom: 16 }} />}
      <div className="academy-course-list">
        <ResponsiveTable<AcademyCourse>
          rowKey="id"
          loading={coursesQuery.isLoading}
          dataSource={rows}
          scroll={{ x: 900 }}
          pagination={false}
          mobileTitleKey="name"
          onMobileCardClick={setDetail}
          onRow={(row) => ({
            onClick: () => setDetail(row),
            style: { cursor: 'pointer' },
          })}
          columns={[
          {
            title: 'Ảnh',
            key: 'cover',
            width: 76,
            render: (_: unknown, row: AcademyCourse) => {
              const src = fileSrc((row as { cover_file?: { path?: string } }).cover_file)
              return src ? (
                <Image src={src} width={48} height={48} style={{ objectFit: 'cover', borderRadius: 8 }} />
              ) : (
                <div style={{ width: 48, height: 48, borderRadius: 8, background: 'var(--brand-bg)', display: 'grid', placeItems: 'center', color: '#B9BDC2' }}>
                  <PictureOutlined />
                </div>
              )
            },
          },
          { key: 'code', title: 'Mã khóa', dataIndex: 'code' },
          { key: 'name', title: 'Tên khóa học', dataIndex: 'name' },
          {
            key: 'branch',
            title: 'Cơ sở',
            dataIndex: 'branch_id',
            width: 140,
            render: (id?: string | null) =>
              id ? branches.find((branch) => branch.id === id)?.name ?? '—' : 'Tất cả cơ sở',
          },
          { key: 'category', title: 'Danh mục', dataIndex: 'category', render: (value: string) => categoryOptions.find((item) => item.value === value)?.label ?? value },
          { key: 'level', title: 'Trình độ', dataIndex: 'level', render: (value: string) => resolveLevelLabel(value) },
          { key: 'tuition', title: 'Học phí', dataIndex: 'tuition', render: (value: number) => formatMoney(value) },
          { key: 'is_active', title: 'Trạng thái', dataIndex: 'is_active', width: 110, render: (value: boolean) => <Tag color={value ? 'green' : 'default'}>{value ? 'Đang mở' : 'Đã ẩn'}</Tag> },
          {
            key: 'actions',
            title: 'Thao tác', align: 'center' as const,
            width: 90,
            fixed: 'right' as const,
            render: (_: unknown, row: AcademyCourse) => (
              <>
                <span className="desktop-only">{renderCourseActions(row)}</span>
                <span className="mobile-only academy-course-mobile-actions">{renderCourseActions(row, true)}</span>
              </>
            ),
          },
          ].filter((column) =>
            column.key !== 'actions' || canUpdate || canDelete,
          )}
        />
      </div>
      <ListPagination page={page} limit={limit} total={total} onChange={setPage} noun="khóa học" />
      <AcademyCourseDetailModal
        detail={detail}
        branches={branches}
        courseFields={courseFields}
        categoryOptions={categoryOptions}
        levelOptions={allLevelOptions}
        formatMoney={formatMoney}
        onClose={() => setDetail(null)}
      />
      <AcademyCourseFormModal
        open={open}
        form={form}
        editing={editing}
        branches={branches}
        courseFields={courseFields}
        categoryOptions={categoryOptions}
        levelOptions={formLevelOptions}
        currencySymbol={currencySymbol}
        saving={saving}
        onCancel={() => setOpen(false)}
        onSubmit={() => void save()}
      />
      <Modal
        title="Danh mục khóa học"
        open={catOpen}
        onCancel={() => {
          setCatOpen(false)
          void queryClient.invalidateQueries({ queryKey: getGetLookupListsAdminQueryKey() })
        }}
        footer={null}
        width="min(1200px, calc(100vw - 24px))"
        destroyOnHidden
      >
        {academyCatList ? (
          <LookupItemsManager listId={academyCatList.id} />
        ) : (
          <Alert
            type="warning"
            showIcon
            message="Chưa có danh mục academy.categories"
            description="Danh mục khóa học chưa được khởi tạo trên hệ thống nên đang dùng bộ danh mục mặc định."
          />
        )}
      </Modal>
    </>
  )
}
