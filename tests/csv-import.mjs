import test from "node:test";
import assert from "node:assert/strict";
import { csvCents, csvDate, csvToRows, decodeCsv, guessColumns, readCsv } from "../features/bank-import/csv.ts";

const today = "2027-01-02";
const read = (text, options) => {
  const table = readCsv(text);
  return csvToRows(table, guessColumns(table, today), today, options);
};
const brief = ({ rows }) => rows.map((row) => [row.date, row.cents, row.description]);

test("amounts in every notation", () => {
  for (const [text, cents] of [["-1.234,56", -123456], ["1,234.56", 123456], ["12,5", 1250], ["+7", 700], ["12.50 EUR", 1250],
    ["1 234,00", 123400], ["1.234.567,89", 123456789], ["15,00-", -1500], ["€ 3,20", 320], ["1.500", 150000], ["-0,05", -5], ["12,500", 1250000]])
    assert.equal(csvCents(text), cents, text);
  for (const text of ["", "abc", "12,345,6", "01-02-2027", "BE12", "1,2345"]) assert.equal(csvCents(text), null, text);
});
test("dates", () => {
  for (const text of ["31/12/2026", "31-12-2026", "2026-12-31 10:22:01", "20261231", "31.12.2026", "2026/12/31"])
    assert.equal(csvDate(text, today), "2026-12-31", text);
  assert.equal(csvDate("31/02/2026", today), null);
});
test("Crelan style", () => {
  const result = read(`Datum;Bedrag;Munt;Tegenpartij;Rekening tegenpartij;Type verrichting;Mededeling
31/12/2026;-45,20;EUR;COLRUYT GENT;BE11 2222 3333 4444;Betaling Bancontact;
30/12/2026;2.100,00;EUR;WERKGEVER NV;BE55 6666 7777 8888;Overschrijving;loon december
29/12/2026;-200,00;EUR;Seppe;BE99 1111 2222 4321;Overschrijving;sparen`, { ownDigits: ["4321"] });
  assert.deepEqual(brief(result), [["2026-12-31", -4520, "COLRUYT GENT"], ["2026-12-30", 210000, "WERKGEVER NV"], ["2026-12-29", -20000, "Seppe"]]);
  assert.deepEqual(result.rows.map((row) => row.internal), [false, false, true]);
  assert.equal(result.balance, null);
});
test("KBC style with balance and long texts", () => {
  const head = "Rekeningnummer;Rubrieknaam;Naam;Munt;Afschriftnummer;Datum;Omschrijving;Valuta;Bedrag;Saldo;credit;debet;rekeningnummer tegenpartij;BIC tegenpartij;Naam tegenpartij;Adres tegenpartij;gestructureerde mededeling;Vrije mededeling";
  const result = read(`${head}
BE00 1111 2222 3333;;ROBBE;EUR;2026001;31/12/2026;BETALING VIA BANCONTACT 31-12-2026 OM 12.30 UUR DELHAIZE GENT MET KBC-DEBETKAART 6703 XXXX;31/12/2026;-12,30;987,70;;-12,30;;;;;;
BE00 1111 2222 3333;;ROBBE;EUR;2026001;30/12/2026;OVERSCHRIJVING VAN;30/12/2026;1000,00;1000,00;1000,00;;BE12;KRED;JAN JANSSENS;;;huur`);
  assert.deepEqual(brief(result), [["2026-12-31", -1230, "DELHAIZE GENT"], ["2026-12-30", 100000, "JAN JANSSENS"]]);
  assert.equal(result.balance, 98770);
});
test("Belfius style with lines above the table, oldest first", () => {
  const result = read(`Boekingsdatum vanaf;01/12/2026
Bedrag vanaf;
Rekening;BE00
;
Rekening;Boekingsdatum;Rekeninguittrekselnummer;Transactienummer;Rekening tegenpartij;Naam tegenpartij bevat;Straat en nummer;Postcode en plaats;Transactie;Valutadatum;Bedrag;Devies;BIC;Landcode;Mededelingen
BE00;01/12/2026;1;1;BE12;"Jan ""de"" bakker; Gent";;;AANKOOP;01/12/2026;-5,00;EUR;;;
BE00;02/12/2026;1;2;;;;;AANKOOP BANCONTACT 02/12 FRITUUR;02/12/2026;-9,50;USD;;;`);
  assert.deepEqual(brief(result), [["2026-12-01", -500, 'Jan "de" bakker; Gent'], ["2026-12-02", -950, "FRITUUR"]]);
  assert.equal(result.rows[1].status, "foreign");
});
test("BNP, ING and Revolut styles", () => {
  const bnp = read(`Volgnummer;Uitvoeringsdatum;Valutadatum;Bedrag;Valuta rekening;Rekeningnummer;Type verrichting;Tegenpartij;Naam van de tegenpartij;Mededeling;Details;Status;Reden van weigering
2026-1;31/12/2026;31/12/2026;-8,00;EUR;BE00;Kaart;;BAKKER;;;Geaccepteerd;
2026-2;31/12/2026;31/12/2026;-9,00;EUR;BE00;Domiciliering;;TELENET;;;Geweigerd;saldo`);
  assert.deepEqual(brief(bnp), [["2026-12-31", -800, "BAKKER"]]);
  assert.equal(bnp.refused, 1);
  const ing = read(`Rekeningnummer;Naam van de rekening;Rekening tegenpartij;Omzetnummer;Boekingsdatum;Valutadatum;Bedrag;Munteenheid;Omschrijving;Detail van de omzet;Bericht
BE00;S;;1;31/12/2026;31/12/2026;-3,00;EUR;Aankoop - Bancontact Panos Gent;x;
BE01;S;;1;31/12/2026;31/12/2026;-4,00;EUR;Proxy;x;`, { account: "BE01" });
  assert.deepEqual(brief(ing), [["2026-12-31", -400, "Proxy"]]);
  const revolut = read(`Type,Product,Started Date,Completed Date,Description,Amount,Fee,Currency,State,Balance
CARD_PAYMENT,Current,2026-12-30 10:00:00,2026-12-31 11:00:00,Spotify,-10.99,0.00,EUR,COMPLETED,20.00
CARD_PAYMENT,Current,2026-12-31 10:00:00,,Bolt,-5.00,0.00,EUR,REVERTED,`);
  assert.deepEqual(brief(revolut), [["2026-12-31", -1099, "Spotify"]]);
});
test("French headers, separate debit and credit, old encoding", () => {
  const bytes = Uint8Array.from(Buffer.from("Date;Libellé;Débit;Crédit\r\n31/12/2026;Café;3,50;\r\n30/12/2026;Salaire;;100,00\r\n", "latin1")).buffer;
  assert.deepEqual(brief(read(decodeCsv(bytes))), [["2026-12-31", -350, "Café"], ["2026-12-30", 10000, "Salaire"]]);
});
test("from date, separate sign column and unreadable files", () => {
  const text = "Datum;Naam / Omschrijving;Af Bij;Bedrag\n20261231;Winkel;Af;10,00\n20261201;Loon;Bij;20,00\nTotaal;;;";
  assert.deepEqual(brief(read(text, { from: "2026-12-15" })), [["2026-12-31", -1000, "Winkel"]]);
  assert.equal(read(text).unread, 1);
  assert.equal(readCsv("zomaar tekst\nnog een regel"), null);
});
