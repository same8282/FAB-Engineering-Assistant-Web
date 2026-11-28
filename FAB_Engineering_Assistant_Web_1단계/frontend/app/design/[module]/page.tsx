const labels: Record<string,{title:string;desc:string}> = {
 airflow:{title:"공조 및 배기 풍량 계산",desc:"설치 풍량·운전 풍량·대기 수량을 집계합니다. 풍량 단위는 CMM, CMH, m³/s를 유지합니다."},
 hvac:{title:"공조 설계",desc:"OAC·AHU·MAU·FCU 등 공조 계통별 설계 풍량을 검토합니다."},
 exhaust:{title:"배기 설계",desc:"일반·산·알칼리·유기·장비 배기 계통별 풍량을 검토합니다."},
 duct:{title:"덕트 설계",desc:"설계 풍량(CMM)과 목표 풍속(m/s)을 사용해 원형·사각 덕트 규격을 산정합니다."},
 "pressure-loss":{title:"압력손실 및 팬 계산",desc:"직관 마찰손실, 국부손실, 동압 및 개략 팬 동력을 계산합니다."},
 review:{title:"설계 검토",desc:"프로젝트별 설계 기준과 입력 데이터를 비교하는 화면입니다."},
 report:{title:"보고서 출력",desc:"계산 결과 Excel·PDF 보고서 기능의 이전 대상입니다."}
};
export default function ModulePage({params}:{params:{module:string}}){const item=labels[params.module]??{title:"설계 모듈",desc:"모듈 준비 중"};return <div className="max-w-6xl"><p className="text-xs font-bold tracking-widest text-fab-accent">ENGINEERING MODULE</p><h1 className="mt-2 text-3xl font-extrabold">{item.title}</h1><p className="mt-2 text-sm text-slate-500">{item.desc}</p><div className="mt-7 rounded-2xl border border-fab-line bg-white p-6"><div className="font-bold text-fab-navy">계산 API 준비 완료</div><p className="mt-2 text-sm text-slate-600">계산식 API는 백엔드에서 제공됩니다. 이 화면에 입력 폼과 결과 테이블을 연결하는 작업이 다음 단계입니다.</p><p className="mt-4 text-xs text-slate-400">주의: 본 화면은 아직 최종 설계 도구가 아니며, 결과 검증 없이 실무 설계에 사용하지 마세요.</p></div></div>}
