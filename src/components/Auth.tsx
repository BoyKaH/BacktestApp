import { useState, type FormEvent } from 'react'
import { supabase } from '../lib/supabase'
import { authMessage } from '../lib/errors'

export function Auth() {
  const [mode, setMode] = useState<'login' | 'signup'>('login')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<{ kind: 'error' | 'info'; text: string } | null>(null)

  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setMsg(null)
    const { error, data } = mode === 'login'
      ? await supabase.auth.signInWithPassword({ email, password })
      : await supabase.auth.signUp({ email, password, options: { emailRedirectTo: window.location.origin + window.location.pathname } })
    setBusy(false)
    if (error) setMsg({ kind: 'error', text: authMessage(error.message) })
    else if (mode === 'signup' && !data.session) setMsg({ kind: 'info', text: 'Compte créé. Confirme ton e-mail puis connecte-toi.' })
  }

  return (
    <div className="auth">
      <form className="card auth-card" onSubmit={submit}>
        <h1>BacktestApp</h1>
        <p className="muted">{mode === 'login' ? 'Connexion' : 'Créer ton compte'}</p>
        <label>E-mail<input type="email" required value={email} onChange={e => setEmail(e.target.value)} autoComplete="email" /></label>
        <label>Mot de passe<input type="password" required minLength={8} value={password} onChange={e => setPassword(e.target.value)} autoComplete={mode === 'login' ? 'current-password' : 'new-password'} /></label>
        {msg && <p className={msg.kind === 'error' ? 'error' : 'info'}>{msg.text}</p>}
        <button className="primary" disabled={busy}>{mode === 'login' ? 'Se connecter' : 'Créer le compte'}</button>
        <button type="button" className="link" onClick={() => setMode(mode === 'login' ? 'signup' : 'login')}>
          {mode === 'login' ? 'Première fois ? Créer un compte' : "J'ai déjà un compte"}
        </button>
      </form>
    </div>
  )
}
