import { useCallback, useEffect, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Alert, Button, ColorPicker, Form, Input, InputNumber, Modal, Space, Tag, Typography, message } from 'antd'
import { ArrowDownOutlined, ArrowUpOutlined, EditOutlined, PlusOutlined } from '@ant-design/icons'
import { errorMessage, pickData } from '@/api/helpers'
import ListPagination from '@/components/base/ListPagination'
import RowActionsMenu from '@/components/base/RowActionsMenu'
import TableEmpty from '@/components/base/TableEmpty'
import ResponsiveTable from '@/components/base/ResponsiveTable'
import { paginateRows } from '@/utils/listTable'
import type { LookupItem } from '@/api/models/lookupItem'
import type { LookupList } from '@/api/models/lookupList'
import type { PostLookupListsIdItemsAdminBody } from '@/api/models/postLookupListsIdItemsAdminBody'
import type { PutLookupItemsIdAdminBody } from '@/api/models/putLookupItemsIdAdminBody'
import type { PutLookupListsIdAdminBody } from '@/api/models/putLookupListsIdAdminBody'
import { postLookupListsIdItemsAdmin, putLookupItemsIdAdmin } from '@/api/endpoints/lookup-items'
import { getGetConfigQueryKey } from '@/api/endpoints/config'
import { getGetLookupListsAdminQueryKey, getLookupListsIdAdmin, putLookupListsIdAdmin } from '@/api/endpoints/lookup-lists'
import { Can } from '@casl/react'

type LookupItemWithColor = LookupItem & { color?: string | null }

// Mã mục tự sinh từ nhãn: bỏ dấu, viết hoa, nối _; trùng thì thêm _2, _3…
function codeFromLabel(label: string, existingCodes: string[]): string {
  const base = label
    .replace(/đ/gi, 'd')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 40)
  const seed = base || `MUC_${Date.now().toString(36).toUpperCase()}`
  let code = seed
  let n = 2
  while (existingCodes.includes(code)) code = `${seed}_${n++}`
  return code
}

function normalizeLookupColor(value: unknown): string | null {
  if (typeof value !== 'string' || !value.trim()) return null
  const color = value.trim()
  const hex = color.match(/^#([\da-f]{3}|[\da-f]{6})$/i)
  if (hex) {
    const digits = hex[1].length === 3 ? [...hex[1]].map((digit) => digit + digit).join('') : hex[1]
    return `#${digits.toLowerCase()}`
  }
  const rgb = color.match(/^rgba?\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})(?:\s*,\s*[\d.]+)?\s*\)$/i)
  if (!rgb) return color
  const channels = rgb.slice(1, 4).map(Number)
  if (channels.some((channel) => channel > 255)) return color
  return `#${channels.map((channel) => channel.toString(16).padStart(2, '0')).join('')}`
}

