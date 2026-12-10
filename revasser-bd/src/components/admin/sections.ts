import { BarChart3, Boxes, Download, HeartPulse, History, FileText, Images, LayoutDashboard, Package, Percent, Puzzle, Search, Settings, ShoppingCart, Sparkles, Star, UserCog, Users } from "lucide-react";
import type { Area } from "@/lib/roles";

// `area` says who sees the item. The screen and its save route check it again on the server.
export const SECTIONS: { slug: string; name: string; icon: typeof Package; area: Area; stage: number; about: string }[] = [
  { slug: "", name: "Dashboard", icon: LayoutDashboard, area: "any", stage: 2, about: "Sales, order statuses and low stock at a glance." },
  { slug: "assistant", name: "AI Assistant", icon: Sparkles, area: "owner", stage: 11, about: "Type a command and approve what it suggests." },
  { slug: "products", name: "Products", icon: Package, area: "products", stage: 3, about: "Add, edit and hide products, upload photos, set prices and stock." },
  { slug: "stock", name: "Stock", icon: Boxes, area: "stock", stage: 8, about: "What is left of every piece." },
  { slug: "orders", name: "Orders", icon: ShoppingCart, area: "orders", stage: 4, about: "See orders and change their status." },
  { slug: "customers", name: "Customers", icon: Users, area: "orders", stage: 5, about: "Customers built from your orders." },
  { slug: "coupons", name: "Coupons", icon: Percent, area: "owner", stage: 5, about: "Create and switch off discount codes." },
  { slug: "reviews", name: "Reviews", icon: Star, area: "website", stage: 5, about: "Add, edit and remove customer reviews." },
  { slug: "analytics", name: "Analytics", icon: BarChart3, area: "owner", stage: 2, about: "Sales charts and best sellers." },
  { slug: "content", name: "Website Content", icon: FileText, area: "website", stage: 6, about: "Home page and policy pages." },
  { slug: "media", name: "Photos", icon: Images, area: "website", stage: 8, about: "Every photo on the shop and where it is used." },
  { slug: "seo", name: "SEO", icon: Search, area: "website", stage: 6, about: "Titles and descriptions for Google and sharing." },
  { slug: "activity", name: "Activity", icon: History, area: "owner", stage: 7, about: "Who changed what, and when." },
  { slug: "export", name: "Export", icon: Download, area: "export", stage: 9, about: "Download orders, customers and products as a spreadsheet." },
  { slug: "team", name: "Team access", icon: UserCog, area: "owner", stage: 10, about: "Add workers and choose what each one can open." },
  { slug: "extensions", name: "Extensions", icon: Puzzle, area: "owner", stage: 9, about: "The add-ons of your shop and whether each is on." },
  { slug: "status", name: "Status", icon: HeartPulse, area: "owner", stage: 9, about: "Whether your sheet, Google and saving are connected." },
  { slug: "settings", name: "Settings", icon: Settings, area: "owner", stage: 6, about: "Delivery fees, payments and shop details." },
];
