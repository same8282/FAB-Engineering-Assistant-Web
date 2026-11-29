import Link from "next/link";
import { ArrowRight, Fan, Wind, Network, Database, Gauge, FileText } from "lucide-react";
const modules = [
  ["공조 설계","OAC · AHU · MAU · FCU",Wind,"/design/hvac"],
  ["배기 설계","일반 · 산 · 알칼리 · 유기 · 장비 배기",Fan,"/design/exhaust"],
  ["덕트 설계","Main Header · Branch",Network,"/design/duct"],
  ["풍량 계산","설치 · 운전 · 대기 풍량",Gauge,"/design/airflow"],
  ["설비 데이터","설비 등록 및 계통 관리",Database,"/equipment"],
  ["설계 보고서","계산 결과 및 검토 자료",FileText,"/design/report"],
] as const;
export default function Home() {
 return <div className="mx-auto max-w-6xl">
  <div className="rounded-3xl bg-fab-navy px-7 py-10 text-white shadow-sm md:px-12 md:py-14">
   <div className="inline-flex rounded-full bg-amber-400 px-4 py-2 text-xs font-extrabold tracking-wider text-slate-900">FAB ENGINEERING PLATFORM · PUBLIC DEMO</div>
   <h1 className="mt-7 text-3xl font-black leading-tight md:text-5xl">반도체 FAB 설비<br/><span className="text-amber-300">통합 설계 플랫폼</span></h1>
   <p className="mt-5 max-w-2xl text-sm leading-7 text-slate-200 md:text-base">HVAC · EXHAUST · DUCT DESIGN<br/>공조 및 배기 풍량 계산부터 덕트 규격과 압력손실 검토까지</p>
   <Link href="/dashboard" className="mt-8 inline-flex items-center gap-2 rounded-xl bg-amber-400 px-5 py-3 font-bold text-slate-900 hover:bg-amber-300">설계 프로그램 시작하기 <ArrowRight size={18}/></Link>
  </div>
  <div className="mt-10 flex items-end justify-between"><div><p className="text-xs font-bold tracking-[.2em] text-fab-accent">ENGINEERING MODULES</p><h2 className="mt-2 text-2xl font-extrabold text-fab-ink">설계 기능</h2></div><span className="text-xs text-slate-500">PC · TABLET RESPONSIVE</span></div>
  <div className="mt-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{modules.map(([title,desc,Icon,href])=><Link href={href} key={title} className="rounded-2xl border border-fab-line bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"><Icon className="text-fab-navy" size={25}/><h3 className="mt-4 font-bold">{title}</h3><p className="mt-1 text-sm text-slate-500">{desc}</p><div className="mt-4 text-xs font-bold text-fab-navy">모듈 열기 →</div></Link>)}</div>
  <p className="mt-8 text-xs leading-5 text-slate-500">본 체험판은 개략 설계 검토용입니다. 실제 설계 확정 전에는 적용 기준, 운전 시나리오 및 장비 제조사 자료를 별도로 확인해야 합니다.</p>
 </div>;
}
