import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import { ErrorAlert } from '@shared/components/error-alert'
import { Button, buttonVariants } from '@shared/components/ui/button'
import { Input } from '@shared/components/ui/input'
import { supabase } from '@shared/lib/supabase'
import { RegisterSchema } from '@shared/types/contracts'
import { AuthShell, Field } from './auth-shell'

export function RegisterPage() {
  const navigate = useNavigate()
  const [error, setError] = useState('')
  const [sent, setSent] = useState(false)
  const [busy, setBusy] = useState(false)

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setError('')
    const parsed = RegisterSchema.safeParse(Object.fromEntries(new FormData(e.currentTarget)))
    if (!parsed.success) return setError(parsed.error.issues[0].message)

    setBusy(true)
    const { data, error } = await supabase.auth.signUp({ email: parsed.data.email, password: parsed.data.password })
    setBusy(false)
    if (error) return setError(error.message)
    // Tanpa session = project mewajibkan konfirmasi email
    if (data.session) navigate('/cashier', { replace: true })
    else setSent(true)
  }

  if (sent)
    return (
      <AuthShell>
        <h1 className="text-[1.75rem] font-medium leading-tight">Cek email kamu</h1>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">Klik link konfirmasi di email, lalu masuk. Akun baru perlu dihubungkan ke toko oleh owner sebelum bisa dipakai.</p>
        <Link to="/login" className={buttonVariants({ variant: "link", className: "mt-4 h-10 px-0" })}>Ke halaman masuk</Link>
      </AuthShell>
    )

  return (
    <AuthShell>
      <form onSubmit={submit} className="grid gap-4">
        <div className="mb-2">
          <h1 className="text-[1.75rem] font-medium leading-tight">Buat akun</h1>
          <p className="mt-1 text-sm leading-relaxed text-muted-foreground">Setelah daftar, buat toko dengan uji coba gratis 14 hari, atau minta owner menambahkan emailmu sebagai staf</p>
        </div>
        <Field label="Email">
          <Input name="email" type="email" inputMode="email" required autoComplete="email" className="h-12" />
        </Field>
        <Field label="Kata sandi, minimal 8 karakter">
          <Input name="password" type="password" required minLength={8} autoComplete="new-password" className="h-12" />
        </Field>
        <Field label="Ulangi kata sandi">
          <Input name="confirm" type="password" required autoComplete="new-password" className="h-12" />
        </Field>
        <ErrorAlert message={error} />
        <Button size="lg" disabled={busy} className="mt-2 h-12 w-full text-base">{busy ? 'Memproses…' : 'Daftar'}</Button>
        <p className="text-center text-sm text-muted-foreground">
          Sudah punya akun? <Link to="/login" className="font-medium text-primary hover:underline">Masuk</Link>
        </p>
      </form>
    </AuthShell>
  )
}
