"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Activity, AirVent, Building2, Calculator, ChevronRight, ClipboardList, Fan, Gauge, LayoutDashboard, Network, Wind } from "lucide-react";
const groups = [
  { title: "WORKSPACE", items: [
    { href: "/dashboard", label: "설계 현황", icon: LayoutDashboard },
    { href: "/projects", label: "프로젝트 관리", icon: Building2 },
    { href: "/equipment", label: "설비 데이터", icon: ClipboardList },
  ]},
  { title: "ENGINEERING", items: [
    { href: "/design/airflow", label: "풍량 계산", icon: Wind },
    { href: "/design/hvac", label: "공조 설계", icon: AirVent },
    { href: "/design/exhaust", label: "배기 설계", icon: Fan },
    { href: "/design/duct", label: "덕트 설계", icon: Network },
    { href: "/design/pressure-loss", label: "압력손실·팬 계산", icon: Gauge },
  ]},
  { title: "REPORT", items: [{ href: "/design/review", label: "설계 검토", icon: Activity }, { href: "/design/report", label: "보고서 출력", icon: Calculator }]},
];
export function Sidebar() {
  const path = usePathname();
  return <aside className="w-full shrink-0 border-b border-fab-line bg-white md:min-h-screen md:w-72 md:border-b-0 md:border-r">
    <div className="border-b border-fab-line px-6 py-6">
      <div className="text-xs font-bold tracking-[.22em] text-fab-accent">FAB ENGINEERING</div>
      <div className="mt-1 text-xl font-extrabold text-fab-navy">ASSISTANT</div>
      <div className="mt-2 text-xs text-slate-500">SEMICONDUCTOR FACILITY DESIGN</div>
    </div>
    <nav className="space-y-6 p-4">
      {groups.map(group => <section key={group.title}>
        <div className="mb-2 px-3 text-[10px] font-bold tracking-[.18em] text-slate-400">{group.title}</div>
        <div className="space-y-1">{group.items.map(item => {
          const Icon = item.icon; const active = path === item.href;
          return <Link key={item.href} href={item.href} className={`flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-semibold transition ${active ? "bg-blue-50 text-fab-navy ring-1 ring-blue-100" : "text-slate-600 hover:bg-slate-50"}`}>
            <Icon size={18}/><span>{item.label}</span>{active && <ChevronRight className="ml-auto" size={16}/>}
          </Link>;
        })}</div>
      </section>)}
    </nav>
    <div className="mx-4 mb-5 rounded-xl bg-amber-50 p-3 text-xs leading-5 text-amber-900">
      <b>공개 체험 버전</b><br/>실제 회사·현장 기밀자료는 입력하지 마세요.
    </div>
  </aside>;
}
