import { Alert, Button } from 'antd'
import { isForbiddenError } from '@/api/helpers'
import ForbiddenNotice from '@/components/base/ForbiddenNotice'

export default function ServiceListState({ message, onRetry, error }: { message: string; onRetry: () => void; error?: unknown }) {
  if (isForbiddenError(error)) return <ForbiddenNotice className="service-list-error" error={error} />
  return (
    <Alert
      className="service-list-error"
      type="error"
      showIcon
      message={message}
      action={<Button onClick={onRetry}>Thử lại</Button>}
    />
  )
}
