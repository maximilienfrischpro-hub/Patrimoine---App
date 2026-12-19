-- 06 — PEA : type d'ordre "remboursement" (courtier / Amundi), compté comme du cash en plus
alter type public.type_ordre add value if not exists 'remboursement';

-- Reworld Media cote sous ALREW sur Euronext (ISIN FR0010820274), pas ALUNI
update public.titres set ticker = 'ALREW.PA', updated_at = now()
where ticker = 'ALUNI.PA' and isin = 'FR0010820274';
