// Calculs du module PEA. Fonctions pures : aucun appel réseau, aucun état.
// Tout est recalculé depuis le carnet d'ordres et l'historique des cours,
// donc rien à sauvegarder à la fin de chaque mois ou de chaque année.

// Indices suivis via des ETF cotés en euros, dividendes réinvestis : le PEA encaisse
// des euros et des dividendes, le comparer à un indice nu en dollars serait faussé.
export const INDICES = { sp500: 'SXR8.DE', dowJones: 'SXRU.DE', cac40: 'CACC.PA' }

// Début du suivi PEA vs indices, identique à la feuille « Suivi PEA »
export const DEBUT_SUIVI = '2025-09-26'

// Argent qui entre ou sort du PEA. Ce n'est pas de la performance.
const FLUX = { apport: 1, parrainage: 1, saveback: 1, round_up: 1, retrait: -1 }

const num = v => Number(v) || 0
const EPS = 1e-9

const trierOrdres = ordres => [...ordres].sort((a, b) =>
  a.date.localeCompare(b.date) || String(a.created_at ?? '').localeCompare(String(b.created_at ?? '')))

// Lit une série [[date, valeur]] jour après jour en gardant la dernière valeur connue
const lecteur = (serie = []) => {
  let i = 0
  let valeur = null
  return date => {
    while (i < serie.length && serie[i][0] <= date) { valeur = serie[i][1]; i++ }
    return valeur
  }
}

// Une ligne par séance : { date, valeur, cash, apports, base }
// `base` = performance cumulée en base 100, neutralisée des apports (time-weighted return) :
// verser 1 000 € ne doit pas apparaître comme un gain de 1 000 €.
export function serieQuotidienne(ordres, historique) {
  const tries = trierOrdres(ordres)
  if (!tries.length) return []
  const tickers = [...new Set(tries.map(o => o.titres?.ticker).filter(Boolean))]
  const debut = tries[0].date
  const jours = [...new Set([
    ...tickers.flatMap(t => (historique[t] ?? []).map(([d]) => d)),
    tries[0].date, tries[tries.length - 1].date,
  ])].filter(d => d >= debut).sort()

  const cours = Object.fromEntries(tickers.map(t => [t, lecteur(historique[t])]))
  const dernierPrix = {}   // repli quand Yahoo ne connaît pas le titre : prix du dernier ordre
  const qte = {}
  let cash = 0, apports = 0, base = 100, precedente = 0, i = 0

  return jours.map(date => {
    let flux = 0
    while (i < tries.length && tries[i].date <= date) {
      const o = tries[i++]
      const m = num(o.montant)
      const t = o.titres?.ticker
      if (o.type in FLUX) { flux += FLUX[o.type] * m; cash += FLUX[o.type] * m }
      else if (o.type === 'achat') { cash -= m; if (t) { qte[t] = (qte[t] ?? 0) + num(o.quantite); dernierPrix[t] = num(o.prix_unitaire_brut) } }
      else if (o.type === 'vente') { cash += m; if (t) { qte[t] = (qte[t] ?? 0) - num(o.quantite); dernierPrix[t] = num(o.prix_unitaire_brut) } }
      else cash += m // dividende, remboursement, intérêt : du cash gagné, pas un versement
    }
    let titres = 0
    for (const t of tickers) {
      const prix = cours[t](date) ?? dernierPrix[t] ?? 0
      if (qte[t] > EPS) titres += qte[t] * prix
    }
    const valeur = cash + titres
    const depart = precedente + flux
    if (depart > EPS) base *= valeur / depart
    apports += flux
    precedente = valeur
    return { date, valeur, cash, apports, base }
  })
}

// Performance par période : longueur 7 = mois (AAAA-MM), longueur 4 = année (AAAA)
export function performancesParPeriode(serie, longueur) {
  const fins = new Map()
  for (const p of serie) fins.set(p.date.slice(0, longueur), p.base)
  let avant = 100
  return [...fins].map(([periode, base]) => {
    const pct = (base / avant - 1) * 100
    avant = base
    return { periode, pct }
  })
}

// Courbes base 100 du PEA et des indices, remises à 100 au premier jour de la période
export function comparaisonIndices(serie, historique) {
  if (!serie.length) return []
  const lecteurs = Object.entries(INDICES).map(([cle, t]) => [cle, lecteur(historique[t])])
  const origine = {}
  return serie.map(p => {
    const point = { date: p.date, pea: (p.base / serie[0].base) * 100 }
    for (const [cle, lire] of lecteurs) {
      const v = lire(p.date)
      if (v == null) continue
      origine[cle] ??= v
      point[cle] = (v / origine[cle]) * 100
    }
    return point
  })
}

// Positions ouvertes (PRU moyen pondéré, frais d'achat inclus) et gains réalisés.
// Même règle que get_positions() : une vente ne change pas le PRU.
export function gains(ordres) {
  const pos = {}
  const ventes = []
  const dividendes = []
  const remboursements = []
  for (const o of trierOrdres(ordres)) {
    const t = o.titres?.ticker
    const q = num(o.quantite)
    if (o.type === 'dividende') dividendes.push({ id: o.id, date: o.date, nom: o.titres?.nom || t, montant: num(o.montant) })
    if (o.type === 'remboursement') remboursements.push({ id: o.id, date: o.date, montant: num(o.montant) })
    if (!t) continue
    const p = (pos[t] ??= { ticker: t, nom: o.titres.nom, quantite: 0, pru: 0 })
    if (o.type === 'achat' && q > 0) {
      p.pru = (p.pru * p.quantite + num(o.prix_unitaire_brut) * q + num(o.frais)) / (p.quantite + q)
      p.quantite += q
    } else if (o.type === 'vente' && q > 0) {
      const cout = p.pru * q
      const gain = num(o.montant) - cout // montant = net de frais
      ventes.push({ id: o.id, date: o.date, nom: p.nom || t, quantite: q, gain, pct: cout > 0 ? (gain / cout) * 100 : 0 })
      p.quantite -= q
      if (p.quantite <= EPS) { p.quantite = 0; p.pru = 0 }
    }
  }
  const somme = (l, cle) => l.reduce((s, x) => s + x[cle], 0)
  return {
    positions: Object.values(pos).filter(p => p.quantite > 0),
    ventes: ventes.reverse(),
    dividendes: dividendes.reverse(),
    remboursements: remboursements.reverse(),
    totalVentes: somme(ventes, 'gain'),
    totalDividendes: somme(dividendes, 'montant'),
    totalRemboursements: somme(remboursements, 'montant'),
  }
}

// Filtre 1M / 6M / 1A / Tout
export function filtrerPeriode(serie, filtre) {
  const mois = { '1M': 1, '6M': 6, '1A': 12 }[filtre]
  if (!mois || !serie.length) return serie
  const d = new Date(serie[serie.length - 1].date + 'T12:00:00')
  d.setMonth(d.getMonth() - mois)
  const limite = d.toISOString().slice(0, 10)
  return serie.filter(p => p.date >= limite)
}
