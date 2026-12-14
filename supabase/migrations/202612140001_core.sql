begin;
create role vc_app nologin noinherit nobypassrls;
create table profiles(
 id uuid primary key references auth.users(id), email text not null unique, first_name text not null, last_name text not null, username text unique not null, phone text, country char(2) not null,
 suitability smallint not null check(suitability between 1 and 5), consent_at timestamptz not null default now(), consent_version text not null default '2026-12', suspended boolean not null default false, synthetic boolean not null default false, timezone text not null default 'UTC', locale text not null default 'en-US', email_alerts boolean default false, market_alerts boolean default false);
create table roles(name text primary key);
insert into roles values ('super'),('finance'),('compliance'),('support'),('content'),('auditor');
create table permissions(role text references roles, capability text,primary key(role,capability));
insert into permissions values ('finance','money'),('compliance','review'),('support','tickets'),('content','publish'),('auditor','audit');
insert into permissions select 'super', capability from permissions;
create table user_roles(user_id uuid primary key references profiles, role text references roles not null);
create table sessions(token_hash text primary key,user_id uuid not null references profiles, staff boolean not null, created_at timestamptz default now(), last_seen timestamptz default now(),step_at timestamptz);
create table login_activity(id uuid primary key default gen_random_uuid(),user_id uuid references profiles,device text not null, at timestamptz default now(), staff boolean not null);
create table security_events(id uuid primary key default gen_random_uuid(),user_id uuid references profiles,event text not null, at timestamptz default now());
create table rate_limits(bucket text primary key, hits int not null, ends timestamptz not null);
create table audit_logs(id uuid primary key default gen_random_uuid(),actor uuid references profiles, action text not null,target text not null,detail jsonb not null default '{}',at timestamptz not null default clock_timestamp());
create table identity_verification(user_id uuid primary key references profiles, status text check(status in ('pending','reviewed','declined')), provider_ref text unique, verified_at timestamptz, created_at timestamptz default now());
create table privacy_requests(id uuid primary key default gen_random_uuid(),user_id uuid not null references profiles, kind text check(kind in ('export','deletion')), created_at timestamptz default now());
create table investment_plans(id int primary key,name text unique not null, minimum bigint not null check(minimum between 30000 and 10000000),objective text not null,risk smallint check(risk between 1 and 5) not null, horizon smallint not null check(horizon between 1 and 40), fee_bps int not null check(fee_bps between 0 and 500), projection_bps int not null check(projection_bps between -5000 and 2000),available boolean not null default true);
create table eligibility(plan_id int references investment_plans,country char(2),primary key(plan_id,country));
create table asset_classes(id int primary key check(id between 1 and 5),name text unique not null);
create table portfolio_allocations(plan_id int references investment_plans,asset_id int references asset_classes,weight int not null check(weight>0 and weight<100),primary key(plan_id,asset_id));
create function enforce_mix() returns trigger language plpgsql set search_path=public,pg_temp as $$
begin
 if exists(select 1 from investment_plans p left join portfolio_allocations a on p.id=a.plan_id group by p.id having count(a.asset_id)<>5 or sum(a.weight)<>100) then raise exception 'invalid allocation'; end if;
 return null;
