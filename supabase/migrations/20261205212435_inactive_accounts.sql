-- Rétention : comptes inactifs depuis 3 ans prévenus par e-mail, puis supprimés 30 jours plus tard (politique de confidentialité).
alter table public.profiles add column inactivity_warned_at timestamptz;
alter table public.email_outbox drop constraint email_outbox_template_check;
alter table public.email_outbox add constraint email_outbox_template_check
  check (template in ('welcome', 'invitation', 'report_ready', 'subscription_changed', 'security', 'verification_decision', 'ticket_reply', 'inactivity_warning'));
