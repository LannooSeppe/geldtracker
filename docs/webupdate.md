# Geldtracker op het web

Deze commit bouwt voort op Geldtracker Plus, inclusief de eerdere bankimport. De app blijft een Next.js-webapp met Supabase. Er komen geen nieuwe productiedependencies of API-sleutels bij.

## Installatie

Start met een schone Git-werkmap op de branch met je eigen wijzigingen en Geldtracker Plus. Haal de branch geldtracker-web uit de bundel en gebruik alleen de laatste commit via cherry-pick. Zo neem je geen oudere versies van de app over. Bij een mergeconflict kun je de lopende cherry-pick annuleren met `git cherry-pick --abort`.

Kopieer in PowerShell de migratie uit de hoofdmap van de repository.

```powershell
$sql = Get-Content -Raw -Encoding UTF8 .\supabase\migrations\20261223050000_web.sql
if ($sql.Trim().EndsWith('commit;') -and $sql.Contains('tracker_deliver')) { Set-Clipboard -Value $sql }
```

Open in Supabase een nieuwe SQL-query. Plak de volledige tekst, selecteer geen fragment en voer alles eenmalig uit. Het script maakt indexen, twee functies en een afgeschermde tabel met ontvangstbewijzen voor offlineboekingen. Het wijzigt geen bestaande bedragen. Zonder deze migratie gebruikt de app de oude berekening en blijven offlineboekingen in de wachtrij.

Start met `npm.cmd run dev`. Test de offlinefuncties bij voorkeur met `npm.cmd run build` gevolgd door `npm.cmd run start`. Gebruik op je gsm HTTPS. Op dezelfde computer werkt localhost.

## Dagelijks gebruik

- Activeer **Meer → Offline boeken** eerst online met een aparte wachtzin van minstens twaalf tekens. Bewaar die zelf. De rekeninglijst en wachtrij zijn versleuteld in IndexedDB. De wachtzin kan niet worden hersteld. Gebruik één account per browserprofiel. Wis browsergegevens pas nadat alles verzonden is.
- Alleen het aparte uitgavenformulier werkt zonder netwerk. Daar kun je ook een bonfoto bewaren. De AI-scan, saldi en andere pagina’s vereisen verbinding. Open en ontgrendel de wachtrij om opnieuw te synchroniseren als je ze gesloten hebt. Bij een andere login blijft de wachtrij staan. Bij twijfel eerst controleren voor je iets handmatig opnieuw invoert.
- De serviceworker bewaart alleen de drie openbare bestanden voor het offlineformulier. Verhoog bij wijzigingen aan die bestanden de cacheversie in public/sw.js.
- Met het oogje vervaag je zichtbare eurobedragen. Kies onder **Profiel → Privacy op dit toestel** een schermcode. Met een geschikte browser kun je daar ook je lokale toestelontgrendeling toevoegen. Dit is een visueel schermslot, de server blijft Supabase-sessies controleren. Wie toegang tot de browseropslag heeft kan het schermslot omzeilen. Log uit op gedeelde toestellen.
- Swipe een gewone transactie naar links om te bewerken. Trek bovenaan omlaag om te vernieuwen. De knoppen blijven beschikbaar.
- Kies tot tien bonfoto’s tegelijk. Controleer het bijsnijden voor je scant en gebruik eventueel de volledige foto. Boek één bon tegelijk. De volgende foto staat klaar via **Volgende foto**. De lijst bestaat alleen in het geheugen. Een gelijke datum en bedrag geven een waarschuwing. Twee aankopen kunnen uiteraard hetzelfde bedrag hebben.
- Onder **Profiel → Mijn gegevens downloaden** vind je CSV en JSON. De JSON bevat ook herstelgegevens. Bewaar die privé. Foto’s, inloggegevens en onverzonden boekingen worden niet opgenomen.

## Controle

Gebruik `npm.cmd run lint`, `npm.cmd run build` en `node --experimental-strip-types --test tests/bank-date.mjs tests/bank-import.mjs tests/tracker.mjs`. De losse databasetests gebruiken een tijdelijke lokale PostgreSQL-omgeving via @electric-sql/pglite. Installeer die desgewenst met `npm.cmd install --no-save --package-lock=false @electric-sql/pglite` in een testkopie. Voer van daaruit `node tests/web-db.mjs` uit. Deze test vergelijkt 10.000 boekingen met de verkorte berekening en controleert eigendom, foto’s en herhaald verzenden.

Controleer op je eigen installatie ook het saldo, een overschrijving in beide richtingen, een bon, offline herstart en de export. De testen gebruiken fictieve gegevens. Een schermcode en het verbergen van bedragen zijn geen vervanging voor toestelbeveiliging.
