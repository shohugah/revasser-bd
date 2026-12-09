import { requireAdmin } from "@/lib/admin";
import { listOrders } from "@/lib/admin-orders";
import { Problem } from "@/components/admin/Widgets";
import { OrderList } from "@/components/admin/OrderList";
import { Freshness } from "@/components/admin/Pending";

export default async function Orders() {
  await requireAdmin("orders");
  const result = await listOrders();
  const title = <h1 className="text-adm-title font-semibold">Orders</h1>;
  if ("problem" in result) return <>{title}<Problem text={result.problem} /></>;
  // The list needs only these; street addresses and emails stay on the server until an order is opened.
  const rows = result.orders.map(({ orderNo, date, status, name, mobile, total, paymentFlag, payment, district, items, message, lines, stockReturned, paymentChecked }) => ({ orderNo, date, status, name, mobile, total, flagged: !!paymentFlag, payment, district, items, message, lines, stockReturned, paymentChecked }));
  return (
    <>
      {title}
      <Freshness at={result.readAt} />
      <OrderList rows={rows} />
    </>
  );
}
