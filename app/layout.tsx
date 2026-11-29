import type { Metadata } from "next";
import "./globals.css";
import { Sidebar } from "@/components/Sidebar";
export const metadata: Metadata = {
  title: "FAB Engineering Assistant",
  description: "반도체 FAB 설비 통합 설계 플랫폼",
};
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="ko"><body><div className="min-h-screen md:flex"><Sidebar/><main className="min-w-0 flex-1 p-5 md:p-8">{children}</main></div></body></html>;
}
