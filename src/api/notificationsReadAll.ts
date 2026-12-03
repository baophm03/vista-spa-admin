// POST /notifications/admin/read-all — đánh dấu đã đọc TOÀN BỘ thông báo chưa đọc theo phạm vi (không giới hạn theo trang).
// Chưa có trong client orval nên gọi trực tiếp.
import { apiClient } from '@/api/mutator/custom-instance'

export type NotificationAudience = 'internal' | 'customer'

export const postNotificationsReadAllAdmin = async (
  audience?: NotificationAudience,
  filters?: { q?: string; event_key?: string },
) =>
  (await apiClient.post('/notifications/admin/read-all', undefined, {
    params: { ...(audience ? { audience } : {}), ...(filters?.q ? { q: filters.q } : {}), ...(filters?.event_key ? { event_key: filters.event_key } : {}) },
  })).data
