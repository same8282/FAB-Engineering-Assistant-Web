
"use client";

import { useState } from "react";
import { useParams } from "next/navigation";
import {
  Wind,
  Ruler,
  Calculator,
  Plus,
  Trash2,
  RefreshCw,
} from "lucide-react";

const labels: Record<string, { title: string; desc: string }> = {
  airflow: {
    title: "공조 및 배기 풍량 계산",
    desc: "풍량, 풍속, 단면적 및 덕트 규격을 계산합니다.",
  },
  hvac: {
    title: "공조 설계",
    desc: "OAC·AHU·MAU·FCU 등 공조 계통별 설계 풍량을 검토합니다.",
  },
  exhaust: {
    title: "배기 설계",
    desc: "일반·산·알칼리·유기·장비 배기 계통별 풍량을 검토합니다.",
  },
  duct: {
    title: "덕트 설계",
    desc: "설계 풍량과 목표 풍속을 사용해 덕트 규격을 산정합니다.",
  },
  "pressure-loss": {
    title: "압력손실 및 팬 계산",
    desc: "직관 마찰손실, 국부손실 및 팬 동력을 계산합니다.",
  },
  review: {
    title: "설계 검토",
    desc: "프로젝트별 설계 기준과 입력 데이터를 비교합니다.",
  },
  report: {
    title: "보고서 출력",
    desc: "계산 결과 보고서 출력 기능을 제공합니다.",
  },
};

type EquipmentRow = {
  id: number;
  name: string;
  airflow: string;
  quantity: string;
  operating: string;
};

const standardRound = [
  100, 125, 150, 175, 200, 225, 250, 275, 300,
  325, 350, 375, 400, 450, 500, 550, 600,
  650, 700, 750, 800, 850, 900, 1000, 1100,
  1200, 1300, 1400, 1500, 1600, 1800, 2000,
];

function number(value: string) {
  const result = Number(value);
  return Number.isFinite(result) ? result : 0;
}

function fmt(value: number, digits = 2) {
  return value.toLocaleString("ko-KR", {
    maximumFractionDigits: digits,
    minimumFractionDigits: 0,
  });
}

function Result({
  label,
  value,
  unit,
}: {
  label: string;
  value: string;
  unit: string;
}) {
  return (
    <div className="rounded-xl border border-fab-line bg-white p-4">
      <p className="text-sm text-slate-500">{label}</p>
      <p className="mt-2 text-2xl font-extrabold text-fab-navy">
        {value}
      </p>
      <p className="mt-1 text-xs text-slate-400">{unit}</p>
    </div>
  );
}

