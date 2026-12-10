// The add-ons built into this admin. To add another one, add a line here and its screen.
// Add-ons are written for this shop and published with it; nothing is installed from outside,
// so no outside code can ever read orders or customers.
export type Extension = { id: string; name: string; about: string; href?: string; manage?: string; soon?: boolean };

export const EXTENSIONS: Extension[] = [
  { id: "visitors", name: "Visitor numbers", about: "Real visitors and pages from Google Analytics.", href: "/admin/analytics/google", manage: "Open" },
  { id: "search", name: "Google search numbers", about: "Clicks and searches from Google Search Console.", href: "/admin/analytics/google", manage: "Open" },
  { id: "cod", name: "Cash on delivery", about: "Customers pay when the parcel arrives.", href: "/admin/settings", manage: "Switch in Settings" },
  { id: "bkash", name: "bKash payment", about: "Customers pay to your bKash number and send the Transaction ID.", href: "/admin/settings", manage: "Switch in Settings" },
  { id: "nagad", name: "Nagad payment", about: "Customers pay to your Nagad number and send the Transaction ID.", href: "/admin/settings", manage: "Switch in Settings" },
  { id: "coupons", name: "Coupons", about: "Discount codes customers type at checkout.", href: "/admin/coupons", manage: "Open" },
  { id: "reviews", name: "Customer reviews", about: "Reviews shown on product pages.", href: "/admin/reviews", manage: "Open" },
  { id: "seo", name: "SEO tools", about: "Titles, descriptions, sitemap, redirects and checks for Google.", href: "/admin/seo", manage: "Open" },
  { id: "assistant", name: "AI Assistant", about: "Type a command to change your shop or ask about sales. You approve every change.", href: "/admin/assistant", manage: "Open" },
  { id: "ai", name: "AI SEO helper", about: "Drafts Google titles and descriptions each day for you to approve.", href: "/admin/seo/ai", manage: "Open" },
  { id: "export", name: "Export", about: "Download orders, customers and products as a spreadsheet file.", href: "/admin/export", manage: "Open" },
  { id: "points", name: "Points and rewards", about: "Customers earn points on orders. Needs customer accounts first.", soon: true },
  { id: "marketing", name: "Marketing messages", about: "Email or WhatsApp offers to past customers.", soon: true },
  { id: "abandoned", name: "Abandoned bag reminders", about: "Remind people who left items in their bag.", soon: true },
];
