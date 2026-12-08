begin;
create table public.account_agreements (
 user_id uuid primary key references auth.users(id) on delete cascade,
 terms_version text not null,
 privacy_version text not null,
 accepted_at timestamptz not null default now()
);
alter table public.account_agreements enable row level security;
revoke all on public.account_agreements from public,anon,authenticated;
grant select on public.account_agreements to authenticated;
grant all on public.account_agreements to service_role;
create policy own_agreement on public.account_agreements for select to authenticated using ((select auth.uid())=user_id);
create function public.accept_service_terms(p_version text) returns void
language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null then raise exception 'authentication_required'; end if;
 if p_version<>'2026-11-01' then raise exception 'invalid_version'; end if;
 insert into public.account_agreements(user_id,terms_version,privacy_version) values(auth.uid(),p_version,p_version)
 on conflict(user_id) do update set terms_version=excluded.terms_version,privacy_version=excluded.privacy_version,accepted_at=now();
end $$;
revoke all on function public.accept_service_terms(text) from public,anon;
grant execute on function public.accept_service_terms(text) to authenticated;

-- A link can only disable one subscription. It cannot log in, reveal an email,
-- change the recipient, or enable any preference. Only hashes are stored.
create table public.mail_unsubscribe_tokens (
 token_hash text primary key check(token_hash ~ '^[a-f0-9]{64}$'),
 user_id uuid not null references auth.users(id) on delete cascade,
 recipient text not null,
 kind text not null check(kind in ('news','anniversary')),
 expires_at timestamptz not null default now()+interval '90 days',
 consumed_at timestamptz
);
create index unsubscribe_owner on public.mail_unsubscribe_tokens(user_id,kind);
alter table public.mail_unsubscribe_tokens enable row level security;
revoke all on public.mail_unsubscribe_tokens from public,anon,authenticated;
grant all on public.mail_unsubscribe_tokens to service_role;
create function public.use_mail_unsubscribe(p_hash text,p_confirm boolean default false) returns jsonb
language plpgsql security definer set search_path='' as $$
declare t public.mail_unsubscribe_tokens%rowtype;
begin
 select * into t from public.mail_unsubscribe_tokens where token_hash=p_hash for update;
 if not found or t.expires_at<=now() or not exists(select 1 from public.notification_emails e where e.user_id=t.user_id and e.email=t.recipient) then
  return jsonb_build_object('status','invalid');
 end if;
 if t.consumed_at is not null then return jsonb_build_object('status','done','kind',t.kind); end if;
 if not p_confirm then return jsonb_build_object('status','ready','kind',t.kind); end if;
 update public.notification_preferences set
  anniversary_enabled=case when t.kind='anniversary' then false else anniversary_enabled end,
  news_digest_enabled=case when t.kind='news' then false else news_digest_enabled end,
  updated_at=now() where user_id=t.user_id;
 -- Replaying an old link after a subsequent opt-in must not change preferences.
 update public.mail_unsubscribe_tokens set consumed_at=now() where user_id=t.user_id and kind=t.kind and consumed_at is null;
 return jsonb_build_object('status','done','kind',t.kind);
end $$;
revoke all on function public.use_mail_unsubscribe(text,boolean) from public,anon,authenticated;
grant execute on function public.use_mail_unsubscribe(text,boolean) to service_role;

create function public.cleanup_private_mail_data() returns void
language plpgsql security definer set search_path='' as $$
begin
 delete from public.email_verification_requests where expires_at<now();
 delete from public.email_verification_receipts where expires_at<now();
 delete from public.mail_unsubscribe_tokens where expires_at<now();
 delete from public.email_delivery_logs where created_at<now()-interval '90 days';
 delete from public.news_mail_seen where created_at<now()-interval '8 days';
end $$;
revoke all on function public.cleanup_private_mail_data() from public,anon,authenticated;
grant execute on function public.cleanup_private_mail_data() to service_role;
commit;
