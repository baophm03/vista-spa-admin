import { useEffect, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import {
  usePostAuthLogin,
  usePostAuthForgotPassword,
  usePostAuthVerifyResetOtp,
  usePostAuthResetPassword,
} from '@/api/endpoints/auth'
import { pickData, errorMessage } from '../../api/helpers'
import { useAuthStore } from '../../stores/auth-store'
import { useProfileStore, type AdminProfile } from '../../stores/profile-store'
import { loadPublicBrand, useBrandRuntime } from '../../themeRuntime'
import links from '../../configs/links'
import { EyeInvisibleOutlined, EyeOutlined } from '@ant-design/icons'

const UserIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
    <circle cx="12" cy="7" r="4" />
  </svg>
)

const LockIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
    <path d="M7 11V7a5 5 0 0 1 10 0v4" />
  </svg>
)

const REMEMBER_KEY = 'admin_remembered_identifier'

const readRemembered = () => {
  try {
    return localStorage.getItem(REMEMBER_KEY) || ''
  } catch {
    return ''
  }
}

const writeRemembered = (value: string | null) => {
  try {
    if (value) localStorage.setItem(REMEMBER_KEY, value)
    else localStorage.removeItem(REMEMBER_KEY)
  } catch {
    /* localStorage bị chặn → bỏ qua */
  }
}

type ForgotStep = 'email' | 'otp' | 'password'

