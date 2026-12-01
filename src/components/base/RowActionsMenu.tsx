import { Button, Dropdown } from 'antd'
import type { MenuProps } from 'antd'
import { isValidElement } from 'react'
import type { ReactNode } from 'react'
import { DownOutlined, EyeOutlined, MoreOutlined } from '@ant-design/icons'

export interface RowActionItem {
  key: string
  label: ReactNode
  icon?: ReactNode
  danger?: boolean
  disabled?: boolean
  /** Đánh dấu hành động "xem chi tiết" — luôn hiển thị nút icon con mắt ra ngoài. */
  view?: boolean
}

interface RowActionsMenuProps {
  items: RowActionItem[]
  onSelect: (key: string) => void
  dropdownOnly?: boolean
  /** Gom mọi hành động vào menu nhưng nút chỉ là 3 chấm nhỏ, không nhãn. */
  compact?: boolean
  disabled?: boolean
  ariaLabel?: string
}

function isEyeIcon(icon: ReactNode): boolean {
  return isValidElement(icon) && (icon.type === EyeOutlined)
}

/** Hành động "xem chi tiết": item được đánh dấu `view`, key 'view', hoặc icon là EyeOutlined. */
function isViewAction(item: RowActionItem): boolean {
  return item.view === true || item.key === 'view' || isEyeIcon(item.icon)
}

/** Cột hành động chuẩn hóa:
 *  - Hành động xem chi tiết (mắt) luôn ở ngoài, kế bên nút chấm chấm.
 *  - Mọi hành động còn lại gom vào nút chấm chấm (dropdown) để cột
 *    Hành động luôn gọn (~64px), không bị tràn khi bảng nhiều cột.
 *  Tự chặn click lan lên dòng (onRow). */
export default function RowActionsMenu({ items, onSelect, dropdownOnly = false, compact = false, disabled, ariaLabel }: RowActionsMenuProps) {
  if (items.length === 0) return null
  const allInMenu = dropdownOnly || compact
  const viewItems = allInMenu ? [] : items.filter(isViewAction)
  const rest = allInMenu ? items : items.filter((item) => !isViewAction(item))
  const plain = rest.filter((item) => typeof item.key === 'string')
  if (viewItems.length === 0 && rest.length === 0) return null

  const menuItems = rest.map(({ key, label, icon, danger, disabled }) => ({ key, label, icon, danger, disabled })) as MenuProps['items']

  return (
    <span
      style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}
      onClick={(event) => event.stopPropagation()}
    >
      {viewItems.map((item) => (
        <Button
          key={item.key}
          size="small"
          icon={<EyeOutlined />}
          aria-label={typeof item.label === 'string' ? item.label : 'Xem chi tiết'}
          title={typeof item.label === 'string' ? item.label : undefined}
          onClick={() => onSelect(item.key)}
        />
      ))}
      {plain.length === 0 ? null : (
        <Dropdown
          trigger={['click']}
          menu={{
            items: menuItems,
            onClick: ({ key }) => {
              if (!rest.find((item) => item.key === key)?.disabled) onSelect(key)
            },
          }}
        >
          <Button
            size={dropdownOnly ? 'middle' : 'small'}
            className={dropdownOnly ? 'row-actions-trigger' : undefined}
            disabled={disabled}
            icon={dropdownOnly ? <DownOutlined /> : <MoreOutlined />}
            iconPlacement={dropdownOnly ? 'end' : undefined}
            aria-label={ariaLabel ?? (dropdownOnly ? undefined : 'Thao tác khác')}
          >
            {dropdownOnly ? 'Thao tác' : null}
          </Button>
        </Dropdown>
      )}
    </span>
  )
}
