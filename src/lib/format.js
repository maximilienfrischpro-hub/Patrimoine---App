export const C = {
  bg:      '#F4F6FB',
  navy:    '#0F1B3C',
  blue:    '#2563EB',
  green:   '#16A34A',
  red:     '#DC2626',
  surface: '#FFFFFF',
  border:  '#E2E8F0',
  text:    '#0F172A',
  textSub: '#64748B',
  muted:   '#94A3B8',
}

export const fmtEur = (n, dec = 2) => new Intl.NumberFormat('fr-FR', {
  style: 'currency', currency: 'EUR', minimumFractionDigits: dec, maximumFractionDigits: dec,
}).format(n || 0)

export const fmtEurSigne = (n, dec = 2) => (n >= 0 ? '+' : '') + fmtEur(n, dec)

export const fmtPct = (n, dec = 2) =>
  (n >= 0 ? '+' : '') + Number(n || 0).toLocaleString('fr-FR', { minimumFractionDigits: dec, maximumFractionDigits: dec }) + ' %'

export const fmtDate = (iso, options = { day: 'numeric', month: 'short', year: 'numeric' }) =>
  new Date(iso + 'T12:00:00').toLocaleDateString('fr-FR', options)

export const couleurSigne = (v, surFondSombre = false) =>
  v >= 0 ? (surFondSombre ? '#4ADE80' : C.green) : (surFondSombre ? '#F87171' : C.red)
