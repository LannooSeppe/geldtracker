import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
const db = new PGlite();
const id = (n) => "11111111-2222-4333-8444-" + String(n).padStart(12, "0");
await db.exec(`create role anon; create role authenticated; create schema auth; grant usage on schema auth to authenticated;
create function auth.uid() returns uuid language sql as $$ select '${id(1)}'::uuid $$;
create table auth.users(id uuid primary key);insert into auth.users values ('${id(1)}'),('${id(2)}');
create table accounts(id uuid primary key,user_id uuid,archived_at timestamptz);
insert into accounts values ('${id(3)}','${id(1)}',null),('${id(4)}','${id(2)}',null),('${id(5)}','${id(1)}',now());
create type payment as enum ('expense','income');
create table transactions(id uuid primary key default gen_random_uuid(),user_id uuid,account_id uuid,type payment,amount_cents bigint,category text,description text,transaction_date date,transfer_id uuid,receipt_path text,receipt_items jsonb,created_at timestamptz default now());
grant select on transactions to authenticated;
insert into transactions(user_id,account_id,type,amount_cents,category,transaction_date,transfer_id,receipt_items)
select '${id(1)}','${id(3)}',case when i%3=0 then 'income' else 'expense' end::payment,i,'Test','2026-12-23'::date+i%100-60,case when i%7=0 then gen_random_uuid() end,'[{"category":"Eten"}]' from generate_series(1,10000)i;
insert into transactions(user_id,category) values('${id(2)}','Hidden');`);
const sql = readFileSync("supabase/migrations/20261223050000_web.sql", "utf8");
await db.exec(sql);
await db.exec(sql);
await db.exec("set role authenticated");
const query = async (q, args = []) => (await db.query(q, args)).rows;
const roll = async (mode) =>
  (await query("select tracker_rollup('2026-12-23',$1) as r", [mode]))[0].r;
const compact = await roll(false);
assert.deepEqual(compact.labels, ["Test"]);
assert.deepEqual((await roll(true)).items, ["Eten"]);
const totals = (rows) =>
  rows.reduce(
    (a, t) => {
      const n = Number(t.amount_cents) * (t.type === "income" ? 1 : -1);
      const current = t.transaction_date.startsWith("2026-12");
      a[0] += n;
      if (t.transaction_date <= "2026-12-23") {
        a[1] += n;
        if (current && t.internal) a[2] += n;
      }
      if (current && !t.internal) a[n > 0 ? 3 : 4] += n;
      return a;
    },
    [0, 0, 0, 0, 0],
  );
const raw = await query(
  "select type,amount_cents,transaction_date::text,transfer_id is not null as internal from transactions where category='Test'",
);
assert.deepEqual(totals(compact.totals), totals(raw));
console.log("summary", raw.length, compact.totals.length);
const send = (account, token = 6, owner = 1) =>
  query(
    "select tracker_deliver($1,$2,$3,'2026-12-22',1337,'Eten','Brood',null)",
    [id(owner), id(token), id(account)],
  );
await assert.rejects(send(4));
await assert.rejects(send(5));
await assert.rejects(send(3, 6, 2));
assert.deepEqual(await send(3), await send(3));
assert.equal(
  (await query("select * from transactions where description='Brood'")).length,
  1,
);
await assert.rejects(query("select * from tracker_deliveries"));
const withPhoto = (path) => query(
  "select tracker_deliver($1,$2,$3,'2026-12-22',375,'Eten','Bon',$4)",
  [id(1), id(7), id(3), path],
);
await assert.rejects(withPhoto(id(2)+"/"+id(7)+".jpg"));
const path=id(1)+"/"+id(7)+".jpg";
assert.deepEqual(await withPhoto(path),await withPhoto(path));
assert.equal((await query("select * from transactions where receipt_path=$1",[path])).length,1);
await db.exec("reset role; delete from transactions where description='Brood'; set role authenticated;");
await send(3);
assert.equal((await query("select * from transactions where description='Brood'")).length,0);
console.log("DB PASS");
await db.close();
