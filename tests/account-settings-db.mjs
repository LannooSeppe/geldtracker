import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
const db = new PGlite();
const id = (n) => "11111111-2222-4333-8444-55555555555" + n;
await db.exec(`create role anon; create role authenticated; create schema auth; grant usage on schema auth to authenticated;
create function auth.uid() returns uuid language sql as $$ select nullif(current_setting('test.user',true),'')::uuid $$;
create table accounts (id uuid primary key, user_id uuid, name text, unique (id,user_id));
insert into accounts values ('${id(2)}','${id(1)}','Zicht'),('${id(3)}','${id(1)}','Spaar'),('${id(5)}','${id(4)}','Ander');`);
const sql = readFileSync("supabase/migrations/20270101210000_account_settings.sql", "utf8");
await db.exec(sql);
await db.exec(sql);
const as = (n) => db.exec(`reset role; select set_config('test.user','${id(n)}',false); set role authenticated`);
const upsert = (account, user, extra = "") =>
  db.query(`insert into account_settings(account_id,user_id,color,icon,digits) values ($1,$2,'blue','card','1234')
    on conflict (account_id) do update set color=excluded.color ${extra}`, [id(account), id(user)]);
await as(1);
await upsert(2, 1);
await upsert(2, 1);
// Saving the order keeps the chosen colour.
await db.query("insert into account_settings(account_id,user_id,position) values ($1,$2,3) on conflict (account_id) do update set position=excluded.position", [id(2), id(1)]);
const [row] = (await db.query("select * from account_settings")).rows;
assert.deepEqual([row.color, row.icon, row.digits, row.position], ["blue", "card", "1234", 3]);
// Nobody can attach settings to, or read settings of, another user's account.
await assert.rejects(upsert(5, 1), /foreign key/);
await assert.rejects(upsert(5, 4), /row-level security/);
await assert.rejects(db.exec("update account_settings set digits='12'"), /check/);
await as(4);
assert.equal((await db.query("select * from account_settings")).rows.length, 0);
assert.equal((await db.query("update account_settings set color='red'")).affectedRows, 0);
await db.exec("reset role; delete from accounts where id='" + id(2) + "'");
assert.equal((await db.query("select * from account_settings")).rows.length, 0);
console.log("account settings ok");
