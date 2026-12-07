import { requireAdmin } from "@/lib/admin";
import { listOrders } from "@/lib/admin-orders";
import { customersFrom } from "@/lib/customers";
import { Problem } from "@/components/admin/Widgets";
import { CustomerList } from "@/components/admin/CustomerList";
import { Freshness } from "@/components/admin/Pending";

export default async function Customers() {
  await requireAdmin("orders");
  const result = await listOrders();
  const title = <h1 className="text-adm-title font-semibold">Customers</h1>;
  if ("problem" in result) return <>{title}<Problem text={result.problem} /></>;
  // Emails and addresses stay on the server until a customer is opened.
  const rows = customersFrom(result.orders).map((c) => ({ id: c.id, name: c.name, names: c.names.join(", "), mobile: c.mobile, district: c.district, orders: c.orders.length, spent: c.spent, last: c.last }));
  return (
    <>
      {title}
      <Freshness at={result.readAt} />
      <CustomerList rows={rows} />
    </>
  );
}
