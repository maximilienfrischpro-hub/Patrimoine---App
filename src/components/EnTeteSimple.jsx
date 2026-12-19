import { C } from '../lib/format'

// Header blanc natif, identique à Saisie / Carnet d'ordres / Nouvel ordre
export default function EnTeteSimple({ titre, sousTitre, onRetour }) {
  return (
    <div style={{ position: 'sticky', top: 0, zIndex: 10, background: C.surface, borderBottom: `1px solid ${C.border}`, padding: '52px 16px 14px', display: 'flex', alignItems: 'center', gap: 10 }}>
      <button onClick={onRetour} aria-label="Retour"
        style={{ background: 'none', border: 'none', color: C.blue, fontSize: 22, cursor: 'pointer', padding: 0 }}>
        ‹
      </button>
      <div>
        <div style={{ fontSize: 16, fontWeight: 700, color: C.text }}>{titre}</div>
        {sousTitre && <div style={{ fontSize: 11, color: C.muted, marginTop: 2 }}>{sousTitre}</div>}
      </div>
    </div>
  )
}
