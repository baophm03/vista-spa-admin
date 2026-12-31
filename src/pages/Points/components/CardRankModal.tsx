import { useEffect, useState } from 'react'
import { Alert, Button, ColorPicker, Form, Input, InputNumber, Modal, Select, Switch } from 'antd'
import type { FormInstance } from 'antd'
import { BgColorsOutlined } from '@ant-design/icons'
import { message } from 'antd'
import ServiceImageField from '@/components/ServiceImageField'
import { resolveFileSrc, useFileUrlMap } from '@/hooks/useFileUrl'
import { RANK_HINT, VALIDITY_META, normalizeHex, type CardRankRow } from './constants'

export const DEFAULT_RANK_COLORS = ['#8A6A1F', '#1E6FD0', '#C07A10', '#2B77C9', '#A11E42']
const FALLBACK_COLOR = DEFAULT_RANK_COLORS[0]

function parsePickerHex(color: unknown, fallbackHex?: string): string {
  const obj = color as { toHexString?: () => string; cleared?: boolean } | null | undefined
  if (obj?.cleared) return FALLBACK_COLOR
  const raw = typeof obj?.toHexString === 'function' ? obj.toHexString() : (fallbackHex ?? '')
  const clean = raw.trim().replace(/^#/, '')
  const six = clean.length === 8 ? clean.slice(0, 6) : clean
  return normalizeHex(six) ?? FALLBACK_COLOR
}

interface Props {
  open: boolean
  editing: CardRankRow | null
  form: FormInstance
  saving: boolean
  onCancel: () => void
  onSubmit: () => void
}

/** Đọc màu chủ đạo từ ảnh thẻ (canvas: thu nhỏ về 64px, lấy pixel trung bình có weight). */
async function extractDominantColor(src: string): Promise<string> {
  const img = new Image()
  img.crossOrigin = 'anonymous'
  await new Promise<void>((resolve, reject) => {
    img.onload = () => resolve()
    img.onerror = () => reject(new Error('Không đọc được ảnh'))
    img.src = src
  })
  const size = 64
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Trình duyệt không hỗ trợ canvas')
  ctx.drawImage(img, 0, 0, size, size)
  const { data } = ctx.getImageData(0, 0, size, size)
  let r = 0, g = 0, b = 0, count = 0
  for (let i = 0; i < data.length; i += 4) {
    const alpha = data[i + 3]
    if (alpha < 128) continue
    const pr = data[i], pg = data[i + 1], pb = data[i + 2]
    // Bỏ pixel gần trắng/đen để lấy đúng màu chủ đạo của thẻ
    const max = Math.max(pr, pg, pb), min = Math.min(pr, pg, pb)
    if (max > 245 && min > 235) continue
    if (max < 12) continue
    r += pr; g += pg; b += pb; count++
  }
  if (!count) throw new Error('Không tìm được màu chủ đạo trong ảnh')
  const to2 = (v: number) => Math.round(v / count).toString(16).padStart(2, '0')
  return `#${to2(r)}${to2(g)}${to2(b)}`.toUpperCase()
}

export default function CardRankModal({ open, editing, form, saving, onCancel, onSubmit }: Props) {
  const fileUrlMap = useFileUrlMap()
  const imageFileId = Form.useWatch('image_file_id', form)
  const imageSrc = resolveFileSrc(fileUrlMap, imageFileId)
  const [extracting, setExtracting] = useState(false)

  useEffect(() => {
    if (!open) setExtracting(false)
  }, [open])

  const pickColorFromImage = async () => {
    if (!imageSrc) return
    setExtracting(true)
    try {
      const hex = await extractDominantColor(imageSrc)
      form.setFieldsValue({ color: hex })
      message.success(`Đã lấy màu ${hex} từ ảnh thẻ`)
    } catch (err) {
      message.error((err as Error)?.message ?? 'Không lấy được màu từ ảnh')
    } finally {
      setExtracting(false)
    }
  }

  return (
    <Modal
      title={editing ? `Sửa hạng: ${editing.name}` : 'Thêm hạng thẻ'}
      open={open}
      onCancel={onCancel}
      onOk={onSubmit}
      confirmLoading={saving}
      okText="Lưu" cancelText="Hủy"
      width="min(880px, calc(100vw - 24px))"
    >
      <Form form={form} layout="vertical" className="points-form points-rank-form">
        <fieldset>
          <legend>Thông tin hạng</legend>
          <div className="points-rank-grid points-rank-identity">
            <Form.Item name="name" label="Tên hạng" rules={[{ required: true, message: 'Nhập tên hạng' }]}>
              <Input maxLength={255} placeholder="VD: Bạc" />
            </Form.Item>
            <Form.Item
              name="code" label="Mã hạng"
              rules={editing ? undefined : [{ required: true, message: 'Nhập mã hạng' }]}
              extra={editing ? 'Mã hạng cố định' : undefined}
            >
              <Input maxLength={50} placeholder="VD: SILVER" disabled={!!editing} />
            </Form.Item>
            <Form.Item name="sort_order" label="Thứ tự hiển thị" rules={[{ required: true, message: 'Nhập thứ tự' }]}>
              <InputNumber min={0} precision={0} />
            </Form.Item>
          </div>
        </fieldset>

        <fieldset>
          <legend>Thiết kế thẻ</legend>
          <div className="points-rank-grid points-rank-design">
            <Form.Item label="Ảnh mặt trước">
              <div role="group" aria-label="Ảnh mặt trước">
                <Form.Item name="image_file_id" noStyle>
                  <ServiceImageField allowReplace fit="contain" previewSize={{ width: 168, height: 96 }} />
                </Form.Item>
              </div>
            </Form.Item>
            <Form.Item label="Ảnh mặt sau">
              <div role="group" aria-label="Ảnh mặt sau">
                <Form.Item name="back_image_file_id" noStyle>
                  <ServiceImageField allowReplace fit="contain" previewSize={{ width: 168, height: 96 }} />
                </Form.Item>
              </div>
            </Form.Item>
            <div className="points-rank-color">
              <Form.Item
                name="color"
                label="Màu thẻ"
                getValueProps={(value) => ({
                  value: (typeof value === 'string' && normalizeHex(value)) || FALLBACK_COLOR,
                })}
                getValueFromEvent={(color: unknown, hex: string) => parsePickerHex(color, hex)}
              >
                <ColorPicker
                  format="hex"
                  disabledFormat
                  showText
                  disabledAlpha
                  presets={[{ label: 'Gợi ý', colors: DEFAULT_RANK_COLORS }]}
                />
              </Form.Item>
              {imageSrc && (
                <Button
                  icon={<BgColorsOutlined />}
                  title="Lấy màu từ mặt trước"
                  aria-label="Lấy màu từ mặt trước"
                  loading={extracting}
                  onClick={() => void pickColorFromImage()}
                />
              )}
            </div>
          </div>
        </fieldset>

        <fieldset>
          <legend>Điều kiện và quyền lợi</legend>
          {editing && <Alert className="points-rank-hint" type="info" showIcon message={RANK_HINT} />}
          <div className="points-rank-grid points-rank-pricing">
            <Form.Item name="min_spent" label="Chi tiêu tối thiểu (₫)" rules={[{ required: true, message: 'Nhập ngưỡng tối thiểu' }]}>
              <InputNumber min={0} precision={0} placeholder="VD: 25000000" />
            </Form.Item>
            <Form.Item name="max_spent" label="Chi tiêu tối đa (₫)">
              <InputNumber min={0} precision={0} placeholder="Không giới hạn" />
            </Form.Item>
            <Form.Item name="discount_percent" label="Giảm giá (%)" extra="Tính vào trần xếp chồng ưu đãi">
              <InputNumber min={0} max={100} precision={0} placeholder="VD: 10" />
            </Form.Item>
          </div>
          <div className="points-rank-grid points-rank-validity">
            <Form.Item name="validity" label="Hiệu lực thẻ" rules={[{ required: true, message: 'Chọn hiệu lực' }]}>
              <Select options={Object.entries(VALIDITY_META).map(([value, meta]) => ({ value, label: meta.label }))} />
            </Form.Item>
            <Form.Item name="auto_assign" label="Tự gán hạng" valuePropName="checked" extra="Tự xét hạng khi khách đạt ngưỡng chi tiêu.">
              <Switch />
            </Form.Item>
          </div>
          <Form.Item name="benefits" label="Quyền lợi">
            <Input.TextArea rows={2} maxLength={2000} placeholder="Mô tả quyền lợi của hạng thẻ" />
          </Form.Item>
        </fieldset>
      </Form>
    </Modal>
  )
}
