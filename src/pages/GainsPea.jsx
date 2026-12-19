import { useNavigate } from 'react-router-dom'
import { usePea } from '../lib/usePea'
import { C, fmtEur, fmtEurSigne, fmtPct, fmtDate, couleurSigne } from '../lib/format'
import EnTeteSimple from '../components/EnTeteSimple'

function Section({ titre, total, vide, children }) {
  return (
    <div style={{ marginBottom: 18 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, fontWeight: 700, color: C.muted, letterSpacing: 1, textTransform: 'uppercase', marginBottom: 8, padding: '0 2px' }}>
        <span>{titre}</span>
        <span style={{ color: couleurSigne(total), letterSpacing: 0 }}>{fmtEurSigne(total)}</span>
      </div>
      <div style={{ background: C.surface, borderRadius: 16, boxShadow: '0 1px 4px rgba(15,27,60,.06)', overflow: 'hidden' }}>
        {children.length ? children : <div style={{ padding: '20px 16px', textAlign: 'center', fontSize: 13, color: C.muted }}>{vide}</div>}
      </div>
    </div>
  )
}

function Ligne({ nom, detail, montant, pct, derniere }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '14px 16px', borderBottom: derniere ? 'none' : `1px solid ${C.border}` }}>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontSize: 14, fontWeight: 600, color: C.text }}>{nom}</div>
        <div style={{ fontSize: 12, color: C.textSub, marginTop: 2 }}>{detail}</div>
      </div>
      <div style={{ textAlign: 'right' }}>
        <div style={{ fontSize: 14, fontWeight: 800, color: couleurSigne(montant) }}>{fmtEurSigne(montant)}</div>
        {pct != null && <div style={{ fontSize: 12, fontWeight: 600, color: couleurSigne(pct) }}>{fmtPct(pct)}</div>}
      </div>
    </div>
  )
}

export default function GainsPea() {
  const navigate = useNavigate()
  const { loading, error, donnees } = usePea()
  const entete = <EnTeteSimple titre="Plus-values et dividendes" onRetour={() => navigate('/pea')} />
  const cadre = { minHeight: '100vh', background: C.bg, fontFamily: 'Inter, system-ui, sans-serif', maxWidth: 430, margin: '0 auto' }

  if (loading || error) return (
    <div style={cadre}>{entete}
      <div style={{ textAlign: 'center', padding: '60px 20px', color: error ? C.red : C.muted, fontSize: 14 }}>{error || 'Chargement...'}</div>
    </div>
  )

  const { gains: g, positions } = donnees
  const avecCours = positions.filter(p => p.cours)
  const latent = avecCours.reduce((s, p) => s + p.latent, 0)
  const total = latent + g.totalVentes + g.totalDividendes + g.totalRemboursements
  const date = iso => fmtDate(iso)

  return (
    <div style={cadre}>{entete}
      <div style={{ padding: '16px 16px 60px' }}>
        <div style={{ background: 'linear-gradient(135deg, #1A2F5E 0%, #2E4A8C 100%)', borderRadius: 20, padding: '20px 20px 18px', marginBottom: 18 }}>
          <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: 1, textTransform: 'uppercase', color: 'rgba(255,255,255,0.6)', marginBottom: 4 }}>Gain total depuis l'origine</div>
          <div style={{ fontSize: 32, fontWeight: 800, letterSpacing: -1, color: couleurSigne(total, true) }}>{fmtEurSigne(total)}</div>
          <div style={{ fontSize: 12, color: 'rgba(255,255,255,0.5)', marginTop: 6 }}>Frais de courtage déduits, avant impôts</div>
        </div>

        <Section titre="En cours (non vendu)" total={latent} vide="Aucune position ouverte">
          {avecCours.map((p, i) => (
            <Ligne key={p.ticker} nom={p.nom || p.ticker} detail={`${p.quantite} parts · PRU ${fmtEur(p.pru)}`} montant={p.latent} pct={p.pct} derniere={i === avecCours.length - 1} />
          ))}
        </Section>
        <Section titre="Ventes" total={g.totalVentes} vide="Aucune vente">
          {g.ventes.map((v, i) => (
            <Ligne key={v.id} nom={v.nom} detail={`${v.quantite} parts · ${date(v.date)}`} montant={v.gain} pct={v.pct} derniere={i === g.ventes.length - 1} />
          ))}
        </Section>
        <Section titre="Dividendes" total={g.totalDividendes} vide="Aucun dividende">
          {g.dividendes.map((d, i) => (
            <Ligne key={d.id} nom={d.nom} detail={date(d.date)} montant={d.montant} derniere={i === g.dividendes.length - 1} />
          ))}
        </Section>
        {g.remboursements.length > 0 && (
          <Section titre="Remboursements" total={g.totalRemboursements}>
            {g.remboursements.map((r, i) => (
              <Ligne key={r.id} nom="Remboursement" detail={date(r.date)} montant={r.montant} derniere={i === g.remboursements.length - 1} />
            ))}
          </Section>
        )}
      </div>
    </div>
  )
}
