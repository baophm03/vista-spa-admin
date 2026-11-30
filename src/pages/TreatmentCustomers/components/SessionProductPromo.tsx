import { Card, Empty, InputNumber, Segmented, Select, Space, Typography } from 'antd'
import type { SessionProductRow } from './constants'

export type ProductPromoMode = 'none' | 'manual' | 'voucher'
export type ProductManualType = 'percent' | 'amount'

export interface ProductVoucherOption {
  source: 'USER_VOUCHER' | 'VOUCHER_CUSTOMER'
  ref_id: string
  title: string
  discount_amount: number
  eligible: boolean
  ineligible_reason?: string | null
}

export const productVoucherKey = (voucher: Pick<ProductVoucherOption, 'source' | 'ref_id'>) => `${voucher.source}:${voucher.ref_id}`

export interface SessionProductPromoProps {
  items: SessionProductRow[]
  soldSubtotal: number
  productDiscount: number
  formatMoney: (value: unknown) => string
  currencySymbol: string
  mode: ProductPromoMode
  onModeChange: (mode: ProductPromoMode) => void
  manualType: ProductManualType
  onManualTypeChange: (type: ProductManualType) => void
  manualValue: number | null
  onManualValueChange: (value: number | null) => void
  vouchers: ProductVoucherOption[]
  vouchersLoading: boolean
  voucherKey: string | null
  onVoucherKeyChange: (key: string | null) => void
}

export const itemLineTotal = (item: SessionProductRow) => Number(item.product?.price ?? 0) * Number(item.quantity ?? 1)

/** Sản phẩm đi kèm của buổi (giá + ưu đãi riêng cho sản phẩm) trong màn thanh toán buổi */
export default function SessionProductPromo(props: SessionProductPromoProps) {
  const { items, soldSubtotal, productDiscount, formatMoney, currencySymbol, mode, vouchers } = props
  if (!items.length) return null

  return (
    <Card size="small" title="Sản phẩm đi kèm — ưu đãi riêng cho sản phẩm" className="mb-4!">
      <Space direction="vertical" size={6} className="w-full!">
        {items.map((item) => (
          <div key={item.id ?? `${item.product_id}:${item.type}`} style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
            <Typography.Text>
              {item.product?.name ?? '—'} × {item.quantity}
              <Typography.Text type="secondary"> · {item.type === 'SOLD' ? 'Mua kèm' : 'Tặng kèm'}</Typography.Text>
            </Typography.Text>
            <Typography.Text strong={item.type === 'SOLD'} type={item.type === 'SOLD' ? undefined : 'secondary'}>
              {item.type === 'SOLD' ? formatMoney(itemLineTotal(item)) : formatMoney(0)}
            </Typography.Text>
          </div>
        ))}
      </Space>

      {soldSubtotal > 0 ? (
        <div className="mt-3">
          <Segmented<ProductPromoMode>
            block
            value={mode}
            onChange={props.onModeChange}
            options={[
              { value: 'none', label: 'Không ưu đãi' },
              { value: 'manual', label: 'Giảm trực tiếp' },
              { value: 'voucher', label: 'Voucher sản phẩm' },
            ]}
          />
          {mode === 'manual' && (
            <Space.Compact className="mt-3 w-full!">
              <InputNumber
                min={0}
                max={props.manualType === 'percent' ? 100 : soldSubtotal}
                value={props.manualValue}
                onChange={props.onManualValueChange}
                placeholder={props.manualType === 'percent' ? 'Nhập %' : 'Nhập số tiền'}
                className="w-full!"
              />
              <Select
                value={props.manualType}
                onChange={props.onManualTypeChange}
                style={{ width: 90 }}
                options={[
                  { value: 'percent', label: '%' },
                  { value: 'amount', label: currencySymbol },
                ]}
              />
            </Space.Compact>
          )}
          {mode === 'voucher' && (
            <Select
              className="mt-3 w-full!"
              allowClear
              loading={props.vouchersLoading}
              value={props.voucherKey ?? undefined}
              onChange={(value) => props.onVoucherKeyChange(value ?? null)}
              placeholder={vouchers.length ? 'Chọn voucher sản phẩm của khách' : 'Khách chưa có voucher sản phẩm'}
              notFoundContent={<Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Không có voucher" />}
              options={vouchers.map((voucher) => ({
                value: productVoucherKey(voucher),
                disabled: !voucher.eligible,
                label: voucher.eligible
                  ? `${voucher.title} (-${formatMoney(voucher.discount_amount)})`
                  : `${voucher.title} — ${voucher.ineligible_reason ?? 'không áp dụng được'}`,
              }))}
            />
          )}
          {productDiscount > 0 && (
            <Typography.Text type="success" className="mt-2 block">Giảm cho sản phẩm: -{formatMoney(productDiscount)}</Typography.Text>
          )}
        </div>
      ) : (
        <Typography.Text type="secondary" className="mt-2 block">Sản phẩm tặng kèm không tính tiền.</Typography.Text>
      )}
    </Card>
  )
}
