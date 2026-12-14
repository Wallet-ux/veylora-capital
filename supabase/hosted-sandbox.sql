-- Dedicated account sandbox. Apply after core and seed, never to local practice.
begin;
revoke insert, update, delete, truncate on public.transactions,
 public.transaction_events, public.deposits, public.withdrawals,
 public.investments, public.ledger_entries, public.financial_adjustments,
 public.approvals, public.reconciliations from vc_app;
revoke usage on sequence public.ledger_entries_id_seq,public.transaction_events_id_seq from vc_app;
alter table public.profiles add constraint no_hosted_practice check (not synthetic);
commit;