export default function ModulePage() {
  const params = useParams();
  const module = String(params.module ?? "airflow");
  const item = labels[module] ?? labels.airflow;

  const [tab, setTab] = useState("basic");

  // 기본 풍량 계산
  const [airflow, setAirflow] = useState("16000");
  const [velocity, setVelocity] = useState("13");

  const q = number(airflow);
  const v = number(velocity);
  const cms = q / 60;
  const area = v > 0 ? cms / v : 0;
  const diameter = area > 0
    ? Math.sqrt((4 * area) / Math.PI) * 1000
    : 0;

  const recommendedRound =
    standardRound.find((size) => size >= diameter) ?? 0;

  const actualRoundVelocity =
    recommendedRound > 0
      ? cms / (Math.PI * Math.pow(recommendedRound / 1000, 2) / 4)
      : 0;

  // 사각 덕트 계산
  const [rectWidth, setRectWidth] = useState("4000");
  const [rectHeight, setRectHeight] = useState("4000");

  const rw = number(rectWidth);
  const rh = number(rectHeight);

  const rectArea = rw > 0 && rh > 0
    ? (rw * rh) / 1000000
    : 0;

  const rectVelocity = rectArea > 0 ? cms / rectArea : 0;

  // 다중 설비 계산
  const [equipment, setEquipment] = useState<EquipmentRow[]>([
    {
      id: 1,
      name: "OAC",
      airflow: "4000",
      quantity: "6",
      operating: "4",
    },
  ]);

  const totalInstalled = equipment.reduce(
    (sum, row) => sum + number(row.airflow) * number(row.quantity),
    0
  );

  const totalOperating = equipment.reduce(
    (sum, row) => sum + number(row.airflow) * number(row.operating),
    0
  );

  const totalStandby = equipment.reduce(
    (sum, row) =>
      sum +
      number(row.airflow) *
        Math.max(0, number(row.quantity) - number(row.operating)),
    0
  );

  function updateEquipment(
    id: number,
    field: keyof EquipmentRow,
    value: string
  ) {
    setEquipment((prev) =>
      prev.map((row) =>
        row.id === id ? { ...row, [field]: value } : row
      )
    );
  }

  function addEquipment() {
    setEquipment((prev) => [
      ...prev,
      {
        id: Date.now(),
        name: "신규 설비",
        airflow: "0",
        quantity: "1",
        operating: "1",
      },
    ]);
  }

  function resetBasic() {
    setAirflow("16000");
    setVelocity("13");
    setRectWidth("4000");
    setRectHeight("4000");
  }

  const tabs = [
    { id: "basic", label: "기본 풍량 계산", icon: Wind },
    { id: "duct", label: "덕트 사이즈 계산", icon: Ruler },
    { id: "equipment", label: "다중 설비 풍량", icon: Calculator },
  ];

  if (module !== "airflow" && module !== "duct") {
    return (
      <div className="mx-auto max-w-6xl">
        <p className="text-xs font-bold tracking-widest text-fab-accent">
          ENGINEERING MODULE
        </p>
        <h1 className="mt-2 text-3xl font-extrabold">{item.title}</h1>
        <p className="mt-2 text-sm text-slate-500">{item.desc}</p>
        <div className="mt-7 rounded-2xl border border-fab-line bg-white p-8">
          <p className="font-bold text-fab-navy">모듈 개발 예정</p>
          <p className="mt-2 text-sm text-slate-500">
            해당 설계 모듈은 풍량 계산 기능 개발 후 순차적으로 구현합니다.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl">
      <p className="text-xs font-bold tracking-widest text-fab-accent">
        ENGINEERING MODULE / AIRFLOW
      </p>

      <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-3xl font-extrabold text-fab-navy">
            풍량 및 덕트 계산
          </h1>
          <p className="mt-2 text-sm text-slate-500">
            공조·배기 설비의 풍량과 덕트 규격을 계산합니다.
          </p>
        </div>

        <button
          type="button"
          onClick={resetBasic}
          className="inline-flex items-center gap-2 rounded-lg border border-fab-line bg-white px-4 py-2 text-sm font-semibold"
        >
          <RefreshCw size={15} />
          초기화
        </button>
      </div>

      <div className="mt-7 flex flex-wrap gap-2">
        {tabs.map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-3 text-sm font-bold ${
                tab === t.id
                  ? "bg-fab-navy text-white"
                  : "border border-fab-line bg-white text-slate-600"
              }`}
            >
              <Icon size={17} />
              {t.label}
            </button>
          );
        })}
      </div>

      {tab === "basic" && (
        <div className="mt-6 grid gap-5 lg:grid-cols-2">
          <section className="rounded-2xl border border-fab-line bg-white p-6">
            <h2 className="text-lg font-bold">계산 입력 조건</h2>

            <div className="mt-5 space-y-5">
              <div>
                <label className="mb-2 block text-sm font-semibold">
                  설계 풍량 (CMM)
                </label>
                <input
                  type="number"
                  min="0"
                  step="any"
                  value={airflow}
                  onChange={(e) => setAirflow(e.target.value)}
                  className="input-style"
                />
              </div>

              <div>
                <label className="mb-2 block text-sm font-semibold">
                  목표 설계 풍속 (m/s)
                </label>
                <input
                  type="number"
                  min="0"
                  step="any"
                  value={velocity}
                  onChange={(e) => setVelocity(e.target.value)}
                  className="input-style"
                />
              </div>

              <div className="rounded-xl bg-slate-50 p-4 text-sm text-slate-600">
                <p>계산 공식</p>
                <p className="mt-2 font-semibold">
                  Q = A × V × 60
                </p>
                <p className="mt-1 text-xs text-slate-400">
                  Q: CMM / A: m² / V: m/s
                </p>
              </div>
            </div>
          </section>

          <section className="rounded-2xl border border-fab-line bg-slate-50 p-6">
            <h2 className="text-lg font-bold">계산 결과</h2>

            <div className="mt-5 grid grid-cols-2 gap-3">
              <Result label="풍량" value={fmt(q)} unit="CMM" />
              <Result label="시간당 풍량" value={fmt(q * 60)} unit="CMH" />
              <Result label="초당 풍량" value={fmt(cms, 3)} unit="m³/s" />
              <Result label="필요 단면적" value={fmt(area)} unit="m²" />
            </div>

            <div className="mt-4 rounded-xl border border-fab-line bg-white p-4">
              <p className="text-sm font-semibold text-slate-500">
                이론 원형 덕트 직경
              </p>
              <p className="mt-2 text-3xl font-extrabold text-fab-navy">
                {fmt(diameter, 1)} mm
              </p>
              <p className="mt-1 text-xs text-slate-400">
                계산된 필요 단면적 기준
              </p>
            </div>
          </section>
        </div>
      )}

      {tab === "duct" && (
        <div className="mt-6 space-y-5">
          <section className="rounded-2xl border border-fab-line bg-white p-6">
            <h2 className="text-lg font-bold">원형 덕트 규격 산정</h2>

            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-2 block text-sm font-semibold">
                  설계 풍량 (CMM)
                </label>
                <input
                  type="number"
                  min="0"
                  value={airflow}
                  onChange={(e) => setAirflow(e.target.value)}
                  className="input-style"
                />
              </div>
              <div>
                <label className="mb-2 block text-sm font-semibold">
                  목표 풍속 (m/s)
                </label>
                <input
                  type="number"
                  min="0"
                  value={velocity}
                  onChange={(e) => setVelocity(e.target.value)}
                  className="input-style"
                />
              </div>
            </div>

            <div className="mt-5 grid gap-3 sm:grid-cols-3">
              <Result label="이론 직경" value={fmt(diameter, 1)} unit="mm" />
              <Result
                label="추천 규격"
                value={recommendedRound ? fmt(recommendedRound, 0) : "-"}
                unit="mm"
              />
              <Result
                label="추천 규격 실제 풍속"
                value={recommendedRound ? fmt(actualRoundVelocity) : "-"}
                unit="m/s"
              />
            </div>

            <p className="mt-4 text-xs text-slate-400">
              표준 후보 중 이론 직경보다 크거나 같은 첫 번째 규격을 추천합니다.
              실제 발주 규격은 적용 표준과 제작 조건을 확인해야 합니다.
            </p>
          </section>

          <section className="rounded-2xl border border-fab-line bg-white p-6">
            <h2 className="text-lg font-bold">사각 덕트 실제 풍속 계산</h2>

            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-2 block text-sm font-semibold">
                  덕트 가로 (mm)
                </label>
                <input
                  type="number"
                  min="1"
                  value={rectWidth}
                  onChange={(e) => setRectWidth(e.target.value)}
                  className="input-style"
                />
              </div>
              <div>
                <label className="mb-2 block text-sm font-semibold">
                  덕트 세로 (mm)
                </label>
                <input
                  type="number"
                  min="1"
                  value={rectHeight}
                  onChange={(e) => setRectHeight(e.target.value)}
                  className="input-style"
                />
              </div>
            </div>

            <div className="mt-5 grid gap-3 sm:grid-cols-2">
              <Result label="사각 덕트 단면적" value={fmt(rectArea)} unit="m²" />
              <Result label="실제 통과 풍속" value={fmt(rectVelocity)} unit="m/s" />
            </div>
          </section>
        </div>
      )}

      {tab === "equipment" && (
        <section className="mt-6 rounded-2xl border border-fab-line bg-white p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold">다중 설비 풍량 집계</h2>
              <p className="mt-1 text-sm text-slate-500">
                설비별 설치 수량과 실제 운전 수량을 구분합니다.
              </p>
            </div>

            <button
              type="button"
              onClick={addEquipment}
              className="inline-flex items-center gap-2 rounded-lg bg-fab-navy px-4 py-2 text-sm font-bold text-white"
            >
              <Plus size={16} />
              설비 추가
            </button>
          </div>

          <div className="mt-5 overflow-x-auto">
            <table className="w-full min-w-[650px] text-left text-sm">
              <thead className="bg-slate-50 text-slate-500">
                <tr>
                  <th className="p-3">설비명</th>
                  <th className="p-3">단위 풍량 (CMM)</th>
                  <th className="p-3">설치 수량</th>
                  <th className="p-3">운전 수량</th>
                  <th className="p-3">관리</th>
                </tr>
              </thead>

              <tbody>
                {equipment.map((row) => (
                  <tr key={row.id} className="border-t border-slate-100">
                    <td className="p-2">
                      <input
                        value={row.name}
                        onChange={(e) =>
                          updateEquipment(row.id, "name", e.target.value)
                        }
                        className="input-style"
                      />
                    </td>
                    <td className="p-2">
                      <input
                        type="number"
                        min="0"
                        value={row.airflow}
                        onChange={(e) =>
                          updateEquipment(row.id, "airflow", e.target.value)
                        }
                        className="input-style"
                      />
                    </td>
                    <td className="p-2">
                      <input
                        type="number"
                        min="0"
                        step="1"
                        value={row.quantity}
                        onChange={(e) =>
                          updateEquipment(row.id, "quantity", e.target.value)
                        }
                        className="input-style"
                      />
                    </td>
                    <td className="p-2">
                      <input
                        type="number"
                        min="0"
                        step="1"
                        max={row.quantity}
                        value={row.operating}
                        onChange={(e) =>
                          updateEquipment(row.id, "operating", e.target.value)
                        }
                        className="input-style"
                      />
                    </td>
                    <td className="p-2">
                      <button
                        type="button"
                        onClick={() =>
                          setEquipment((prev) =>
                            prev.filter((item) => item.id !== row.id)
                          )
                        }
                        className="rounded-lg p-2 text-red-500 hover:bg-red-50"
                        title="삭제"
                      >
                        <Trash2 size={17} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="mt-5 grid gap-3 sm:grid-cols-3">
            <Result
              label="설치 총 풍량"
              value={fmt(totalInstalled)}
              unit="CMM"
            />
            <Result
              label="실제 운전 풍량"
              value={fmt(totalOperating)}
              unit="CMM"
            />
            <Result
              label="대기 설비 풍량"
              value={fmt(totalStandby)}
              unit="CMM"
            />
          </div>

          <p className="mt-4 text-xs text-slate-400">
            운전 수량은 설치 수량을 초과할 수 없습니다. 대기 풍량은 예비 설비의
            정격 풍량 합계이며 실제 운전 풍량에는 포함하지 않습니다.
          </p>
        </section>
      )}

      <div className="mt-6 rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs leading-6 text-amber-900">
        <strong>설계 유의사항</strong>
        <p>
          본 계산은 단면적과 덕트 규격의 기초 산정용입니다. 실제 설계에서는
          계통별 설계 기준, 압력손실, 소음, 제작 규격, 분기 풍량 및 팬 운전점을
          별도로 검토해야 합니다.
        </p>
      </div>
    </div>
  );
}
