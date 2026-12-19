import { useState, useEffect, useCallback } from 'react'
import { supabase } from './supabase'
import { serieQuotidienne, gains, INDICES } from './pea'

// Charge le carnet d'ordres et les cours, puis calcule tout ce qu'affichent les pages PEA
export function usePea() {
  const [etat, setEtat] = useState({ loading: true, refreshing: false, error: '', avertissement: '', donnees: null })

  const charger = useCallback(async (force = false) => {
    if (force) setEtat(e => ({ ...e, refreshing: true }))
    try {
      const { data: ordres, error: errOrdres } = await supabase
        .from('carnet_ordres')
        .select('id, date, type, quantite, prix_unitaire_brut, frais, montant, created_at, titres(id, ticker, nom)')
        .order('date')
      if (errOrdres) throw new Error(errOrdres.message)

      const g = gains(ordres)
      let historique = {}
      let avertissement = ''

      if (ordres.length) {
        const tickers = [...new Set(ordres.map(o => o.titres?.ticker).filter(Boolean))]
        const { data, error } = await supabase.functions.invoke('get-historique', {
          body: { tickers: [...tickers, ...Object.values(INDICES)], depuis: ordres[0].date, force },
        })
        if (error) avertissement = 'Historique des cours indisponible : graphiques et performances masqués.'
        else historique = data?.historique ?? {}
      }

      // Cours actuel et clôture précédente de chaque ligne détenue
      const cours = {}
      for (const { ticker } of g.positions) {
        const h = historique[ticker]
        if (h?.length) cours[ticker] = { prix: h.at(-1)[1], veille: h.at(-2)?.[1] ?? h.at(-1)[1], date: h.at(-1)[0] }
      }
      const sansCours = g.positions.map(p => p.ticker).filter(t => !cours[t])
      if (sansCours.length) {
        const { data } = await supabase.functions.invoke('get-cours', { body: { tickers: sansCours, force } })
        for (const [t, c] of Object.entries(data?.cours ?? {})) cours[t] = { prix: c.prix, veille: c.prix_veille, date: null }
      }

      const serie = avertissement ? [] : serieQuotidienne(ordres, historique)
      const espece = { apport: 1, parrainage: 1, saveback: 1, round_up: 1, dividende: 1, remboursement: 1, interet: 1, vente: 1, achat: -1, retrait: -1 }
      const cash = ordres.reduce((s, o) => s + (espece[o.type] ?? 0) * Number(o.montant), 0)

      const positions = g.positions.map(p => {
        const c = cours[p.ticker]
        return {
          ...p,
          aCompleter: !p.nom,
          cours: c,
          valeur: c ? p.quantite * c.prix : 0,
          latent: c ? p.quantite * (c.prix - p.pru) : 0,
          pct: c && p.pru > 0 ? (c.prix / p.pru - 1) * 100 : 0,
          variationJour: c ? p.quantite * (c.prix - c.veille) : 0,
        }
      }).sort((a, b) => b.valeur - a.valeur)

      setEtat({ loading: false, refreshing: false, error: '', avertissement, donnees: { ordres, historique, serie, positions, cash, gains: g } })
    } catch (err) {
      setEtat(e => ({ ...e, loading: false, refreshing: false, error: 'Erreur de chargement : ' + (err.message ?? err) }))
    }
  }, [])

  useEffect(() => { charger() }, [charger])

  return { ...etat, rafraichir: () => charger(true) }
}
