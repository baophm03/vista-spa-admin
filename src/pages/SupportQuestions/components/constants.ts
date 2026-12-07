export const STATUS_META: Record<string, { label: string; color: string }> = {
  NEW: { label: 'Chưa xử lý', color: 'processing' },
  DONE: { label: 'Đã xử lý', color: 'success' },
}

export const STATUS_FILTER_OPTIONS = Object.entries(STATUS_META).map(([value, meta]) => ({ value, label: meta.label }))
