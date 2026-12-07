// Who may do what. No server or browser code here.
// Owner: ADMIN_EMAILS. Order staff: ADMIN_STAFF_EMAILS. Shop editor: ADMIN_EDITOR_EMAILS.

export type Role = "owner" | "staff" | "editor";
/** "any" is every signed-in admin; "owner" is the owner alone. */
export type Area = "any" | "owner" | "orders" | "products" | "stock" | "website";

const MAY: Record<Role, Area[]> = {
  owner: ["any", "owner", "orders", "products", "stock", "website"],
  staff: ["any", "orders", "stock"],
  editor: ["any", "products", "stock", "website"],
};

export const ROLE_NAMES: Record<Role, string> = { owner: "Owner", staff: "Order staff", editor: "Shop editor" };

export const can = (roles: readonly Role[], area: Area) => roles.some((r) => MAY[r].includes(area));
export const areasOf = (roles: readonly Role[]) => (["any", "owner", "orders", "products", "stock", "website"] as Area[]).filter((a) => can(roles, a));

export const emailList = (value: string | undefined) => (value ?? "").toLowerCase().split(/[,\s;]+/).filter((e) => e.includes("@"));
