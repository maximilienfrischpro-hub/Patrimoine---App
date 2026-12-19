import { supabase } from '../lib/supabase'
import { C } from '../lib/format'

// Menu profil partagé par Patrimoine et PEA
export default function MenuProfil({ profile, onFermer }) {
  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,.5)', zIndex: 100, display: 'flex', alignItems: 'flex-end' }}
      onClick={() => onFermer()}>
      <div style={{ width: '100%', maxWidth: 430, margin: '0 auto', background: C.surface, borderRadius: '24px 24px 0 0', padding: '24px 20px 48px' }}
        onClick={e => e.stopPropagation()}>
        <div style={{ width: 40, height: 4, background: C.border, borderRadius: 2, margin: '0 auto 24px' }} />

        {/* Avatar */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 14, padding: '0 4px 20px', borderBottom: `1px solid ${C.border}`, marginBottom: 16 }}>
          <div style={{ width: 52, height: 52, borderRadius: '50%', background: C.blue, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 20, fontWeight: 700, color: '#fff' }}>
            {profile?.prenom?.[0] || '?'}
          </div>
          <div>
            <div style={{ fontSize: 16, fontWeight: 700, color: C.text }}>{profile?.prenom} {profile?.nom}</div>
            <div style={{ fontSize: 13, color: C.textSub, marginTop: 2 }}>{profile?.created_at && `Membre depuis ${new Date(profile.created_at).getFullYear()}`}</div>
          </div>
        </div>

        {[
          { icon: '👤', label: 'Mon profil' },
          { icon: '⚙️', label: 'Paramètres' },
          { icon: '🔔', label: 'Notifications' },
          { icon: '📥', label: 'Importer CSV' },
        ].map((item, i) => (
          <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 14, padding: '14px 4px', borderBottom: `1px solid ${C.border}`, cursor: 'pointer' }}>
            <span style={{ fontSize: 20 }}>{item.icon}</span>
            <span style={{ fontSize: 14, fontWeight: 500, color: C.text, flex: 1 }}>{item.label}</span>
            <span style={{ fontSize: 18, color: C.muted }}>›</span>
          </div>
        ))}

        <div onClick={() => supabase.auth.signOut()}
          style={{ display: 'flex', alignItems: 'center', gap: 14, padding: '14px 4px', cursor: 'pointer', marginTop: 8 }}>
          <span style={{ fontSize: 20 }}>🚪</span>
          <span style={{ fontSize: 14, fontWeight: 600, color: C.red }}>Se déconnecter</span>
        </div>
      </div>
    </div>
  )
}
