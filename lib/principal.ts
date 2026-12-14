import type { Query } from "./database";
export type Principal = {
  id: string;
  staff: boolean;
  synthetic: boolean;
  token: string;
  role: string;
  permissions: string[];
  fresh: boolean;
};
export async function identify(q: Query, token: string) {
  return (
    await q<Principal>(
      `select p.id,s.staff,p.synthetic,s.token_hash token,r.role,
 coalesce(array(select capability from permissions where role=r.role),'{}') permissions,
 s.step_at>now()-interval '5 minutes' fresh
 from sessions s join profiles p on p.id=s.user_id left join user_roles r on p.id=r.user_id
 where token_hash=$1 and not p.suspended and s.staff=(r.role is not null)
 and s.created_at>now()-case when staff then interval '2 hours' else interval '12 hours' end
 and s.last_seen>now()-case when staff then interval '15 minutes' else interval '45 minutes' end`,
      [token],
    )
  )[0];
}
