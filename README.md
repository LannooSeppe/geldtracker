# Geldtracker

Webapp om rekeningen, uitgaven, vaste kosten en spaardoelen bij te houden. Gebouwd met Next.js, Supabase en Tailwind, en online via Vercel.

## Lokaal starten

1. Installeer de pakketten met `npm install`.
2. Kopieer `.env.example` naar `.env.local` en vul je eigen sleutels in. Zet `.env.local` nooit op GitHub.
3. Start met `npm run dev` en open http://localhost:3000.

## Waar staat wat?

| Map | Inhoud |
| --- | --- |
| `app/` | Alleen de pagina's en API-routes |
| `features/` | De code per onderdeel, zoals `transactions`, `budgets` en `bank-import` |
| `components/` | Gedeelde bouwstenen en de loginformulieren |
| `lib/` | Algemene hulpfuncties en de verbinding met Supabase |
| `supabase/migrations/` | Alle wijzigingen aan de database, op volgorde |
| `tests/` | Automatische tests |
| `docs/` | Uitleg over de bankimport en de offlinefuncties |

## Controleren voor je iets online zet

```
npm run typecheck
npm run lint
npm test
npm run build
```

De databasetests (`tests/*-db.mjs`) draaien apart, zie `docs/webupdate.md`.

Alles wat op `main` komt, zet Vercel automatisch online. De servers staan in Dublin (`vercel.json`), dicht bij de database in Ierland.
