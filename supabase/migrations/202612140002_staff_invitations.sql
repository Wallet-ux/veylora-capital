begin;
create schema vc_private;
revoke all on schema vc_private from public, anon, authenticated, service_role;
grant usage on schema vc_private to vc_app;
create table vc_private.staff_invitations(
  user_id uuid primary key references auth.users(id),
  email text unique not null,
  role text not null references public.roles(name),
  approved_by text not null,
  expires_at timestamptz not null default now() + interval '24 hours',
  activated_at timestamptz
);
alter table vc_private.staff_invitations enable row level security;
grant select(user_id, expires_at, activated_at) on vc_private.staff_invitations to vc_app;
create policy pending on vc_private.staff_invitations for select to vc_app
 using (activated_at is null and expires_at > now());

-- An operator reserves a specific provider invitation UUID out of band.
-- No signup metadata, client role, or email match alone can grant membership.
create function vc_private.accept_staff(member uuid) returns void
language plpgsql security definer set search_path='' as $$
declare r vc_private.staff_invitations;
begin
  select i.* into strict r from vc_private.staff_invitations i
  join auth.users u on i.user_id=u.id and lower(u.email)=lower(i.email)
  where i.user_id=member and u.invited_at is not null and u.email_confirmed_at is not null
    and i.activated_at is null and i.expires_at>now()
    and exists(select 1 from auth.mfa_factors f where f.user_id=member
      and f.factor_type='totp' and f.status='verified')
    and not exists(select 1 from public.profiles p where p.id=member)
  for update of i;
  insert into public.profiles(id,email,first_name,last_name,username,country,suitability)
    values(member,r.email,'Veylora','Staff','staff_'||replace(member::text,'-',''),'ZZ',1);
  insert into public.user_roles(user_id,role) values(member,r.role);
  update vc_private.staff_invitations set activated_at=now() where user_id=member;
  insert into public.audit_logs(actor,action,target,detail)
    values(member,'Accepted verified staff invitation',member::text,
      jsonb_build_object('role',r.role,'approved_by',r.approved_by));
end $$;
revoke all on function vc_private.accept_staff(uuid) from public, anon, authenticated, service_role;
grant execute on function vc_private.accept_staff(uuid) to vc_app;
commit;
