import type { Metadata } from "next";
import { Admin } from "@/components/admin/Admin";

export const metadata: Metadata = { title: "Quản trị", robots: { index: false, follow: false } };

export default function Page() {
  return <Admin />;
}
