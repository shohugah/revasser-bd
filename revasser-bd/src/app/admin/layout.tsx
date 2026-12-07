import type { Metadata } from "next";
import { adminFont } from "@/lib/fonts";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Admin", robots: { index: false, follow: false } };

export default function AdminRoot({ children }: { children: React.ReactNode }) {
  return <div className="admin font-admin tracking-normal" style={{ "--font-admin": adminFont } as React.CSSProperties}>{children}</div>;
}
