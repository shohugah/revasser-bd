// Shared by the Team access screen and its save route.
import type { Grant } from "./roles";

export type Member = { email: string; name: string; can: Grant[] };

export const CHOICES: { id: Grant; name: string; about: string }[] = [
  { id: "orders", name: "Orders and customers", about: "See orders and customer details, and change order status." },
  { id: "products", name: "Products and prices", about: "Add and edit products, prices and stock. Cannot delete a product." },
  { id: "stock", name: "Stock", about: "See what is left of every piece." },
  { id: "website", name: "Website and SEO", about: "Home page, policy pages, photos, reviews and SEO." },
  { id: "export", name: "Download spreadsheets", about: "Download files of the parts ticked above. Order files hold customer details." },
];

export const validEmail = (v: string) => /^[a-z0-9][a-z0-9._%+-]{0,63}@[a-z0-9.-]+\.[a-z]{2,}$/.test(v);
