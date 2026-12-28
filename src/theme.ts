import type { ThemeConfig } from 'antd'

export const brandColors = {
  primary: '#8E63A9',
  tertiary: '#FFD700',
  secondary: '#D01A7E',
  text: '#292331',
  textSecondary: '#6F7071',
  success: '#16A34A',
  warning: '#D97706',
  danger: '#DC2626',
}

export const theme: ThemeConfig = {
  token: {
    fontFamily: "'Be Vietnam Pro', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
    colorPrimary: brandColors.primary,
    colorInfo: brandColors.primary,
    colorLink: brandColors.primary,
    colorText: brandColors.text,
    colorTextSecondary: brandColors.textSecondary,
    colorBgLayout: 'var(--brand-bg)',
    colorSuccess: brandColors.success,
    colorWarning: brandColors.warning,
    colorError: brandColors.danger,
    colorBorder: '#E2E8F0',
    colorBorderSecondary: '#E2E8F0',
    borderRadius: 8,
    borderRadiusSM: 8,
    borderRadiusLG: 8,
    controlHeight: 40,
    controlOutlineWidth: 0,
  },
  components: {
    Button: {
      primaryShadow: 'none',
      defaultShadow: 'none',
      dangerShadow: 'none',
    },
    Layout: {
      headerHeight: 64,
      headerPadding: '0 24px',
    },
    Tabs: {
      itemSelectedColor: 'var(--brand-secondary-ink)',
      itemHoverColor: 'var(--brand-secondary-ink)',
      inkBarColor: 'var(--brand-secondary-ink)',
    },
    Menu: {
      itemHeight: 44,
      itemMarginInline: 12,
      itemBorderRadius: 8,
      groupTitleFontSize: 11,
    },
    Card: {
      paddingLG: 24,
      borderRadiusLG: 8,
    },
    Table: {
      headerBg: 'var(--brand-tint)',
      headerColor: 'var(--brand-dark)',
      headerSplitColor: 'transparent',
      headerBorderRadius: 0,
      rowHoverBg: 'var(--brand-hover)',
      cellPaddingBlock: 13,
      borderRadiusLG: 8,
    },
  },
}
