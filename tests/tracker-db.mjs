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
await db.exec(`create table auth.users(id uuid primary key);insert into auth.users values ('${id(1)}'),('${id(2)}');
create table repayments(id uuid primary key default gen_random_uuid(),user_id uuid,transaction_id uuid,recipient text,description text,amount_cents bigint,direction text,due_on date);`);
const upgrade = readFileSync(
  "supabase/migrations/20261223040000_tracker.sql",
  "utf8",
);
await db.exec(upgrade);
await db.exec(upgrade);
await db.exec("set role authenticated");
const query = async (q, params = []) => (await db.query(q, params)).rows;
const state = async () =>
  (await query("select bank_import_state($1) as s", [id(2)]))[0].s;
const recover = async (kind) =>
  query(
    "select tracker_recover((select id from tracker_history where kind=$1 order by created_at desc limit 1),$1)",
    [kind],
  );
const batch = (ids, action, value = "") =>
  query("select tracker_batch($1,$2,$3)", [ids, action, value]);
const initial = await state();
const row = {
  date: "2026-02-01",
  cents: -100,
  description: "Cafe",
  alias: "Cafe",
  category: "Horeca",
};
const save = async (rows) =>
  query("select tracker_import($1,$2,$3)", [
    id(2),
    (await state()).version,
    JSON.stringify(rows),
  ]);
await save([row, { ...row, link: id(7) }, { ...row, other: id(3) }]);
assert.equal((await state()).balance, 4200);
await recover("import");
assert.deepEqual(await state(), initial);
await recover("trash");
assert.equal((await state()).balance, 4200);
const tx = (await state()).history.find((t) => t.transfer);
await batch([tx.id], "trash");
assert.equal((await state()).balance, 4300);
await recover("trash");
assert.equal((await state()).balance, 4200);
await save([{ ...row, cents: -7510 }]);
const recent = (await state()).history.find((r) => r.cents === -7510);
await batch([recent.id], "label", "Aangepast");
await assert.rejects(recover("import"), /changed/);
await assert.rejects(batch([recent.id, id(4)], "trash"), /missing/);
await batch([recent.id], "split", "Alex,Kim");
await assert.rejects(batch([recent.id], "trash"), /linked/);
assert.equal(
  (await query("select own_cents from tracker_shares"))[0].own_cents,
  2504,
);
await db.exec("reset role");
assert.equal(
  (await query("select sum(amount_cents)::bigint as n from repayments"))[0].n,
  5006,
);
await db.exec("update repayments set transaction_id=id");
await assert.rejects(
  db.exec("update transactions set amount_cents=20"),
  /linked/,
);
await assert.rejects(batch([recent.id], "unshare"), /linked/);
await db.exec(
  "update repayments set transaction_id=null; set role authenticated",
);
await batch([recent.id], "unshare");
await db.exec("reset role");
assert.equal((await query("select * from repayments")).length, 0);
await db.exec(
  "create or replace function auth.uid() returns uuid language sql as $$ select '" +
    id(2) +
    "'::uuid $$; set role authenticated;",
);
assert.equal((await query("select * from tracker_history")).length, 0);
await assert.rejects(batch([recent.id], "trash"), /missing/);
console.log("DB PASS");
await db.close();
