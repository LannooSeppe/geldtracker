-- Every morning at 06:30 UTC, which is 07:30 in winter and 08:30 in summer in Belgium.
create extension if not exists pg_cron;
create extension if not exists pg_net;
select cron.schedule('geldtracker-notify', '30 6 * * *', $job$
  select net.http_post(
    url := 'https://vaapwwyoxqmmokshnxig.supabase.co/functions/v1/notify',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-cron-key', (select cron_key::text from public.push_config)),
    body := '{}'::jsonb, timeout_milliseconds := 60000);
$job$);
