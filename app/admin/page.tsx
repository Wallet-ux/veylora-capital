import { redirect, notFound } from "next/navigation";
import { publicPreview, hostedSandbox } from "@/lib/release";
import { database } from "@/lib/database";
import { current } from "@/lib/session";
import { consoleData } from "@/lib/administration";
import { plans } from "@/lib/catalog";
import { uploadsEnabled } from "@/lib/actions";
import { AdminConsole } from "@/components/admin";
export const metadata = {
  title: "Administration",
  robots: { index: false, follow: false },
};
export default async function AdminPage() {
  if (publicPreview) notFound();
  const db = await database(),
    u = await current(db.q);
  if (!u?.staff || u.synthetic) redirect("/admin-login");
  const [data, products] = await Promise.all([
    consoleData(db.q, u),
    plans(db.q),
  ]);
  return (
    <AdminConsole
      readOnlyFinance={hostedSandbox}
      data={JSON.parse(JSON.stringify(data))}
      plans={products}
      uploads={uploadsEnabled()}
    />
  );
}
