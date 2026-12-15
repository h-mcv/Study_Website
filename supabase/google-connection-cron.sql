-- Operator setup, only after installing google-connection-install.sql,
-- deploying the Edge Function and creating the corresponding Vault secrets.
-- google_background_project_url: https://<project-ref>.supabase.co
-- google_background_cron_secret: exactly GOOGLE_BACKGROUND_CRON_SECRET
-- in the Edge Function environment. Never commit either secret value.
create extension if not exists pg_cron;
create extension if not exists pg_net;
select cron.schedule(
 'studylc-google-background-refresh',
 '* * * * *',
 $job$
 select net.http_post(
  url := (select decrypted_secret from vault.decrypted_secrets where name='google_background_project_url' limit 1) || '/functions/v1/google-connection',
  headers := jsonb_build_object('Content-Type','application/json','x-google-sync-secret',
   (select decrypted_secret from vault.decrypted_secrets where name='google_background_cron_secret' limit 1)),
  body := '{"op":"tick"}'::jsonb,
  timeout_milliseconds := 150000
 )
 where exists(select 1 from vault.decrypted_secrets where name='google_background_project_url')
 and exists(select 1 from vault.decrypted_secrets where name='google_background_cron_secret');
 $job$
);
-- Stop the worker if needed:
-- select cron.unschedule('studylc-google-background-refresh');
