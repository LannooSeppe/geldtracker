# Banktransacties importeren

Deze uitbreiding hoort bij Geldtracker met de eerder geleverde navigatie. Ze gebruikt de bestaande Next.js-app, Supabase-login, rekeningen, transacties, labels en vaste kosten. Er is geen banklogin nodig.

## Installatie

1. Gebruik de bestaande projectmap met de navigatie-update en een schone Git-werkmap. De laatste commit op de bundeltak bevat alle bankimportwijzigingen. Haal de tak op met `git fetch "$HOME\Downloads\geldtracker-bankimport.bundle" bankimport` en pas die commit toe met `git cherry-pick FETCH_HEAD`. De bundel veronderstelt dat je Git-repo commit c93e986 al kent.
2. Voer `supabase/migrations/20261222230000_bank_import.sql` eenmaal volledig uit in de SQL Editor van het bijbehorende Supabase-project. Met PowerShell kopieer je de SQL via `Get-Content -Raw .\supabase\migrations\20261222230000_bank_import.sql | Set-Clipboard`. Gebruik je al een migratiepipeline, laat die de migratie uitvoeren.
3. Gebruik de bestaande servervariabele `OPENAI_API_KEY` van de bonnenscanner. Plaats de sleutel uitsluitend in de serveromgeving of .env.local. De bestaande OpenAI SDK volstaat. Start lokaal met `npm.cmd run dev`.

## Werkwijze

Open **+ Boeken → Banktransacties importeren**. Selecteer één eurorekening. Kies maximaal vijf JPG-, PNG- of WebP-screenshots van dezelfde rekening. Toon de datumkoppen en laat ruimte voor het teken van het bedrag. Gebruik bij voorkeur het geboekte saldo met dezelfde peildatum. Dek persoonsgegevens af door rechthoeken te tekenen en controleer de donkere vlakken. Een klein scherm kan je ook vooraf bijsnijden. Kies vervolgens **Scannen met OpenAI**.

Elke afbeelding wordt in de browser opnieuw als JPEG opgebouwd en apart via de server naar OpenAI gestuurd. Dit gebruikt API-tegoed. De scanner stuurt geen opgeslagen boekingshistoriek mee. De app slaat de beelden niet op in Supabase. Het model gebruikt store=false. De verwerking door OpenAI valt onder de datacontroles van je API-account. Lees https://developers.openai.com/api/docs/guides/your-data voor de bewaartermijnen.

## Controle

- Controleer de rekening, het aantal zichtbare regels, bedrag, richting, datum en label. AI kan tekst missen, het jaar verkeerd afleiden en tekens verwisselen. Na correcties kies je de actie opnieuw. Alleen duidelijke nieuwe regels worden vooraf geselecteerd.
- De app bekijkt alle herkende regels samen en gebruikt elke bestaande boeking hooguit één keer. Ook een naam die een beetje anders geschreven is, wordt herkend. Ze vergelijkt bedragen in centen en gebruikt de omschrijving, winkel, gekoppelde banknaam, datum en eventuele bankreferentie. Bij gelijk bedrag en richting kan je een bestaande boeking tot drie dagen verschil koppelen. Een bekende referentie, reservering of vreemde valuta zonder eurobedrag wordt overgeslagen. Controleer onzekere overlap zelf.
- **Koppelen** voegt alleen een verwijzing toe en laat de bestaande bon, artikelen en labels intact. **Toch apart toevoegen** is voor echte afzonderlijke betalingen. Controleer een mogelijke vaste kost ook bij je planning om dubbele boeking te voorkomen.
- **Overschrijving tussen eigen rekeningen** maakt beide rekeningbewegingen samen. Kies de juiste tegenrekening en richting. Bij het importeren van de andere rekening kan je de bestaande tegenboeking koppelen of overslaan.
- Na bevestiging zet de app het saldo van de rekening gelijk met je bank. Dat gebeurt via het beginsaldo, er komt geen transactie bij. Boekingen met een latere datum blijven erbovenop staan. Je ziet het verschil vooraf, kunt dit uitzetten en kunt de saldo's na de import terugzetten.
- Een screenshot van je rekeningoverzicht volstaat om meerdere saldo's bij te werken. Een rekening wordt herkend aan haar naam of aan de laatste 4 cijfers die je bij **Rekeningen beheren** invult (daarvoor is de migratie `20270101210000_account_settings.sql` nodig).
- **Bevestigen** verwerkt de selectie in één databasetransactie. Bij een gewijzigde boekingslijst of onderbroken bevestiging kan je de vergelijking vernieuwen zonder een nieuwe AI-scan. Je selectie wordt dan gewist.

De tabel bank_matches bevat per gekoppelde transactie de eigenaar, rekening, omschrijving en eventueel de hash van de unieke bankreferentie. Verwijdering van de transactie verwijdert ook de koppeling. De app gebruikt geen service-role key.

## Tests

Voer `node --experimental-strip-types --test tests/bank-import.mjs`, `npm.cmd run lint` en `npm.cmd run build` uit. De optionele databasetest draait alleen in een tijdelijk PostgreSQL-model in het geheugen. Gebruik hiervoor `npm.cmd install --no-save --package-lock=false @electric-sql/pglite@0.6.4` en daarna `node tests/bank-import-db.mjs`. De test controleert eigendom, terugdraaien van een ongeldige reeks, herhalingen, bonkoppelingen, saldo en het verwijderen van een overschrijving.
