import { useState, type FormEvent } from 'react'
import { supabase } from '../lib/supabase'
import { authMessage } from '../lib/errors'

export function Auth() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<{ kind: 'error' | 'info'; text: string } | null>(null)

  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setMsg(null)
    const { error } = await supabase.auth.signInWithPassword({ email, password })
    setBusy(false)
    if (error) setMsg({ kind: 'error', text: authMessage(error.message) })
  }

  return (
    <div className="auth">
      <form className="card auth-card" onSubmit={submit}>
        <h1>TradingBook</h1>
        <p className="muted">Connexion</p>
        <label>E-mail<input type="email" required value={email} onChange={e => setEmail(e.target.value)} autoComplete="email" /></label>
        <label>Mot de passe<input type="password" required minLength={8} value={password} onChange={e => setPassword(e.target.value)} autoComplete="current-password" /></label>
        {msg && <p className={msg.kind === 'error' ? 'error' : 'info'} role={msg.kind === 'error' ? 'alert' : 'status'}>{msg.text}</p>}
        <button className="primary" disabled={busy}>Se connecter</button>
      </form>
    </div>
  )
}
