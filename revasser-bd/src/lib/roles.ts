// Who may do what. No server or browser code here.
// Owner: ADMIN_EMAILS. Order staff: ADMIN_STAFF_EMAILS. Shop editor: ADMIN_EDITOR_EMAILS.

/** The tick boxes on the Team access page. */
export const GRANTS = ["orders", "products", "stock", "website", "export"] as const;
export type Grant = (typeof GRANTS)[number];
export type Role = "owner" | "staff" | "editor" | `can:${Grant}`;
/** "any" is every signed-in admin; "owner" is the owner alone; "export" is downloading files. */
export type Area = "any" | "owner" | "orders" | "products" | "stock" | "website" | "export";

const MAY: Record<Role, Area[]> = {
  owner: ["any", "owner", "orders", "products", "stock", "website", "export"],
  staff: ["any", "orders", "stock", "export"],
  editor: ["any", "products", "stock", "website", "export"],
  "can:orders": ["any", "orders"],
  "can:products": ["any", "products"],
  "can:stock": ["any", "stock"],
  "can:website": ["any", "website"],
  "can:export": ["any", "export"],
};

export const ROLE_NAMES: Record<"owner" | "staff" | "editor", string> = { owner: "Owner", staff: "Order staff", editor: "Shop editor" };

export const can = (roles: readonly Role[], area: Area) => roles.some((r) => MAY[r].includes(area));
export const areasOf = (roles: readonly Role[]) => (["any", "owner", "orders", "products", "stock", "website", "export"] as Area[]).filter((a) => can(roles, a));

export const emailList = (value: string | undefined) => (value ?? "").toLowerCase().split(/[,\s;]+/).filter((e) => e.includes("@"));
