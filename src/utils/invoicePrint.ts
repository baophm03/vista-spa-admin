/**
 * Phiếu in hóa đơn dựng hoàn toàn phía FE (trước đây BE trả HTML sẵn qua /invoices/{id}/print/admin).
 * FE gọi API lấy data (detail + payments + branches) rồi build HTML ở đây, in bằng hộp thoại của trình duyệt.
 * Template port faithful từ vista-spa-be/src/services/invoiceService.ts (đã xóa).
 */

interface InvoiceBranchInfo {
  name?: string | null
  address?: string | null
  phone?: string | null
}

interface InvoicePaymentLike {
  paid_at?: string | null
  method?: string | null
  amount?: number | null
  note?: string | null
  voided_at?: string | null
}

interface InvoiceItemLike {
  product_name?: string | null
  qty?: number | null
  price?: number | null
  subtotal?: number | null
}

function esc(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

function money(value: unknown): string {
  const num = Number(value) || 0

  return num.toLocaleString('vi-VN') + ' ₫'
}

function methodLabel(value: unknown, labels: Record<string, string>): string {
  const raw = String(value ?? '').trim()

  return labels[raw.toUpperCase()] || raw || '—'
}

interface InvoiceDocument {
  pageTitle: string
  /** URL ảnh logo đầy đủ (imageEndpoint + path file) — ảnh remote nên chờ load xong mới mở hộp thoại in */
  logoUrl: string | null
  branch: InvoiceBranchInfo
  /** Tên thương hiệu — dùng khi không có thông tin cơ sở */
  brandName: string
  date?: string | Date | null
  /** Phần thân phiếu (bảng thông tin khách, hàng hóa, tổng tiền…) — đã escape */
  body: string
}

/** Khung HTML phiếu in dùng chung (logo, cơ sở, tiêu đề, nút In, tự mở hộp thoại in) */
function renderInvoiceDocument(doc: InvoiceDocument): string {
  return `<!doctype html>
<html lang="vi">
<head>
<meta charset="utf-8" />
<title>${esc(doc.pageTitle)}</title>
<style>
	@page { margin: 4mm; }
	* { box-sizing: border-box; }
	body { font-family: "Segoe UI", Arial, sans-serif; color: #111; margin: 0; padding: 8px; font-size: 12px; }
	.logo { display: block; max-width: 100%; width: 144px; height: 108px; object-fit: contain; margin: 0 auto 16px; }
	.items th, .items td { border: 1.5px solid #000; color: #000; font-weight: 700; padding: 4px; overflow-wrap: anywhere; }
	.items th { background: none; text-align: center; }
	.items td:first-child { text-align: center; }
	.items td.num { overflow-wrap: normal; }
	.summary { width: auto; max-width: 100%; margin: 8px 0 0 auto; }
	.summary td { border: none; padding: 2px 4px; font-weight: 700; }
	.summary td:first-child { text-align: right; }
	.summary td:last-child { padding-left: 16px; }
	.summary .amount-due td { border-top: 1px solid #111; padding-top: 4px; }
	.thanks { text-align: center; margin: 20px 0 0; font-style: italic; }
	.sub { text-align: center; color: #555; font-size: 11px; margin-bottom: 8px; }
	.branch { color: #111; font-weight: 700; font-size: 12px; }
	.title { text-align: center; font-weight: 700; font-size: 14px; text-transform: uppercase; margin: 12px 0 2px; }
	.date { text-align: center; margin: 0 0 6px; }
	table { width: 100%; border-collapse: collapse; margin: 6px 0; }
	th, td { border: 1px solid #bbb; padding: 4px 6px; text-align: left; vertical-align: top; }
	th { background: #f2f2f2; }
	.kv td { border: none; padding: 1.5px 0; }
	.kv td { color: #000; font-weight: 700; }
	.kv td:first-child { width: 40%; padding-right: 8px; }
	.kv td:last-child { text-align: right; }
	.items th { white-space: nowrap; }
	.items th:first-child, .items td:first-child { width: 12%; }
	.items th:last-child, .items td:last-child { width: 30%; }
	.num { text-align: right; white-space: nowrap; }
	.total td { font-weight: 700; }
	.terms { font-size: 10.5px; color: #444; }
	/* Thanh công cụ nằm trong luồng hiển thị (không fixed) để không đè lên tiêu đề phiếu */
	.no-print { display: flex; justify-content: flex-end; gap: 8px; margin-bottom: 10px; }
	.no-print button { padding: 6px 14px; font-size: 13px; cursor: pointer; }
	/* Đặt sau .no-print để thắng quy tắc hiển thị khi in */
	@media print { .no-print { display: none !important; } }
</style>
</head>
<body>
<div class="no-print">
	<button onclick="window.print()">In phiếu</button>
</div>
${doc.logoUrl ? `<img class="logo" src="${esc(doc.logoUrl)}" alt="" />` : ''}
<div class="sub branch">${esc(doc.branch.name || doc.brandName)}${doc.branch.address ? '<br />' + esc(doc.branch.address) : ''}${doc.branch.phone ? '<br />ĐT: ' + esc(doc.branch.phone) : ''}</div>
<div class="title">Phiếu thanh toán</div>
${doc.date ? `<p class="date">Ngày ${new Date(doc.date).toLocaleDateString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' })}</p>` : ''}
${doc.body}
<p class="thanks">Xin cảm ơn Quý khách và hẹn gặp lại!</p>
<script>
	window.addEventListener('load', () => {
		// Logo là ảnh remote — chờ ảnh load xong (tối đa 3s) rồi mới mở hộp thoại in
		const start = Date.now()
		const tick = () => {
			const pending = Array.from(document.images).some((img) => !img.complete)
			if (!pending || Date.now() - start > 3000) return setTimeout(() => window.print(), 200)
			setTimeout(tick, 100)
		}
		tick()
	})
</script>
</body>
</html>`
}

interface TreatmentInvoiceInput {
  /** CustomerTreatment từ GET /treatment-customers/{id}/admin (kèm runtime fields user/package_type) */
  treatment: {
    created_at?: string | null
    total_amount?: number | null
    discount_amount?: number | null
    points_discount?: number | null
    paid_amount?: number | null
    debt_amount?: number | null
    sessions_total?: number | null
    sessions_bonus?: number | null
    sessions_used?: number | null
    expires_at?: string | null
    package_snapshot?: Record<string, unknown> | null
    user?: { full_name?: string | null; display_name?: string | null; zalo_name?: string | null; phone?: string | null; customer_code?: string | null; id?: string } | null
    user_id?: string | null
    package_type?: { has_warranty?: boolean } | null
  }
  /** PaymentLog[] từ GET /treatment-customers/{id}/payments/admin — lọc voided_at */
  payments: InvoicePaymentLike[]
  /** Thông tin cơ sở (branch từ GET /branches/admin) — thiếu thì header chỉ hiện brand name */
  branch?: InvoiceBranchInfo | null
  brandName: string
  logoUrl: string | null
  methodLabels: Record<string, string>
}

/** Phiếu thanh toán gói liệu trình — cấu trúc và nội dung khớp mẫu BE cũ */
export function buildTreatmentInvoiceHtml(input: TreatmentInvoiceInput): string {
  const t = input.treatment
  const profile = t.user ?? {}
  const customerName = [profile.full_name, profile.display_name, profile.zalo_name]
    .find((name): name is string => typeof name === 'string' && name.trim().length > 0)?.trim()
  const snapshot = (t.package_snapshot ?? {}) as { name?: unknown; warranty_text?: unknown }
  const itemName = (typeof snapshot.name === 'string' && snapshot.name) || '—'
  const gross = Number(t.total_amount) || 0
  const discount = Number(t.discount_amount) || 0
  const points = Number(t.points_discount) || 0
  const payments = input.payments.filter((p) => !p.voided_at)
  const warrantyText = String(snapshot.warranty_text ?? '').trim()
  const hasWarranty = t.package_type?.has_warranty === true

  const paymentRows = payments.length
    ? payments
        .map(
          (p) => `
			<tr>
				<td>${esc(p.paid_at ? new Date(p.paid_at).toLocaleDateString('vi-VN') : '')}</td>
				<td>${esc(methodLabel(p.method, input.methodLabels))}</td>
				<td class="num">${money(p.amount)}</td>
				<td>${esc(p.note || '')}</td>
			</tr>`,
        )
        .join('')
    : ''

  const body = `<table class="kv">
	<tr><td>Khách hàng:</td><td><b>${esc(customerName || 'Chưa có tên')}</b></td></tr>
	<tr><td>Số điện thoại:</td><td>${esc(profile.phone || '—')}</td></tr>
	<tr><td>Mã khách hàng:</td><td>${esc(profile.customer_code || t.user_id || '—')}</td></tr>
	<tr><td>Tổng số buổi:</td><td>${t.sessions_total ?? '—'} buổi${Number(t.sessions_bonus) > 0 ? ` (tặng ${t.sessions_bonus} buổi)` : ''}</td></tr>
	<tr><td>Đã thực hiện:</td><td>${t.sessions_used ?? 0} buổi</td></tr>
	${t.expires_at ? `<tr><td>Thời hạn sử dụng:</td><td>${new Date(t.expires_at).toLocaleDateString('vi-VN')}</td></tr>` : ''}
</table>
<table class="items">
	<thead><tr><th>STT</th><th>Sản phẩm / Dịch vụ</th><th class="num">Thành tiền</th></tr></thead>
	<tbody><tr><td>1</td><td><b>${esc(itemName)}</b></td><td class="num">${money(gross)}</td></tr></tbody>
</table>
<table class="summary">
	<tr><td>Tổng tiền hàng / dịch vụ</td><td class="num">${money(gross)}</td></tr>
	<tr><td>Chiết khấu</td><td class="num">${discount > 0 ? '- ' : ''}${money(discount)}</td></tr>
	${points > 0 ? `<tr><td>Điểm quy đổi</td><td class="num">- ${money(points)}</td></tr>` : ''}
	<tr class="total"><td>Tổng thanh toán</td><td class="num">${money(Math.max(0, gross - discount - points))}</td></tr>
	<tr class="total"><td>Đã thanh toán</td><td class="num">${money(t.paid_amount)}</td></tr>
	<tr class="total amount-due"><td>Còn lại</td><td class="num">${money(t.debt_amount)}</td></tr>
</table>
${paymentRows ? `<table>
	<tr><th>Ngày</th><th>Phương thức</th><th>Số tiền</th><th>Ghi chú</th></tr>
	${paymentRows}
</table>` : ''}
${hasWarranty && warrantyText ? `<div class="title">Cam kết bảo hành</div><div class="terms">${esc(warrantyText)}</div>` : ''}
`

  return renderInvoiceDocument({
    pageTitle: `Phiếu in — ${customerName || 'Khách hàng'} — ${itemName === '—' ? 'Gói liệu trình' : itemName}`,
    logoUrl: input.logoUrl,
    branch: input.branch ?? {},
    brandName: input.brandName,
    date: t.created_at,
    body,
  })
}

interface OrderInvoiceInput {
  /** ProductOrderRow từ GET /product-orders/admin (kèm items) */
  order: {
    code?: string | null
    customer_name?: string | null
    phone?: string | null
    address?: string | null
    note?: string | null
    created_at?: string | null
    subtotal_amount?: number | null
    discount_amount?: number | null
    voucher_title_snapshot?: string | null
    total_amount?: number | null
    items?: InvoiceItemLike[] | null
  }
  branch?: InvoiceBranchInfo | null
  brandName: string
  logoUrl: string | null
}

/** Phiếu thanh toán đơn hàng sản phẩm — cấu trúc và nội dung khớp mẫu BE cũ */
export function buildOrderInvoiceHtml(input: OrderInvoiceInput): string {
  const data = input.order
  const items = data.items ?? []
  const subtotal = Number(data.subtotal_amount) || items.reduce((sum, item) => sum + (Number(item.subtotal) || 0), 0)
  const discount = Number(data.discount_amount) || 0

  const itemRows = items
    .map(
      (item, index) => `
		<tr>
			<td>${index + 1}</td>
			<td><b>${esc(item.product_name || 'Sản phẩm')}</b><br />${esc(item.qty ?? 0)} × ${money(item.price)}</td>
			<td class="num">${money(item.subtotal)}</td>
		</tr>`,
    )
    .join('')

  const body = `<table class="kv">
	<tr><td>Mã đơn hàng:</td><td><b>${esc(data.code || '—')}</b></td></tr>
	<tr><td>Khách hàng:</td><td><b>${esc(data.customer_name || 'Chưa có tên')}</b></td></tr>
	<tr><td>Số điện thoại:</td><td>${esc(data.phone || '—')}</td></tr>
	${data.address ? `<tr><td>Địa chỉ:</td><td>${esc(data.address)}</td></tr>` : ''}
	${data.note ? `<tr><td>Ghi chú:</td><td>${esc(data.note)}</td></tr>` : ''}
</table>
<table class="items">
	<thead><tr><th>STT</th><th>Sản phẩm / Dịch vụ</th><th class="num">Thành tiền</th></tr></thead>
	<tbody>${itemRows || '<tr><td>—</td><td>Đơn hàng chưa có sản phẩm</td><td class="num">' + money(0) + '</td></tr>'}</tbody>
</table>
<table class="summary">
	<tr><td>Tổng tiền hàng</td><td class="num">${money(subtotal)}</td></tr>
	<tr><td>Giảm từ voucher${data.voucher_title_snapshot ? ' (' + esc(data.voucher_title_snapshot) + ')' : ''}</td><td class="num">${discount > 0 ? '- ' : ''}${money(discount)}</td></tr>
	<tr class="total amount-due"><td>Khách cần trả</td><td class="num">${money(data.total_amount)}</td></tr>
</table>
`

  return renderInvoiceDocument({
    pageTitle: `Phiếu in — ${data.customer_name || 'Khách hàng'} — Đơn ${data.code || ''}`.trim(),
    logoUrl: input.logoUrl,
    branch: input.branch ?? {},
    brandName: input.brandName,
    date: data.created_at,
    body,
  })
}
