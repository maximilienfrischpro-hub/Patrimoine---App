// Historique quotidien des cours (Yahoo Finance), mis en cache dans cours_historique.
// Entrée : { tickers: string[], depuis: 'YYYY-MM-DD', force?: boolean }
// Sortie : { historique: { [ticker]: [date, cloture][] }, manquants: string[] }
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.39.0'

const TTL_HEURES = 4
// Indices de prix, et ETF en euros dividendes réinvestis (S&P 500, Dow Jones, CAC 40)
const INDICES = ['^GSPC', '^DJI', '^FCHI', 'EURUSD=X', 'SXR8.DE', 'SXRU.DE', 'CACC.PA']
const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}
const YAHOO_HEADERS = {
  'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
  'Accept': 'application/json',
}

type Point = [string, number]

const json = (corps: unknown, status = 200) =>
  new Response(JSON.stringify(corps), { status, headers: { ...CORS, 'Content-Type': 'application/json' } })

const decaler = (iso: string, jours: number) => {
  const d = new Date(iso + 'T00:00:00Z')
  d.setUTCDate(d.getUTCDate() + jours)
  return d.toISOString().slice(0, 10)
}

function cleService(): string {
  // Même contournement que get-cours : SUPABASE_SERVICE_ROLE_KEY peut être tronquée
  for (const nom of ['SERVICE_ROLE_KEY', 'SUPABASE_SERVICE_ROLE_KEY']) {
    const v = Deno.env.get(nom)
    if (v && v.length > 100) return v
  }
  throw new Error('Clé de service absente')
}

async function fetchYahoo(ticker: string, depuis: string): Promise<Point[]> {
  const debut = Math.floor(Date.parse(depuis + 'T00:00:00Z') / 1000)
  const fin = Math.floor(Date.now() / 1000) + 86400
  const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(ticker)}?period1=${debut}&period2=${fin}&interval=1d`
  try {
    const resp = await fetch(url, { headers: YAHOO_HEADERS })
    if (!resp.ok) { console.error(`Yahoo ${resp.status} pour ${ticker}`); return [] }
    const r = (await resp.json())?.chart?.result?.[0]
    const temps: number[] = r?.timestamp ?? []
    const closes: (number | null)[] = r?.indicators?.quote?.[0]?.close ?? []
    const decalage = r?.meta?.gmtoffset ?? 0 // date de séance = heure locale de la place
    const parDate = new Map<string, number>()
    temps.forEach((t, i) => {
      const c = closes[i]
      if (c && c > 0) parDate.set(new Date((t + decalage) * 1000).toISOString().slice(0, 10), c)
    })
    // Yahoo laisse parfois la dernière séance vide : on la complète avec le dernier cours connu
    const { regularMarketPrice: prix, regularMarketTime: heure } = r?.meta ?? {}
    if (prix > 0 && heure) {
      const jour = new Date((heure + decalage) * 1000).toISOString().slice(0, 10)
      if (jour >= depuis && !parDate.has(jour)) parDate.set(jour, prix)
    }
    return [...parDate]
  } catch (err) {
    console.error(`Yahoo échoué pour ${ticker}:`, err)
    return []
  }
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS })
  try {
    const { tickers, depuis, force = false } = await req.json()
    if (!Array.isArray(tickers) || !/^\d{4}-\d{2}-\d{2}$/.test(depuis ?? '') || depuis < '2015-01-01') {
      return json({ error: 'tickers (array) et depuis (YYYY-MM-DD) requis' }, 400)
    }
    const db = createClient(Deno.env.get('SUPABASE_URL') ?? '', cleService())

    // Tickers acceptés : indices, titres déjà en cache, et titres de l'appelant.
    // `titres` est lue avec la session de l'utilisateur (RLS) : service_role n'y a pas accès.
    const commeAppelant = createClient(Deno.env.get('SUPABASE_URL') ?? '', Deno.env.get('SUPABASE_ANON_KEY') ?? '', {
      global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } },
    })
    const [{ data: titres }, { data: enCache }] = await Promise.all([
      commeAppelant.from('titres').select('ticker'),
      db.from('cours_cache').select('ticker'),
    ])
    const autorises = new Set([...INDICES, ...[...(titres ?? []), ...(enCache ?? [])].map((t) => t.ticker)])
    const demandes = [...new Set(tickers as string[])].filter((t) => autorises.has(t))

    const lireCache = async (ticker: string) => {
      const lignes: { date: string; cloture: number; maj_at: string }[] = []
      for (let i = 0; ; i += 1000) { // l'API plafonne à 1000 lignes par requête
        const { data, error } = await db.from('cours_historique').select('date, cloture, maj_at')
          .eq('ticker', ticker).gte('date', depuis).order('date').range(i, i + 999)
        if (error) throw error
        lignes.push(...data)
        if (data.length < 1000) return lignes
      }
    }

    const historique: Record<string, Point[]> = {}
    const manquants: string[] = []

    await Promise.all(demandes.map(async (ticker) => {
      const cache = await lireCache(ticker)
      const dernier = cache.at(-1)
      const ageH = dernier ? (Date.now() - Date.parse(dernier.maj_at)) / 3600000 : Infinity
      const points = new Map<string, number>(cache.map((l) => [l.date, Number(l.cloture)]))

      if (force || ageH >= TTL_HEURES) {
        // Cache complet : on ne recharge que la fin. Sinon, tout depuis l'origine.
        const complet = cache.length > 0 && cache[0].date <= decaler(depuis, 7)
        const frais = await fetchYahoo(ticker, complet ? decaler(dernier!.date, -7) : depuis)
        if (frais.length) {
          const maj_at = new Date().toISOString()
          const { error } = await db.from('cours_historique')
            .upsert(frais.map(([date, cloture]) => ({ ticker, date, cloture, maj_at })), { onConflict: 'ticker,date' })
          if (error) console.error('Upsert échoué pour', ticker, error.message)
          frais.forEach(([d, c]) => points.set(d, c))
        }
      }
      if (points.size) historique[ticker] = [...points].filter(([d]) => d >= depuis).sort((a, b) => a[0] < b[0] ? -1 : 1)
      else manquants.push(ticker)
    }))

    return json({ historique, manquants })
  } catch (err) {
    console.error('get-historique:', err)
    return json({ error: 'Historique indisponible' }, 500)
  }
})