/** Danh sách mục trong một lookup list: sắp thứ tự (drag + nút lên/xuống), thêm/sửa/ẩn mục. */
export default function LookupItemsManager({ listId }: { listId: string }) {
  const queryClient = useQueryClient()
  const [items, setItems] = useState<LookupItemWithColor[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [editing, setEditing] = useState<LookupItemWithColor | null>(null)
  const [open, setOpen] = useState(false)
  const [dragId, setDragId] = useState<string | null>(null)
  const [itemsPage, setItemsPage] = useState(1)
  const [form] = Form.useForm()

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const list = pickData<LookupList & { lookup_items?: LookupItemWithColor[] }>(await getLookupListsIdAdmin(listId))
      setItems((list?.lookup_items ?? []).slice().sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0) || a.code.localeCompare(b.code)))
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setLoading(false)
    }
  }, [listId])

  useEffect(() => { void load() }, [load])

  const color = Form.useWatch('color', form)

  const openEditor = (row?: LookupItemWithColor) => {
    setEditing(row ?? null)
    form.resetFields()
    form.setFieldsValue(row ? { ...row, color: normalizeLookupColor(row.color) } : { sort_order: items.length * 10, is_active: true, color: null })
    setOpen(true)
  }

  const save = async () => {
    const values = await form.validateFields()
    setSaving(true)
    try {
      const dto = { ...values, color: normalizeLookupColor(values.color) }
      if (editing) await putLookupItemsIdAdmin(editing.id, dto as unknown as PutLookupItemsIdAdminBody)
      else await postLookupListsIdItemsAdmin(listId, { ...dto, code: codeFromLabel(values.label, items.map((item) => item.code)) } as unknown as PostLookupListsIdItemsAdminBody)
      setOpen(false)
      message.success(editing ? 'Đã cập nhật mục chọn' : 'Đã thêm mục chọn')
      await load()
      void queryClient.invalidateQueries({ queryKey: getGetLookupListsAdminQueryKey() })
      void queryClient.invalidateQueries({ queryKey: getGetConfigQueryKey() })
    } catch (err) {
      message.error(errorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  const toggleActive = async (row: LookupItemWithColor) => {
    setSaving(true)
    try {
      // Ẩn/bật đi qua PUT is_active; DELETE giờ là xóa mềm thật (is_deleted).
      await putLookupItemsIdAdmin(row.id, { is_active: row.is_active === false } as PutLookupItemsIdAdminBody)
      message.success(row.is_active === false ? 'Đã bật lại mục chọn' : 'Đã ẩn mục chọn; dữ liệu cũ được giữ lại')
      await load()
      void queryClient.invalidateQueries({ queryKey: getGetLookupListsAdminQueryKey() })
      void queryClient.invalidateQueries({ queryKey: getGetConfigQueryKey() })
    } catch (err) {
      message.error(errorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  const persistOrder = async (sourceId: string, targetId: string) => {
    if (sourceId === targetId) return
    const from = items.findIndex((item) => item.id === sourceId)
    const to = items.findIndex((item) => item.id === targetId)
    if (from < 0 || to < 0) return
    const next = items.slice()
    const [moved] = next.splice(from, 1)
    next.splice(to, 0, moved)
    setItems(next)
    setSaving(true)
    try {
      // Backend nhận mảng ID; model orval gen sai kiểu string nên phải cast
      await putLookupListsIdAdmin(listId, { item_order: next.map((item) => item.id) } as unknown as PutLookupListsIdAdminBody)
      await load()
      void queryClient.invalidateQueries({ queryKey: getGetLookupListsAdminQueryKey() })
      void queryClient.invalidateQueries({ queryKey: getGetConfigQueryKey() })
    } catch (err) {
      message.error(errorMessage(err))
      await load()
    } finally {
      setSaving(false)
      setDragId(null)
    }
  }

  // Booleans đọc từ CASL ability một cách reactive qua children-as-function của <Can>
  return (
    <Can I="UPDATE" a="LOOKUP" passThrough>
      {({ ability }) => {
        const canUpdate = ability.can('UPDATE' as never, 'LOOKUP')
        const canDelete = ability.can('DELETE' as never, 'LOOKUP')
        return (
    <>
      <div className="toolbar-row mb-4 flex flex-wrap items-center justify-between gap-2 max-lg:mb-3">
        <Typography.Text type="secondary">Mã mục tự sinh từ nhãn hiển thị và không đổi sau khi tạo. Mục đã dùng chỉ có thể ẩn.</Typography.Text>
        {canUpdate && <Button type="primary" className="keep-label max-md:w-full" icon={<PlusOutlined />} onClick={() => openEditor()}>Thêm mục</Button>}
      </div>
      {error && <Alert className="mb-4! max-lg:mb-3!" type="error" showIcon message="Không tải được mục trong danh mục" description={error} action={<Button size="small" onClick={() => void load()}>Thử lại</Button>} />}
      <ResponsiveTable<LookupItemWithColor>
        rowKey="id"
        size="small"
        loading={loading}
        mobileTitleKey="label"
        dataSource={paginateRows(items, itemsPage, 10)}
        pagination={false}
        locale={{ emptyText: <TableEmpty description="Danh mục chưa có mục chọn nào" /> }}
        onRow={(row) => ({
          draggable: canUpdate && !saving,
          onDragStart: (event) => { setDragId(row.id); event.dataTransfer.effectAllowed = 'move' },
          onDragOver: (event) => event.preventDefault(),
          onDrop: (event) => { event.preventDefault(); if (dragId) void persistOrder(dragId, row.id) },
          onDragEnd: () => setDragId(null),
        })}
        columns={[
          { title: 'Mã', dataIndex: 'code', width: 150, render: (value: string) => <Typography.Text code>{value}</Typography.Text> },
          { title: 'Nhãn hiển thị', dataIndex: 'label', render: (value: string, row) => <Space><span style={{ width: 12, height: 12, borderRadius: 2, background: row.color || '#d9d9d9', display: 'inline-block' }} />{value}</Space> },
          { title: 'Màu', dataIndex: 'color', width: 110, render: (value?: string | null) => { const color = normalizeLookupColor(value); return color ? <Tag color={color}>{color.toUpperCase()}</Tag> : '—' } },
          { title: 'Thứ tự', dataIndex: 'sort_order', width: 90 },
          { title: 'Trạng thái', dataIndex: 'is_active', width: 120, render: (value?: boolean) => <Tag color={value === false ? 'default' : 'green'}>{value === false ? 'Đã ẩn' : 'Đang dùng'}</Tag> },
          ...(canUpdate || canDelete ? [{ title: 'Thao tác', key: 'actions', align: 'center' as const, width: 90, render: (_: unknown, row: LookupItemWithColor) => {
            // index là vị trí trong trang hiện tại; quy đổi về vị trí trong mảng items đầy đủ
            const globalIndex = items.findIndex((item) => item.id === row.id)
            const toggleItem = { key: 'toggle', label: row.is_active === false ? 'Bật lại' : 'Ẩn', danger: row.is_active !== false, disabled: saving }
            return (
            <RowActionsMenu
              items={[
                ...(canUpdate ? [
                  { key: 'up', icon: <ArrowUpOutlined />, label: 'Đưa lên', disabled: saving || globalIndex === 0 },
                  { key: 'down', icon: <ArrowDownOutlined />, label: 'Đưa xuống', disabled: saving || globalIndex === items.length - 1 },
                  { key: 'edit', icon: <EditOutlined />, label: 'Sửa' },
                ] : []),
                ...(row.is_active === false
                  ? (canUpdate ? [toggleItem] : [])
                  : (canDelete ? [toggleItem] : [])),
              ]}
              onSelect={(key) => {
                if (key === 'up') void persistOrder(row.id, items[globalIndex - 1].id)
                else if (key === 'down') void persistOrder(row.id, items[globalIndex + 1].id)
                else if (key === 'edit') openEditor(row)
                else if (key === 'toggle') void toggleActive(row)
              }}
            />
            )
          } }] : []),
        ]}
      />
      <ListPagination page={itemsPage} limit={10} total={items.length} onChange={setItemsPage} noun="mục danh mục" />
      <Modal
        title={editing ? 'Sửa mục chọn' : 'Thêm mục chọn'}
        open={open}
        onCancel={() => setOpen(false)}
        onOk={() => void save()}
        confirmLoading={saving}
        okText="Lưu"
        cancelText="Hủy"
        destroyOnHidden
      >
        <Form form={form} layout="vertical" style={{ marginTop: 16 }}>
          {editing && (
            <Form.Item name="code" label="Mã mục">
              <Input disabled />
            </Form.Item>
          )}
          <Form.Item name="label" label="Nhãn hiển thị" rules={[{ required: true, message: 'Nhập nhãn mục' }, { max: 100 }]}>
            <Input maxLength={100} />
          </Form.Item>
          <Form.Item name="color" label="Màu nhãn">
            <Space>
              <ColorPicker value={normalizeLookupColor(color) || '#8e63a9'} onChange={(selectedColor) => form.setFieldValue('color', selectedColor.toHexString())} />
              <Typography.Text type="secondary">{color || 'Chưa chọn màu'}</Typography.Text>
              <Button size="small" onClick={() => form.setFieldValue('color', null)}>Xóa màu</Button>
            </Space>
          </Form.Item>
          <Form.Item name="sort_order" label="Thứ tự hiển thị" rules={[{ required: true, type: 'number', min: 0, message: 'Nhập số nguyên không âm' }]}>
            <InputNumber min={0} precision={0} style={{ width: '100%' }} />
          </Form.Item>
        </Form>
      </Modal>
    </>
        )
      }}
    </Can>
  )
}
