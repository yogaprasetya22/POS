import { m } from 'motion/react'
import { useEffect, useState, type FormEvent } from 'react'
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router'
import { ErrorAlert } from '@shared/components/error-alert'
import { Button } from '@shared/components/ui/button'
import { Input } from '@shared/components/ui/input'
import { getDevice } from '@shared/lib/device-binding'
import { supabase } from '@shared/lib/supabase'
import { AuthShell, Field } from './auth-shell'

/**
 * Masuk dengan email & kata sandi. Ganti kasir cepat pakai PIN ada di perangkat kasir (/kunci),
 * yang sesinya dibuat server tiap kali masuk sehingga tidak pernah "habis".
 */
export function LoginPage() {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const next = params.get('next') ?? '/cashier'

  // Bersihkan daftar "akun tersimpan" versi lama (token yang bisa kedaluwarsa)
  useEffect(() => {
    try {
      localStorage.removeItem('pos-device-accounts')
    } catch {
      /* abaikan */
    }
  }, [])

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    setBusy(true)
    const { error } = await supabase.auth.signInWithPassword({ email: String(f.get('email')).trim(), password: String(f.get('password')) })
    setBusy(false)
    if (error) return setError(/invalid/i.test(error.message) ? 'Email atau kata sandi salah.' : error.message)
    navigate(next, { replace: true })
  }

  // Perangkat kasir terikat: pakai layar PIN. ?email=1 tetap bisa masuk email biasa.
  if (getDevice() && !params.has('email')) return <Navigate to="/kunci" replace />

  return (
    <AuthShell>
      <m.form initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} onSubmit={submit} className="grid gap-4">
        <div className="mb-2">
          <h1 className="text-[1.75rem] font-medium leading-tight">Masuk</h1>
          <p className="mt-1 text-sm text-muted-foreground">Pakai akun owner atau staf tokomu</p>
        </div>
        <Field label="Email">
          <Input name="email" type="email" inputMode="email" required autoComplete="username" className="h-12" />
        </Field>
        <Field label="Kata sandi">
          <Input name="password" type="password" required autoComplete="current-password" className="h-12" />
        </Field>
        <ErrorAlert message={error} />
        <Button size="lg" disabled={busy} className="mt-2 h-12 w-full text-base">{busy ? 'Memproses…' : 'Masuk'}</Button>
        <p className="text-center text-sm text-muted-foreground">
          Belum punya akun? <Link to="/register" className="font-medium text-primary hover:underline">Daftar</Link>
        </p>
        <p className="mt-4 border-t pt-4 text-sm leading-relaxed text-muted-foreground">
          Kasir ingin masuk cukup dengan PIN di tablet ini? Masuk sebagai owner atau manager, lalu buka menu akun dan pilih <span className="text-foreground">Jadikan perangkat kasir</span>.
        </p>
      </m.form>
    </AuthShell>
  )
}
