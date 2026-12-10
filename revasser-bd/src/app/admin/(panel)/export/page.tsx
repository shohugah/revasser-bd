import { requireAdmin } from "@/lib/admin";
import { can } from "@/lib/roles";
import { card, heading, primary, title } from "@/components/admin/ui";

const FILES = [
  { kind: "orders", name: "Orders", about: "Every order with its items, totals, payment and delivery details.", area: "orders" as const },
  { kind: "customers", name: "Customers", about: "One line per customer: mobile, district, number of orders and money spent.", area: "orders" as const },
  { kind: "products", name: "Products", about: "Every product with its prices, stock and whether it shows in the shop.", area: "products" as const },
];

export default async function Export() {
  const admin = await requireAdmin("export");
  return (
    <>
      <h1 className={title}>Export</h1>
      <p className="mt-1 max-w-2xl text-sm text-adm-muted">Download your shop data as a spreadsheet file (CSV). It opens in Excel and Google Sheets. The file holds customer details, so keep it private. Each download is noted in Activity.</p>
      <ul className="mt-4 grid max-w-2xl gap-3">
        {FILES.filter((f) => can(admin.roles, f.area)).map((f) => (
          <li key={f.kind} className={`${card} flex flex-wrap items-center gap-3 p-4`}>
            <div className="min-w-0 flex-1 basis-56">
              <h2 className={heading}>{f.name}</h2>
              <p className="text-sm text-adm-muted">{f.about}</p>
            </div>
            <a href={`/api/admin/export?kind=${f.kind}`} className={primary} download>Download {f.name.toLowerCase()}</a>
          </li>
        ))}
      </ul>
    </>
  );
}
