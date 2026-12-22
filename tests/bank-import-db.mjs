import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
const db = new PGlite();
const id = (n) => "11111111-2222-4333-8444-55555555555" + n;
await db.exec(`create role anon; create role authenticated; create schema auth;
create function auth.uid() returns uuid language sql as $$ select '${id(1)}'::uuid $$;
create table accounts (id uuid primary key, user_id uuid, name text, type text, opening_balance_cents bigint, archived_at timestamptz);
insert into accounts values ('${id(2)}','${id(1)}','Bank','checking',4500,null), ('${id(3)}','${id(1)}','Gezamenlijk','checking',600,null), ('${id(4)}','${id(2)}','Ander','checking',300,null), ('${id(5)}','${id(1)}','Archief','checking',250,now());`);
await db.exec(`create type payment as enum ('income','expense');
create table transactions(id uuid primary key default gen_random_uuid(),user_id uuid,account_id uuid,type payment,amount_cents int,transaction_date date,description text,category text,merchant text,transfer_id uuid,recurring_expense_id uuid,receipt_path text,receipt_scanned boolean,receipt_items jsonb default '[]');
insert into transactions(id,user_id,account_id,type,amount_cents,transaction_date,description,category,receipt_path) values ('${id(7)}','${id(1)}','${id(2)}','expense',100,'2026-02-01','winkel','Horeca','private.jpg');`);
const sql = readFileSync(
  "supabase/migrations/20261222230000_bank_import.sql",
  "utf8",
);
await db.exec(sql);
await db.exec(sql);
await db.exec("set role authenticated");
const state = async (n) =>
  (await db.query("select public.bank_import_state($1) as value", [id(n)]))
    .rows[0].value;
const save = (s, rows) =>
  db.query("select public.bank_import_confirm($1,$2,$3)", [
    id(2),
    s.version,
    JSON.stringify(rows),
  ]);
const s = await state(2);
assert.equal(s.balance, 4400);
for (const n of [4, 5]) await assert.rejects(state(n), /account/);
const row = {
  date: "2026-02-03",
  cents: -100,
  description: "Winkel",
  category: "Horeca",
  alias: "Betaling",
};
for (const other of [2, 4, 5])
  await assert.rejects(
    save(s, [row, { ...row, other: id(other) }]),
    /invalid transfer/,
  );
assert.equal((await state(2)).balance, 4400);
await save(s, [
  { ...row, link: id(7) },
  row,
  { ...row, other: id(3), cents: -800 },
  { ...row, cents: 300, ref: "a".repeat(64) },
]);
await assert.rejects(save(s, [row]), /stale_import/);
const updated = await state(2);
assert.equal(updated.balance, 3800);
assert.equal((await state(3)).balance, 1400);
assert.ok(updated.history.some((b) => b.receipt && b.alias === "Betaling"));
await assert.rejects(
  save(updated, [{ ...row, ref: "a".repeat(64) }]),
  /unique/,
);
await assert.rejects(db.exec("select * from bank_matches"), /permission/);
await db.exec("reset role");
await db.exec(
  readFileSync(
    "supabase/migrations/20261207001000_add_delete_transfer.sql",
    "utf8",
  ),
);
await db.exec(
  "select delete_transfer((select transfer_id from transactions where transfer_id is not null limit 1))",
);
assert.equal((await state(3)).balance, 600);
console.log("DB PASS");
await db.close();
