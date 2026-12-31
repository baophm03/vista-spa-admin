/**
 * Phiếu in hóa đơn dựng hoàn toàn phía FE (trước đây BE trả HTML sẵn qua /invoices/{id}/print/admin).
 * FE lấy chi tiết giao dịch và danh sách cơ sở để dựng phiếu in.
 * Template port faithful từ vista-spa-be/src/services/invoiceService.ts (đã xóa).
 */

import paymentQrUrl from '@/assets/invoice-payment-qr.png?inline'

interface InvoiceBranchInfo {
  name?: string | null
  address?: string | null
  phone?: string | null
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

function discountLabel(discount: number, subtotal: number): string {
  if (discount <= 0 || subtotal <= 0) return 'Chiết khấu:'

  return `Chiết khấu ${(100 * discount / subtotal).toLocaleString('vi-VN', { maximumFractionDigits: 2 })}%:`
}

function paymentQr(show: boolean): string {
  return show ? `<img class="payment-qr" src="${esc(paymentQrUrl)}" alt="Mã QR chuyển khoản" />` : ''
}

interface InvoiceDocument {
  pageTitle: string
  /** URL ảnh logo đầy đủ (imageEndpoint + path file) — ảnh remote nên chờ load xong mới mở hộp thoại in */
  logoUrl: string | null
  title: string
  branches: InvoiceBranchInfo[]
  /** Tên thương hiệu — dùng khi không có thông tin cơ sở */
  brandName: string
  date?: string | Date | null
  /** Số hóa đơn hiển thị dưới tiêu đề */
  code?: string | null
  /** Phần thân phiếu (bảng thông tin khách, hàng hóa, tổng tiền…) — đã escape */
  body: string
}

/** Khung HTML phiếu in dùng chung (logo, cơ sở, tiêu đề, nút In, tự mở hộp thoại in) */
function renderInvoiceDocument(doc: InvoiceDocument): string {
  const branches = doc.branches.filter((branch) => branch.address?.trim() || branch.name?.trim())
  const phones = [...new Set(doc.branches.map((branch) => branch.phone?.trim()).filter(Boolean))]

  const date = doc.date ? new Date(doc.date) : null
  const dateParts = date && !Number.isNaN(date.getTime()) ? new Intl.DateTimeFormat('vi-VN', {
    day: 'numeric',
    month: 'numeric',
    year: 'numeric',
    timeZone: 'Asia/Ho_Chi_Minh',
  }).formatToParts(date) : []
  const datePart = (type: Intl.DateTimeFormatPartTypes) => dateParts.find((part) => part.type === type)?.value

  return `<!doctype html>
<html lang="vi">
<head>
<meta charset="utf-8" />
<title>${esc(doc.pageTitle)}</title>
<style>
	@page { margin: 4mm; }
	* { box-sizing: border-box; }
	body { font-family: "Segoe UI", Arial, sans-serif; color: #111; margin: 0; padding: 8px; font-size: 12px; }
	.logo { display: block; max-width: 100%; width: 144px; height: 108px; object-fit: contain; margin: 0 auto 24px; filter: brightness(0); }
	.items th, .items td { border: 1.5px solid #000; color: #000; font-weight: 700; padding: 4px; overflow-wrap: anywhere; }
	.items th { background: none; text-align: center; }
	.items td:first-child { text-align: center; }
	.items td.num { overflow-wrap: normal; }
	.summary { width: auto; max-width: 100%; margin: 8px 0 0 auto; }
	.summary td { border: none; padding: 3px 4px; font-weight: 700; }
	.summary td:first-child { text-align: right; }
	.summary td:last-child { min-width: 104px; padding-left: 16px; }
	.thanks { text-align: center; margin: 20px 0 0; font-style: italic; }
	.sub { text-align: center; color: #555; font-size: 11px; margin-bottom: 8px; }
	.branch { color: #000; font-weight: 700; font-size: 12px; line-height: 1.2; max-width: 260px; margin: 0 auto 8px; overflow-wrap: anywhere; }
	.payment-qr { display: block; width: 144px; max-width: 100%; height: auto; margin: 22px auto 0; break-inside: avoid; }
	.title { text-align: center; font-weight: 700; font-size: 14px; text-transform: uppercase; margin: 12px 0 2px; }
	.date { text-align: center; margin: 0 0 6px; }
	table { width: 100%; border-collapse: collapse; margin: 6px 0; }
	th, td { border: 1px solid #bbb; padding: 4px 6px; text-align: left; vertical-align: top; }
	th { background: #f2f2f2; }
	.kv td { border: none; padding: 1.5px 0; }
	.kv td { color: #000; font-weight: 700; }
	.kv td:first-child { width: 40%; padding-right: 8px; }
	.kv td:last-child { text-align: right; }
	.info { font-size: 12px; font-weight: 700; line-height: 1.5; margin: 6px 0; overflow-wrap: anywhere; }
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
<div class="sub branch">
	${branches.length ? branches.map((branch, index) => `<div>${esc(branch.name?.trim() || `CS${index + 1}`)}: ${esc(branch.address?.trim() || branch.name?.trim())}</div>`).join('') : esc(doc.brandName)}
	${phones.length ? `<div>ĐT: ${esc(phones.join(' - '))}</div>` : ''}
</div>
<div class="title">${esc(doc.title)}</div>
${doc.code ? `<p class="date">Số HĐ: ${esc(doc.code)}</p>` : ''}
${dateParts.length ? `<p class="date">Ngày ${datePart('day')} tháng ${datePart('month')} năm ${datePart('year')}</p>` : ''}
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
    status?: string | null
    total_amount?: number | null
    discount_amount?: number | null
    points_discount?: number | null
    paid_amount?: number | null
    debt_amount?: number | null
    sessions_total?: number | null
    sessions_bonus?: number | null
    package_snapshot?: Record<string, unknown> | null
    user?: {
      full_name?: string | null
      display_name?: string | null
      zalo_name?: string | null
      phone?: string | null
      membership?: { card_rank?: { name?: string | null } | null } | null
    } | null
    package_type?: { has_warranty?: boolean } | null
  }
  branches: InvoiceBranchInfo[]
  brandName: string
  logoUrl: string | null
  /** Số thứ tự buổi đang thu (nếu là phiếu thu theo buổi) */
  paidSessionNo?: number | null
}

/** Phiếu thanh toán gói liệu trình — cấu trúc và nội dung khớp mẫu BE cũ */
export function buildTreatmentInvoiceHtml(input: TreatmentInvoiceInput): string {
  const t = input.treatment
  const profile = t.user ?? {}
  const customerName = [profile.full_name, profile.display_name, profile.zalo_name]
    .find((name): name is string => typeof name === 'string' && name.trim().length > 0)?.trim()
  const snapshot = (t.package_snapshot ?? {}) as { name?: unknown; warranty_text?: unknown }
  const baseName = (typeof snapshot.name === 'string' && snapshot.name) || '—'
  const totalSessions = (Number(t.sessions_total) || 0) + (Number(t.sessions_bonus) || 0)
  const showSessionNo = !!input.paidSessionNo && totalSessions !== 1
  const itemName = `${baseName}${showSessionNo ? ` — Buổi #${input.paidSessionNo}` : ''}`
  const gross = Number(t.total_amount) || 0
  const discount = Number(t.discount_amount) || 0
  const points = Number(t.points_discount) || 0
  const totalDiscount = discount + points
  const remaining = Math.max(0, Number(t.debt_amount) || 0)
  const warrantyText = String(snapshot.warranty_text ?? '').trim()
  const hasWarranty = t.package_type?.has_warranty === true

  const body = `<div class="info">
	<div>Khách hàng: ${esc((customerName || 'Chưa có tên').toLocaleUpperCase('vi-VN'))}</div>
	<div>Hạng thành viên: ${esc((profile.membership?.card_rank?.name?.trim() || '—').toLocaleUpperCase('vi-VN'))}</div>
</div>
<table class="items">
	<thead><tr><th>STT</th><th>Sản phẩm / Dịch vụ</th><th class="num">Thành tiền</th></tr></thead>
	<tbody><tr><td>1</td><td><b>${esc(itemName)}</b></td><td class="num">${money(gross)}</td></tr></tbody>
</table>
<table class="summary">
	<tr><td>Tổng tiền thanh toán:</td><td class="num">${money(gross)}</td></tr>
	<tr><td>${points > 0 ? 'Chiết khấu và điểm quy đổi:' : discountLabel(discount, gross)}</td><td class="num">${money(totalDiscount)}</td></tr>
	<tr><td>Tổng thanh toán:</td><td class="num">${money(Math.max(0, gross - totalDiscount))}</td></tr>
	<tr><td>Đã thanh toán:</td><td class="num">${money(t.paid_amount)}</td></tr>
	<tr><td>Còn lại:</td><td class="num">${money(remaining)}</td></tr>
	<tr><td>Tổng công nợ:</td><td class="num">${money(remaining)}</td></tr>
</table>
${paymentQr(t.status !== 'CANCELLED')}
${hasWarranty && warrantyText ? `<div class="title">Cam kết bảo hành</div><div class="terms">${esc(warrantyText)}</div>` : ''}
`

  return renderInvoiceDocument({
    pageTitle: `Phiếu in — ${customerName || 'Khách hàng'} — ${itemName === '—' ? 'Gói liệu trình' : itemName}`,
    logoUrl: input.logoUrl,
    title: 'Hóa đơn bán hàng',
    branches: input.branches,
    brandName: input.brandName,
    date: t.created_at,
    body,
  })
}

interface SessionInvoiceInput {
  treatment: TreatmentInvoiceInput['treatment']
  session: {
    session_no: number
    session_value?: number | null
    payment_status?: string | null
    paid_at?: string | null
    completed_at?: string | null
    session_products?: { type?: string | null; quantity?: number | null; product?: { name?: string | null; sku?: string | null; price?: number | null } | null }[] | null
  }
  /** Ưu đãi dự kiến đang chọn trong màn thanh toán (ghi đè phần chia theo tỷ lệ từ gói) */
  override?: { discount: number; productDiscount?: number; productDiscountLabel?: string; payable: number }
  branches: InvoiceBranchInfo[]
  brandName: string
  logoUrl: string | null
}

/** Phiếu thanh toán theo từng buổi điều trị */
export function buildSessionInvoiceHtml(input: SessionInvoiceInput): string {
  const t = input.treatment
  const profile = t.user ?? {}
  const customerName = [profile.full_name, profile.display_name, profile.zalo_name]
    .find((name): name is string => typeof name === 'string' && name.trim().length > 0)?.trim()
  const snapshot = (t.package_snapshot ?? {}) as { name?: unknown }
  const packageName = (typeof snapshot.name === 'string' && snapshot.name) || 'Liệu trình'
  const itemName = `${packageName} — Buổi #${input.session.session_no}`
  const amount = Number(input.session.session_value) || 0
  const treatmentTotal = Number(t.total_amount) || 0
  const treatmentDiscount = (Number(t.discount_amount) || 0) + (Number(t.points_discount) || 0)
  const sessionDiscount = input.override
    ? input.override.discount
    : treatmentTotal > 0 ? Math.min(Math.round(amount * treatmentDiscount / treatmentTotal), amount) : 0
  const products = input.session.session_products ?? []
  const productSubtotal = products
    .filter((item) => item.type === 'SOLD')
    .reduce((sum, item) => sum + (Number(item.product?.price) || 0) * (Number(item.quantity) || 1), 0)
  const productDiscount = input.override?.productDiscount ?? 0
  const grossTotal = amount + productSubtotal
  const totalDiscount = sessionDiscount + productDiscount
  const payable = input.override ? input.override.payable : Math.max(grossTotal - totalDiscount, 0)
  const hasPoints = (Number(t.points_discount) || 0) > 0
  const productRows = products
    .map((item, index) => {
      const name = item.product?.name?.trim() || '—'
      const qty = Number(item.quantity) || 1
      const label = `${name}${item.product?.sku ? ` (${item.product.sku})` : ''} × ${qty}`
      const sold = item.type === 'SOLD'
      return `<tr><td>${index + 2}</td><td>${esc(label)}${sold ? '' : ' <i>(tặng kèm)</i>'}</td><td class="num">${sold ? money((Number(item.product?.price) || 0) * qty) : 'Tặng kèm'}</td></tr>`
    })
    .join('')

  const body = `<div class="info">
	<div>Khách hàng: ${esc((customerName || 'Chưa có tên').toLocaleUpperCase('vi-VN'))}</div>
	<div>Hạng thành viên: ${esc((profile.membership?.card_rank?.name?.trim() || '—').toLocaleUpperCase('vi-VN'))}</div>
</div>
<table class="items">
	<thead><tr><th>STT</th><th>Sản phẩm / Dịch vụ</th><th class="num">Thành tiền</th></tr></thead>
	<tbody><tr><td>1</td><td><b>${esc(itemName)}</b></td><td class="num">${money(amount)}</td></tr>${productRows}</tbody>
</table>
<table class="summary">
	<tr><td>Tiền buổi:</td><td class="num">${money(amount)}</td></tr>
	<tr><td>${hasPoints ? 'Chiết khấu buổi và điểm quy đổi:' : `${discountLabel(sessionDiscount, amount).replace(/:$/, '')} (buổi):`}</td><td class="num">${money(sessionDiscount)}</td></tr>
	<tr class="total"><td>Thành tiền buổi:</td><td class="num">${money(Math.max(amount - sessionDiscount, 0))}</td></tr>
	${productSubtotal > 0 ? `<tr><td>Tiền sản phẩm:</td><td class="num">${money(productSubtotal)}</td></tr>
	<tr><td>${esc(`${discountLabel(productDiscount, productSubtotal).replace(/:$/, '')} (sản phẩm)${input.override?.productDiscountLabel ? ` — ${input.override.productDiscountLabel}` : ''}:`)}</td><td class="num">${money(productDiscount)}</td></tr>
	<tr class="total"><td>Thành tiền sản phẩm:</td><td class="num">${money(Math.max(productSubtotal - productDiscount, 0))}</td></tr>` : ''}
	<tr class="total"><td>Tổng thanh toán:</td><td class="num">${money(payable)}</td></tr>
</table>
${paymentQr(t.status !== 'CANCELLED')}
`

  return renderInvoiceDocument({
    pageTitle: `Phiếu in — ${customerName || 'Khách hàng'} — ${itemName}`,
    logoUrl: input.logoUrl,
    title: 'Hóa đơn bán hàng',
    branches: input.branches,
    brandName: input.brandName,
    date: input.session.paid_at ?? input.session.completed_at ?? t.created_at,
    body,
  })
}

interface RegistrationInvoiceInput {
  /** Đăng ký khóa học từ GET /academy/registrations/admin */
  registration: {
    status?: string | null
    full_name?: string | null
    created_at?: string | null
    tuition_before_discount?: number | string | null
    final_tuition?: number | string | null
    paid_amount?: number | string | null
    course?: { name?: string | null } | null
    user?: { membership?: { card_rank?: { name?: string | null } | null } | null } | null
  }
  branches: InvoiceBranchInfo[]
  brandName: string
  logoUrl: string | null
}

/** Phiếu thanh toán đăng ký khóa học — y hệt mẫu hóa đơn đơn hàng (khóa học là 1 dòng hàng, SL 1) */
export function buildRegistrationInvoiceHtml(input: RegistrationInvoiceInput): string {
  const data = input.registration
  const total = Number(data.final_tuition) || 0
  const subtotal = Number(data.tuition_before_discount) || total
  // Chiết khấu gộp giảm trực tiếp + voucher, giống đơn hàng chỉ in một dòng chiết khấu
  const discount = Math.max(subtotal - total, 0)
  const paid = Math.min(Number(data.paid_amount) || 0, total)
  const remaining = data.status === 'CANCELLED' ? 0 : Math.max(total - paid, 0)

  const num = (value: unknown) => (Number(value) || 0).toLocaleString('en-US')
  const hasPayment = paid > 0

  const body = `<div class="info">
	<div>Khách hàng: ${esc((data.full_name || 'Chưa có tên').toLocaleUpperCase('vi-VN'))}</div>
	<div>Hạng thành viên: ${esc((data.user?.membership?.card_rank?.name?.trim() || '—').toLocaleUpperCase('vi-VN'))}</div>
</div>
<table class="items">
	<thead><tr><th>TT</th><th>Dịch vụ</th><th class="num">Đơn giá</th><th>SL</th><th class="num">Thành tiền</th></tr></thead>
	<tbody>
		<tr>
			<td>1</td>
			<td><b>Khóa học</b><div style="margin-top:2px;color:#555">${esc(data.course?.name?.trim() || '—')}</div></td>
			<td class="num">${num(subtotal)}</td>
			<td style="text-align:center">1</td>
			<td class="num">${num(subtotal)}</td>
		</tr>
	</tbody>
</table>
<table class="summary">
	<tr><td>Tổng tiền thanh toán:</td><td class="num">${num(subtotal)}</td></tr>
	<tr><td>${discountLabel(discount, subtotal).replace(/:$/, ' :')}</td><td class="num">${num(discount)}</td></tr>
	<tr><td>Tổng thanh toán:</td><td class="num">${num(total)}</td></tr>
	${hasPayment ? `<tr><td>Đã thanh toán:</td><td class="num">${num(paid)}</td></tr>
	<tr><td>Còn lại:</td><td class="num">${num(remaining)}</td></tr>
	<tr><td>Tổng công nợ:</td><td class="num">${num(remaining)}</td></tr>` : ''}
</table>
${paymentQr(data.status !== 'CANCELLED')}
`

  return renderInvoiceDocument({
    pageTitle: `Hóa đơn bán hàng — ${data.full_name || 'Khách hàng'}`,
    logoUrl: input.logoUrl,
    title: 'Hóa đơn bán hàng',
    branches: input.branches,
    brandName: input.brandName,
    date: data.created_at,
    body,
  })
}

interface AcademyPaymentInvoiceInput {
  /** Dòng lịch sử thu tiền khóa học (snapshot lưu sẵn trong academy_payment) */
  payment: {
    branch_id?: string | null
    customer_name?: string | null
    member_rank_name?: string | null
    course_name?: string | null
    tuition_before_discount?: number | string | null
    discount_amount?: number | string | null
    final_tuition?: number | string | null
    amount?: number | string | null
    paid_total?: number | string | null
    debt_amount?: number | string | null
    paid_at?: string | null
  }
  branches: (InvoiceBranchInfo & { id?: string | null })[]
  brandName: string
  logoUrl: string | null
}

/** Phiếu in một lần thu tiền khóa học, dựng hoàn toàn từ snapshot trong academy_payment */
export function buildAcademyPaymentInvoiceHtml(input: AcademyPaymentInvoiceInput): string {
  const data = input.payment
  const subtotal = Number(data.tuition_before_discount) || Number(data.final_tuition) || 0
  const discount = Number(data.discount_amount) || 0
  const total = Number(data.final_tuition) || 0
  const paid = Number(data.paid_total) || 0
  const remaining = Number(data.debt_amount) || 0
  const num = (value: unknown) => (Number(value) || 0).toLocaleString('en-US')
  const branch = input.branches.filter((item) => item.id && item.id === data.branch_id)

  const body = `<div class="info">
	<div>Khách hàng: ${esc((data.customer_name || 'Chưa có tên').toLocaleUpperCase('vi-VN'))}</div>
	<div>Hạng thành viên: ${esc((data.member_rank_name?.trim() || '—').toLocaleUpperCase('vi-VN'))}</div>
</div>
<table class="items">
	<thead><tr><th>TT</th><th>Dịch vụ</th><th class="num">Đơn giá</th><th>SL</th><th class="num">Thành tiền</th></tr></thead>
	<tbody>
		<tr>
			<td>1</td>
			<td><b>Khóa học</b><div style="margin-top:2px;color:#555">${esc(data.course_name?.trim() || '—')}</div></td>
			<td class="num">${num(subtotal)}</td>
			<td style="text-align:center">1</td>
			<td class="num">${num(subtotal)}</td>
		</tr>
	</tbody>
</table>
<table class="summary">
	<tr><td>Tổng tiền thanh toán:</td><td class="num">${num(subtotal)}</td></tr>
	<tr><td>${discountLabel(discount, subtotal).replace(/:$/, ' :')}</td><td class="num">${num(discount)}</td></tr>
	<tr><td>Tổng thanh toán:</td><td class="num">${num(total)}</td></tr>
	<tr><td>Đã thanh toán:</td><td class="num">${num(paid)}</td></tr>
	<tr><td>Còn lại:</td><td class="num">${num(remaining)}</td></tr>
	<tr><td>Tổng công nợ:</td><td class="num">${num(remaining)}</td></tr>
</table>
${paymentQr(true)}
`

  return renderInvoiceDocument({
    pageTitle: `Hóa đơn bán hàng — ${data.customer_name || 'Khách hàng'}`,
    logoUrl: input.logoUrl,
    title: 'Hóa đơn bán hàng',
    branches: branch.length ? branch : input.branches,
    brandName: input.brandName,
    date: data.paid_at,
    body,
  })
}

interface OrderInvoiceInput {
  /** ProductOrderRow từ GET /product-orders/admin (kèm items) */
  order: {
    status?: string | null
    code?: string | null
    customer_name?: string | null
    phone?: string | null
    address?: string | null
    note?: string | null
    user?: { membership?: { card_rank?: { name?: string | null } | null } | null } | null
    created_at?: string | null
    subtotal_amount?: number | null
    discount_amount?: number | null
    voucher_title_snapshot?: string | null
    total_amount?: number | null
    paid_amount?: number | null
    items?: InvoiceItemLike[] | null
  }
  branches: InvoiceBranchInfo[]
  brandName: string
  logoUrl: string | null
}

/** Phiếu thanh toán đơn hàng sản phẩm — cấu trúc và nội dung khớp mẫu BE cũ */
export function buildOrderInvoiceHtml(input: OrderInvoiceInput): string {
  const data = input.order
  const items = data.items ?? []
  const subtotal = Number(data.subtotal_amount) || items.reduce((sum, item) => sum + (Number(item.subtotal) || 0), 0)
  const discount = Number(data.discount_amount) || 0
  const total = Number(data.total_amount) || 0
  const paid = Math.min(Number(data.paid_amount) || 0, total)
  const remaining = data.status === 'CANCELLED' ? 0 : Math.max(total - paid, 0)

  const num = (value: unknown) => (Number(value) || 0).toLocaleString('en-US')
  const hasPayment = paid > 0
  const itemRows = items
    .map(
      (item, index) => `
		<tr>
			<td>${index + 1}</td>
			<td><b>${esc(item.product_name || 'Sản phẩm')}</b></td>
			<td class="num">${num(item.price)}</td>
			<td style="text-align:center">${esc(item.qty ?? 0)}</td>
			<td class="num">${num(item.subtotal)}</td>
		</tr>`,
    )
    .join('')

  const body = `<div class="info">
	<div>Khách hàng: ${esc((data.customer_name || 'Chưa có tên').toLocaleUpperCase('vi-VN'))}</div>
	<div>Hạng thành viên: ${esc((data.user?.membership?.card_rank?.name?.trim() || '—').toLocaleUpperCase('vi-VN'))}</div>
</div>
<table class="items">
	<thead><tr><th>TT</th><th>Sản phẩm</th><th class="num">Đơn giá</th><th>SL</th><th class="num">Thành tiền</th></tr></thead>
	<tbody>${itemRows || '<tr><td>—</td><td colspan="4">Đơn hàng chưa có sản phẩm</td></tr>'}</tbody>
</table>
<table class="summary">
	<tr><td>Tổng tiền thanh toán:</td><td class="num">${num(subtotal)}</td></tr>
	<tr><td>${discountLabel(discount, subtotal).replace(/:$/, ' :')}</td><td class="num">${num(discount)}</td></tr>
	<tr><td>Tổng thanh toán:</td><td class="num">${num(total)}</td></tr>
	${hasPayment ? `<tr><td>Đã thanh toán:</td><td class="num">${num(paid)}</td></tr>
	<tr><td>Còn lại:</td><td class="num">${num(remaining)}</td></tr>
	<tr><td>Tổng công nợ:</td><td class="num">${num(remaining)}</td></tr>` : ''}
</table>
${paymentQr(data.status !== 'CANCELLED')}
`

  return renderInvoiceDocument({
    pageTitle: `Hóa đơn bán hàng — ${data.customer_name || 'Khách hàng'}`,
    logoUrl: input.logoUrl,
    title: 'Hóa đơn bán hàng',
    branches: input.branches,
    brandName: input.brandName,
    date: data.created_at,
    body,
  })
}
