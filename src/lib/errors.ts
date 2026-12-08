// Messages d'erreur lisibles : ce qui a échoué, pourquoi quand on le sait, et quoi faire.
// Le texte technique du serveur (souvent en anglais) n'est plus montré seul.

function cause(raw: string): string {
  const m = raw.toLowerCase()
  if (m.includes('failed to fetch') || m.includes('networkerror') || m.includes('load failed') || m.includes('network request failed'))
    return 'Le serveur ne répond pas : vérifie ta connexion internet, puis réessaie.'
  if (m.includes('jwt') || m.includes('expired') || m.includes('not authenticated'))
    return 'Ta connexion a expiré : recharge la page et reconnecte-toi.'
  if (m.includes('row-level security') || m.includes('permission denied'))
    return "La base a refusé l'opération (droits d'accès). Recharge la page ; si ça recommence, reconnecte-toi."
  if (m.includes('contract') && (m.includes('does not exist') || m.includes('could not find')))
    return "La base n'est pas encore prête pour le contrat : colle supabase/migrations/2026-12-07-backtest-contrat.sql dans Supabase → SQL Editor, puis recharge la page."
  if (m.includes('resume_') && (m.includes('does not exist') || m.includes('could not find')))
    return "La base n'est pas encore prête pour le point d'arrêt : colle supabase/migrations/2026-12-08-backtest-reprise.sql dans Supabase → SQL Editor, puis recharge la page."
  if (m.includes('result_r') || (m.includes('r_target') && m.includes('null value')))
    return "La base n'est pas encore prête pour le résultat du journal : colle supabase/migrations/2026-12-07-journal-resultat.sql dans Supabase → SQL Editor, puis recharge la page."
  if (m.includes('mode') && (m.includes('does not exist') || m.includes('could not find')))
    return "La base n'est pas encore prête pour le journal : colle supabase/migrations/2026-12-07-journal.sql dans Supabase → SQL Editor, puis recharge la page."
  if (m.includes('duplicate key'))
    return 'Cet élément existe déjà.'
  return `Détail technique : ${raw}`
}

export function explain(action: string, err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err)
  // « d'enregistrer », « de charger » : élision devant une voyelle ou un h muet.
  return `Impossible ${/^[aeéèêiîoôuh]/i.test(action) ? "d'" : 'de '}${action}. ${cause(raw)}`
}

// Erreurs de connexion Supabase Auth, traduites.
export function authMessage(raw: string): string {
  const m = raw.toLowerCase()
  if (m.includes('invalid login credentials')) return 'E-mail ou mot de passe incorrect.'
  if (m.includes('email not confirmed')) return "Ton e-mail n'est pas encore confirmé : ouvre le lien reçu à l'inscription, puis connecte-toi."
  if (m.includes('already registered') || m.includes('already been registered')) return 'Un compte existe déjà avec cet e-mail : connecte-toi.'
  if (m.includes('rate limit') || m.includes('too many')) return 'Trop de tentatives : attends une minute, puis réessaie.'
  if (m.includes('password') && (m.includes('at least') || m.includes('short'))) return 'Mot de passe trop court : 8 caractères minimum.'
  return cause(raw)
}
