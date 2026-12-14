import { z } from "zod";
import { isValidPhoneNumber } from "libphonenumber-js";
import { regions } from "./domain";
import type { Query } from "./database";
export const details = z.strictObject({
  first: z.string().trim().min(1).max(60),
  last: z.string().trim().min(1).max(60),
  username: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9_]{3,32}$/),
  phone: z
    .string()
    .regex(/^\+\d{7,15}$/)
    .refine((v) => isValidPhoneNumber(v)),
  country: z.enum(regions),
  risk: z.coerce.number().int().min(1).max(5),
  accept: z.literal("on"),
});
export async function createProfile(
  q: Query,
  id: string,
  email: string,
  data: z.infer<typeof details>,
  synthetic = false,
) {
  await q(
    "insert into profiles(id,email,first_name,last_name,username,phone,country,suitability,synthetic) values($1,$2,$3,$4,$5,$6,$7,$8,$9)",
    [
      id,
      email,
      data.first,
      data.last,
      data.username,
      data.phone,
      data.country,
      data.risk,
      synthetic,
    ],
  );
  await q("insert into wallets(user_id) values($1)", [id]);
  await q(
    "insert into ledger_accounts select $1,unnest(string_to_array('cash custody clearing fees reserve pnl',' '))",
    [id],
  );
}
