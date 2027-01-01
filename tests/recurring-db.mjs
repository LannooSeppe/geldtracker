import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import { paymentDates } from "../features/recurring-expenses/schedule.ts";

// The database books the same days as the app shows, for today in Brussels.
const u = "11111111-1111-4111-8111-111111111111", a = "22222222-2222-4222-8222-222222222222";
const db = new PGlite();
await db.exec(`create role anon;create role authenticated;create role service_role;create schema auth;
create table auth.users(id uuid primary key);insert into auth.users values('${u}');
create function auth.uid() returns uuid language sql stable as $$select '${u}'::uuid$$;
create table public.accounts(id uuid primary key,user_id uuid,type text,archived_at timestamptz,created_at timestamptz default now());
insert into public.accounts values('${a}','${u}','checking',null);
create table public.transactions(id uuid primary key default gen_random_uuid(),user_id uuid,account_id uuid,type text,description text,category text,amount_cents bigint,transaction_date date,transfer_id uuid,receipt_items jsonb);
create table public.monthly_finance_targets(user_id uuid,month date,category text,amount_cents bigint,savings_paused boolean);
create table public.repayments(id uuid,user_id uuid,recipient text,amount_cents bigint,due_on date,direction text,transaction_id uuid);`);
const run = (name) => db.exec(readFileSync("supabase/migrations/" + name, "utf8").replace(/\r/g, ""));
await run("20261206224000_add_recurring_expenses.sql");
await run("20261207224500_book_recurring_expenses.sql");
await run("20261212180000_auto_book_recurring_expenses.sql");
await run("20261216010000_recurring_expense_categories.sql");
await db.exec(`insert into public.recurring_expenses(user_id,description,amount_cents,starts_on,due_day) values('${u}','oud',100,'2026-01-01',3)`);
await run("20270102100000_recurring_periods.sql");
await run("20270102100000_recurring_periods.sql");
assert.equal((await db.query("select period from public.recurring_expenses")).rows[0].period, "month");
await db.exec("delete from public.recurring_expenses");

const today = (await db.query("select (now() at time zone 'Europe/Brussels')::date::text d")).rows[0].d;
const shift = (days) => new Date(Date.parse(today) + days * 86400000).toISOString().slice(0, 10);
const cases = [];
for (const period of ["week", "month", "year"])
  for (const days of [0, -1, -6, -7, -8, -31, -45, -200, -364, -365, -366, -800, 1, 5, 40]) {
    const first = shift(days);
    const through = shift(-1000).slice(0, 7) + "-01";
    const id = (await db.query(`insert into public.recurring_expenses(user_id,description,amount_cents,starts_on,due_day,period,auto_booked_through)
      values($1,$2,100,$3,$4,$5,$6) returning id`, [u, period + days, first.slice(0, 7) + "-01", Number(first.slice(8)), period, through])).rows[0].id;
    cases.push({ id, period, first });
  }
await db.query("select public.book_due_recurring_expenses()");
await db.query("select public.book_due_recurring_expenses()");
for (const { id, period, first } of cases) {
  const booked = (await db.query("select transaction_date::text d from public.transactions where recurring_expense_id=$1 order by 1", [id])).rows.map((r) => r.d);
  const schedule = { starts_on: first.slice(0, 7) + "-01", due_day: Number(first.slice(8)), period };
  assert.deepEqual(booked, paymentDates(schedule, "2000-01-01", today), period + " " + first);
}
await run("20270102110000_notifications.sql");
await run("20270102110000_notifications.sql");
await db.exec("set role authenticated");
await assert.rejects(db.query("select * from public.push_config"), /permission denied/);
await assert.rejects(db.query("select * from public.push_sent"), /permission denied/);
await db.query("insert into public.push_subscriptions(endpoint,p256dh,auth) values('https://push.example/1',repeat('a',87),repeat('b',22))");
await assert.rejects(db.query(`insert into public.push_subscriptions(endpoint,user_id,p256dh,auth) values('https://push.example/2','${a}',repeat('a',87),repeat('b',22))`), /row-level security/);
console.log("Vaste kosten per week, maand en jaar en de meldingstabellen: in orde,", cases.length, "gevallen");