export default function Login() {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const brand = useBrandRuntime()
  const [identifier, setIdentifier] = useState(readRemembered)
  const [remember, setRemember] = useState(() => !!readRemembered())
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [errors, setErrors] = useState<{ identifier?: string; password?: string }>({})
  const [alert, setAlert] = useState('')
  const loginMutation = usePostAuthLogin()

  // ---- Quên mật khẩu (hiển thị ngay trong panel, không chuyển trang) ----
  const [mode, setMode] = useState<'login' | 'forgot'>('login')
  const [step, setStep] = useState<ForgotStep>('email')
  const [fpEmail, setFpEmail] = useState('')
  const [resetToken, setResetToken] = useState('')
  const [otp, setOtp] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showNewPassword, setShowNewPassword] = useState(false)
  const [fpError, setFpError] = useState('')
  const [notice, setNotice] = useState('')
  const [resendIn, setResendIn] = useState(0)
  const forgotMutation = usePostAuthForgotPassword()
  const verifyMutation = usePostAuthVerifyResetOtp()
  const resetMutation = usePostAuthResetPassword()

  useEffect(() => {
    if (resendIn <= 0) return
    const t = setTimeout(() => setResendIn((s) => s - 1), 1000)
    return () => clearTimeout(t)
  }, [resendIn])

  const openForgot = () => {
    setMode('forgot')
    setStep('email')
    setFpEmail(identifier.includes('@') ? identifier.trim() : '')
    setOtp('')
    setNewPassword('')
    setConfirmPassword('')
    setFpError('')
    setAlert('')
    setNotice('')
  }

  const backToLogin = () => {
    setMode('login')
    setFpError('')
  }

  const sendOtp = async (e?: React.FormEvent) => {
    e?.preventDefault()
    setFpError('')
    const email = fpEmail.trim()
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setFpError('Vui lòng nhập email hợp lệ')
      return
    }
    try {
      const res = await forgotMutation.mutateAsync({ data: { email } })
      const token = pickData<{ reset_token?: string }>(res)?.reset_token
      if (!token) throw new Error('Phản hồi không hợp lệ')
      setResetToken(token)
      setOtp('')
      setStep('otp')
      setResendIn(60)
    } catch (err) {
      setFpError(errorMessage(err, 'Không gửi được mã, vui lòng thử lại'))
    }
  }

  const verifyOtp = async (e: React.FormEvent) => {
    e.preventDefault()
    setFpError('')
    if (!/^\d{6}$/.test(otp)) {
      setFpError('Mã xác nhận gồm 6 chữ số')
      return
    }
    try {
      await verifyMutation.mutateAsync({ data: { reset_token: resetToken, otp } })
      setStep('password')
    } catch (err) {
      setFpError(errorMessage(err, 'Mã xác nhận không đúng hoặc đã hết hạn'))
    }
  }

  const submitNewPassword = async (e: React.FormEvent) => {
    e.preventDefault()
    setFpError('')
    if (newPassword.length < 8) {
      setFpError('Mật khẩu mới cần tối thiểu 8 ký tự')
      return
    }
    if (newPassword !== confirmPassword) {
      setFpError('Mật khẩu nhập lại không khớp')
      return
    }
    try {
      await resetMutation.mutateAsync({ data: { reset_token: resetToken, otp, new_password: newPassword } })
      setIdentifier(fpEmail.trim())
      setPassword('')
      setMode('login')
      setNotice('Đổi mật khẩu thành công. Vui lòng đăng nhập bằng mật khẩu mới.')
    } catch (err) {
      setFpError(errorMessage(err, 'Đổi mật khẩu thất bại, vui lòng thử lại'))
    }
  }

  useEffect(() => {
    loadPublicBrand()
  }, [])

  const validate = () => {
    const next: typeof errors = {}
    if (!identifier.trim()) next.identifier = 'Nhập email hoặc số điện thoại'
    if (!password) next.password = 'Nhập mật khẩu'
    setErrors(next)
    return Object.keys(next).length === 0
  }

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setAlert('')
    setNotice('')
    if (!validate()) return
    try {
      const response = await loginMutation.mutateAsync({ data: { identifier: identifier.trim(), password } })
      const loginData = pickData<Record<string, any>>(response)
      const tokens = loginData as { accessToken?: string; refreshToken?: string } | undefined
      if (!tokens?.accessToken || !tokens?.refreshToken) throw new Error('Phản hồi đăng nhập không hợp lệ')
      // Query keys do OpenAPI sinh không gắn theo user; xóa cache trước khi đổi tài khoản.
      queryClient.removeQueries()
      useProfileStore.getState().clear()
      writeRemembered(remember ? identifier.trim() : null)
      useAuthStore.getState().setTokens(tokens.accessToken, tokens.refreshToken)
      // Login response giờ kèm user (roles + permissions [{module, action}] như meu)
      // → set profile sớm để CASL rules sẵn sàng trước khi getMyInfo refresh lại
      if (loginData?.user) useProfileStore.getState().setProfile(loginData.user as AdminProfile)
      navigate('/', { replace: true })
    } catch (err) {
      setAlert(errorMessage(err, 'Đăng nhập thất bại, vui lòng thử lại'))
    }
  }

  const inputWrapClass =
    'relative flex items-center [&>svg]:pointer-events-none [&>svg]:absolute [&>svg]:left-4 [&>svg]:h-[18px] [&>svg]:w-[18px] [&>svg]:text-[#b3adbd]'
  const inputClass =
    'h-12 w-full rounded-lg border-[1.5px] border-[var(--brand-border)] bg-[var(--brand-bg)] px-4 pl-11 text-sm text-[#292331] outline-none transition placeholder:text-[#b3adbd] focus:border-[var(--brand-primary)] focus:bg-white focus:shadow-none'
  const labelClass = 'mb-2 block text-xs font-semibold uppercase tracking-[0.06em] text-[#6f6880]'
  const errorClass = 'mt-1.5 text-xs text-[#d4385f]'
  const primaryBtnClass =
    'h-[50px] w-full cursor-pointer rounded-lg border-0 bg-[linear-gradient(135deg,var(--brand-primary),var(--brand-dark))] text-[15px] font-semibold tracking-[0.02em] text-white transition hover:-translate-y-px active:translate-y-0 disabled:cursor-not-allowed disabled:opacity-65'

  return (
    <div className="relative min-h-screen overflow-hidden bg-cover bg-center font-sans max-[720px]:flex max-[720px]:min-h-[100dvh] max-[720px]:items-center max-[720px]:justify-center max-[720px]:overflow-y-auto max-[720px]:p-4">
      <div
        className="absolute inset-0 -z-10 bg-cover bg-center"
        style={{ backgroundImage: "url('/login.png')" }}
      />
      {/* Scrim nhẹ góc dưới-trái cho tagline */}
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[rgba(41,35,49,0.55)] to-transparent [background-size:100%_55vh] [background-repeat:no-repeat] [background-position:bottom]" />

      {/* Tagline góc dưới-trái */}
      <div className="absolute bottom-12 left-14 z-[1] hidden max-w-[460px] max-[720px]:hidden">
        <div className="mb-[18px] h-[3px] w-14 rounded-full bg-[var(--brand-tertiary)]" />
        <h2 className="m-0 mb-2.5 text-[30px] font-semibold leading-[1.35] text-white drop-shadow-[0_2px_16px_rgba(41,35,49,0.5)]">
          Nâng tầm giá trị — Tự tin tỏa sáng
        </h2>
        <p className="m-0 text-sm leading-relaxed text-white/90 drop-shadow-[0_1px_8px_rgba(41,35,49,0.45)]">
          Hệ thống quản trị thành viên, dịch vụ & chương trình ưu đãi của {brand.name}.
        </p>
      </div>

      {/* Panel form bên phải */}
      {/* Mobile (<720px): bỏ fixed-center (màn thấp bị cắt, không cuộn được) →
          panel nằm trong flow, flex cha canh giữa, dư thì cuộn tự nhiên */}
      <aside className="fixed top-1/2 right-12 z-[2] w-[min(420px,calc(100vw-48px))] -translate-y-1/2 rounded-lg bg-white p-11 pb-8 shadow-[0_32px_80px_rgba(var(--brand-dark-rgb),0.28),0_4px_16px_rgba(var(--brand-dark-rgb),0.12)] max-[720px]:static max-[720px]:my-6 max-[720px]:w-full max-[720px]:max-w-[420px]! max-[720px]:translate-y-0 max-[720px]:rounded-lg max-[720px]:px-6 max-[720px]:py-8">
        <div className="mb-9 text-center max-[720px]:mb-6">
          {brand.logoUrl && (
            <img
              src={`${links.imageEndpoint}${brand.logoUrl}`}
              alt={brand.name}
              className="mx-auto mb-3 block h-14 max-w-[160px] object-contain"
            />
          )}
          <div className="text-2xl font-bold tracking-[0.08em] text-[var(--brand-dark)] uppercase">{brand.name}</div>
          <div className="mt-1.5 text-[11px] font-medium tracking-[0.32em] text-[var(--brand-tertiary)] uppercase">
            Học viện Spa
          </div>
          <div className="mx-auto mt-[18px] h-0.5 w-10 bg-[var(--brand-tertiary)]" />
        </div>

        {mode === 'login' && notice && (
          <div className="mb-[18px] rounded-lg border border-[#bfe5cc] bg-[#effaf3] px-3.5 py-2.5 text-[13px] text-[#1f8a4c]">
            {notice}
          </div>
        )}

        {mode === 'login' && alert && (
          <div className="mb-[18px] rounded-lg border border-[#f5c6d4] bg-[#fdf0f3] px-3.5 py-2.5 text-[13px] text-[#d4385f]">
            {alert}
          </div>
        )}

        {mode === 'login' ? (
        <form onSubmit={onSubmit} noValidate>
          <div className="mb-[18px]">
            <label htmlFor="identifier" className={labelClass}>
              Tài khoản
            </label>
            <div className={inputWrapClass}>
              <UserIcon />
              <input
                id="identifier"
                className={inputClass}
                type="text"
                placeholder="Email / Số điện thoại"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                autoComplete="username"
              />
            </div>
            {errors.identifier && <div className={errorClass}>{errors.identifier}</div>}
          </div>

          <div className="mb-[18px]">
            <label htmlFor="password" className={labelClass}>
              Mật khẩu
            </label>
            <div className={inputWrapClass}>
              <LockIcon />
              <input
                id="password"
                className={`${inputClass} pr-11 [&::-ms-reveal]:hidden`}
                type={showPassword ? 'text' : 'password'}
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="current-password"
              />
              <button
                type="button"
                aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                aria-pressed={showPassword}
                onClick={() => setShowPassword((visible) => !visible)}
                className="absolute top-1/2 right-3 inline-flex h-8 w-8 -translate-y-1/2 cursor-pointer items-center justify-center rounded-md border-0 bg-transparent text-[#8a8494] transition-colors hover:bg-[rgba(var(--brand-rgb),0.08)] hover:text-[var(--brand-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-primary)]"
              >
                {showPassword ? <EyeInvisibleOutlined /> : <EyeOutlined />}
              </button>
            </div>
            {errors.password && <div className={errorClass}>{errors.password}</div>}
          </div>

          <div className="mb-[18px] flex items-center justify-between gap-3">
            <label className="inline-flex cursor-pointer select-none items-center gap-2 text-[13px] text-[#6f6880]">
              <input
                type="checkbox"
                checked={remember}
                onChange={(e) => {
                  setRemember(e.target.checked)
                  if (!e.target.checked) writeRemembered(null)
                }}
                className="h-4 w-4 cursor-pointer accent-[var(--brand-primary)]"
              />
              Lưu tài khoản
            </label>
            <button
              type="button"
              onClick={openForgot}
              className="cursor-pointer border-0 bg-transparent p-0 text-[13px] font-medium text-[var(--brand-primary)] hover:underline"
            >
              Quên mật khẩu?
            </button>
          </div>

          <button
            type="submit"
            disabled={loginMutation.isPending}
            className="mt-1.5 h-[50px] w-full cursor-pointer rounded-lg border-0 bg-[linear-gradient(135deg,var(--brand-primary),var(--brand-dark))] text-[15px] font-semibold tracking-[0.02em] text-white transition hover:-translate-y-px active:translate-y-0 disabled:cursor-not-allowed disabled:opacity-65"
          >
            {loginMutation.isPending ? 'Đang đăng nhập...' : 'Đăng nhập'}
          </button>
        </form>
        ) : (
          <div>
            <div className="mb-4 text-center">
              <div className="text-base font-semibold text-[var(--brand-dark)]">Quên mật khẩu</div>
              <div className="mt-1 text-[13px] text-[#6f6880]">
                {step === 'email' && 'Nhập email tài khoản để nhận mã xác nhận 6 số.'}
                {step === 'otp' && (
                  <>
                    Nếu email đã đăng ký, mã 6 số đã được gửi tới <b>{fpEmail.trim()}</b> (hiệu lực 10 phút).
                  </>
                )}
                {step === 'password' && 'Mã hợp lệ. Hãy đặt mật khẩu mới.'}
              </div>
            </div>

            {fpError && (
              <div className="mb-[18px] rounded-lg border border-[#f5c6d4] bg-[#fdf0f3] px-3.5 py-2.5 text-[13px] text-[#d4385f]">
                {fpError}
              </div>
            )}

            {step === 'email' && (
              <form onSubmit={sendOtp} noValidate>
                <div className="mb-[18px]">
                  <label htmlFor="fp-email" className={labelClass}>
                    Email
                  </label>
                  <div className={inputWrapClass}>
                    <UserIcon />
                    <input
                      id="fp-email"
                      className={inputClass}
                      type="email"
                      placeholder="email@vidu.com"
                      value={fpEmail}
                      onChange={(e) => setFpEmail(e.target.value)}
                      autoComplete="email"
                      autoFocus
                    />
                  </div>
                </div>
                <button type="submit" disabled={forgotMutation.isPending} className={primaryBtnClass}>
                  {forgotMutation.isPending ? 'Đang gửi mã...' : 'Gửi mã xác nhận'}
                </button>
              </form>
            )}

            {step === 'otp' && (
              <form onSubmit={verifyOtp} noValidate>
                <div className="mb-[18px]">
                  <label htmlFor="fp-otp" className={labelClass}>
                    Mã xác nhận
                  </label>
                  <input
                    id="fp-otp"
                    className="box-border block h-12 w-full max-w-full rounded-lg border-[1.5px] border-[var(--brand-border)] bg-[var(--brand-bg)] pr-4 pl-[calc(1rem+0.6em)] text-center text-xl font-semibold tracking-[0.6em] text-[#292331] outline-none transition placeholder:text-[#b3adbd] focus:border-[var(--brand-primary)] focus:bg-white"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    maxLength={6}
                    placeholder="------"
                    value={otp}
                    onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    autoFocus
                  />
                </div>
                <button type="submit" disabled={verifyMutation.isPending} className={primaryBtnClass}>
                  {verifyMutation.isPending ? 'Đang kiểm tra...' : 'Xác nhận mã'}
                </button>
                <div className="mt-3 text-center text-[13px] text-[#6f6880]">
                  {resendIn > 0 ? (
                    <>Gửi lại mã sau {resendIn}s</>
                  ) : (
                    <button
                      type="button"
                      onClick={() => sendOtp()}
                      disabled={forgotMutation.isPending}
                      className="cursor-pointer border-0 bg-transparent p-0 font-medium text-[var(--brand-primary)] hover:underline disabled:opacity-60"
                    >
                      Gửi lại mã
                    </button>
                  )}
                  {' · '}
                  <button
                    type="button"
                    onClick={() => setStep('email')}
                    className="cursor-pointer border-0 bg-transparent p-0 font-medium text-[var(--brand-primary)] hover:underline"
                  >
                    Đổi email
                  </button>
                </div>
              </form>
            )}

            {step === 'password' && (
              <form onSubmit={submitNewPassword} noValidate>
                <div className="mb-[18px]">
                  <label htmlFor="fp-new" className={labelClass}>
                    Mật khẩu mới
                  </label>
                  <div className={inputWrapClass}>
                    <LockIcon />
                    <input
                      id="fp-new"
                      className={`${inputClass} pr-11 [&::-ms-reveal]:hidden`}
                      type={showNewPassword ? 'text' : 'password'}
                      placeholder="Tối thiểu 8 ký tự"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      autoComplete="new-password"
                      autoFocus
                    />
                    <button
                      type="button"
                      aria-label={showNewPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                      onClick={() => setShowNewPassword((v) => !v)}
                      className="absolute top-1/2 right-3 inline-flex h-8 w-8 -translate-y-1/2 cursor-pointer items-center justify-center rounded-md border-0 bg-transparent text-[#8a8494] hover:text-[var(--brand-primary)]"
                    >
                      {showNewPassword ? <EyeInvisibleOutlined /> : <EyeOutlined />}
                    </button>
                  </div>
                </div>
                <div className="mb-[18px]">
                  <label htmlFor="fp-confirm" className={labelClass}>
                    Nhập lại mật khẩu mới
                  </label>
                  <div className={inputWrapClass}>
                    <LockIcon />
                    <input
                      id="fp-confirm"
                      className={inputClass}
                      type={showNewPassword ? 'text' : 'password'}
                      placeholder="Nhập lại mật khẩu"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      autoComplete="new-password"
                    />
                  </div>
                </div>
                <button type="submit" disabled={resetMutation.isPending} className={primaryBtnClass}>
                  {resetMutation.isPending ? 'Đang đổi mật khẩu...' : 'Đổi mật khẩu'}
                </button>
              </form>
            )}

            <div className="mt-4 text-center">
              <button
                type="button"
                onClick={backToLogin}
                className="cursor-pointer border-0 bg-transparent p-0 text-[13px] font-medium text-[#6f6880] hover:text-[var(--brand-primary)]"
              >
                ← Quay lại đăng nhập
              </button>
            </div>
          </div>
        )}

        <div className="mt-7 border-t border-[var(--brand-border-soft)] pt-5 text-center text-[11px] text-[#b3adbd]">
          © 2026 {brand.name} - CTCP Việt Phụng
        </div>
      </aside>
    </div>
  )
}
