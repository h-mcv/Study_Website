-- Apply only after the RPC and updated clients have been deployed and old
-- service-worker clients have had time to update. Legacy clients cannot sync
-- after this migration; monitor and communicate the transition.
revoke insert, update on public.study_state from public, anon, authenticated;