end $$;
create constraint trigger mix after insert or update or delete on portfolio_allocations deferrable initially deferred for each row execute function enforce_mix();
create constraint trigger plan_mix after insert on investment_plans deferrable initially deferred for each row execute function enforce_mix();
create table portfolio_valuations(plan_id int references investment_plans, day date, nav int not null check(nav>0), source text not null check(source='simulation'),primary key(plan_id,day));
create table wallets(user_id uuid primary key references profiles,currency char(3) not null default 'USD' check(currency='USD'));
create table ledger_accounts(user_id uuid references wallets, name text check(name in ('cash','custody','clearing','fees','reserve','pnl')),primary key(user_id,name));
create table transactions(id uuid primary key default gen_random_uuid(), user_id uuid not null references wallets, request_id uuid not null,kind text not null check(kind in ('deposit','withdrawal','investment','redemption','fee','refund','correction','reversal')), amount bigint not null check(amount between 1 and 10000000), related uuid references transactions, at timestamptz not null default clock_timestamp(), unique(user_id,request_id),unique(user_id,id));
create unique index one_restitution on transactions(related) where kind in ('refund','reversal');
create table transaction_events(id bigint generated always as identity primary key,tx uuid not null references transactions,status text not null check(status in ('pending','completed','failed','reversed')),at timestamptz default clock_timestamp(),unique(tx,status));
create unique index one_outcome on transaction_events(tx) where status in ('completed','failed');
create table deposits(tx uuid primary key references transactions, rail text not null,provider_ref text unique);
create table withdrawals(tx uuid primary key references transactions,rail text not null,destination text not null check(destination='sandbox-linked'), confirmed_at timestamptz not null default now());
create table investments(id uuid primary key references transactions, user_id uuid not null references wallets,plan_id int references investment_plans not null,entry_nav int not null check(entry_nav>0),allocation int[] not null,foreign key(user_id,id) references transactions(user_id,id));
create unique index one_close on transactions(related) where kind='redemption';
-- One row represents both sides of one journal posting. Same currency, owner and amount by construction.
create table ledger_entries(id bigint generated always as identity primary key, user_id uuid not null,tx uuid not null, debit text not null,credit text not null, amount bigint not null check(amount>0),at timestamptz not null default clock_timestamp(),check(debit<>credit),unique(tx,debit,credit),foreign key(user_id,debit) references ledger_accounts,foreign key(user_id,credit) references ledger_accounts,foreign key(user_id,tx) references transactions(user_id,id));
create table financial_adjustments(tx uuid primary key references transactions,reason text not null check(length(reason)>=10),evidence text not null unique,initiator uuid not null references user_roles,at timestamptz default now());
create table approvals(tx uuid references transactions,actor uuid references user_roles,at timestamptz not null default clock_timestamp(),primary key(tx,actor));
create table reconciliations(tx uuid primary key references transactions,event_id text unique not null,amount bigint not null check(amount>0),at timestamptz default clock_timestamp());
create table support_tickets(id uuid primary key default gen_random_uuid(), user_id uuid not null references profiles,category text not null,subject text not null, priority text default 'normal' check(priority in ('normal','urgent','low')),assigned uuid references user_roles,status text default 'open' check(status in ('open','closed')),at timestamptz default clock_timestamp());
create table support_messages(id uuid primary key default gen_random_uuid(),ticket uuid not null references support_tickets,author uuid not null references profiles, body text not null,internal boolean not null default false,at timestamptz default clock_timestamp());
create table attachments(id uuid primary key default gen_random_uuid(),message uuid not null references support_messages, mime text not null, content bytea not null check(octet_length(content)<=1048576));
create table notifications(id uuid primary key default gen_random_uuid(),user_id uuid not null references profiles,body text not null,kind text not null,seen boolean not null default false, emailed_at timestamptz, at timestamptz default clock_timestamp());
create table platform_settings(key text primary key, value text not null);
create table market_data(symbol text, observed_at timestamptz, close numeric not null,provider text not null,primary key(symbol,observed_at));
create index delivery_queue on notifications(at) where emailed_at is null;
create index session_owner on sessions(user_id);
create index events_owner on security_events(user_id,at desc);
create index login_owner on login_activity(user_id,at desc);
create index journal_owner on ledger_entries(user_id,at);
create index tx_history on transactions(user_id,at desc);
create index status_history on transaction_events(tx,id desc);
create index position_owner on investments(user_id);
create index ticket_owner on support_tickets(user_id,at desc);
create index conversation on support_messages(ticket,at);
create index inbox on notifications(user_id,at desc);
create index audit_time on audit_logs(at desc);
create index rate_expiry on rate_limits(ends);
create function immutable_record() returns trigger language plpgsql set search_path='' as $$begin raise exception 'immutable record'; end$$;
revoke all on function immutable_record(), enforce_mix() from public;
do $$ declare n text;begin
 foreach n in array string_to_array('profiles roles permissions user_roles sessions login_activity security_events rate_limits audit_logs identity_verification privacy_requests investment_plans eligibility asset_classes portfolio_allocations portfolio_valuations wallets ledger_accounts transactions transaction_events deposits withdrawals investments ledger_entries financial_adjustments approvals reconciliations support_tickets support_messages attachments notifications platform_settings market_data',' ') loop
 execute format('alter table %I enable row level security',n);
 execute format('revoke all on %I from public,anon,authenticated,service_role,vc_app',n);
 execute format('grant select on %I to vc_app',n);
 execute format('create policy server_only on %I to vc_app using (true) with check (true)',n);
 if n not in ('roles','permissions','user_roles','portfolio_valuations','asset_classes','eligibility') then execute format('grant insert on %I to vc_app',n);end if;
 if n in ('ledger_entries','transactions','transaction_events','audit_logs','login_activity','security_events','financial_adjustments','approvals','reconciliations','investments','deposits','withdrawals','portfolio_valuations','support_messages') then
 execute format('create trigger immutable before update or delete on %I for each row execute function immutable_record()',n); end if;
 end loop;
end $$;
grant usage on schema public to vc_app;
grant usage on sequence ledger_entries_id_seq,transaction_events_id_seq to vc_app;
grant update on rate_limits,sessions,investment_plans,portfolio_allocations,support_tickets,identity_verification,platform_settings to vc_app;
grant update(suspended,locale,timezone,email_alerts,market_alerts) on profiles to vc_app;
grant update(seen,emailed_at) on notifications to vc_app;
grant delete on sessions,rate_limits to vc_app;
-- No browser data grants. Only the vetted application server may access these tables.
commit;
