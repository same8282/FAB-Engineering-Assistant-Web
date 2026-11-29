
"use client";

import { useEffect, useMemo, useState } from "react";
import { calculateExhaust } from "../../lib/calculations/exhaust";

type Equipment = {
  id: string;
  equipmentNo: string;
  equipmentName: string;
  exhaustType: string;
  airflow: string;
  quantity: string;
  operatingQuantity: string;
};

const STORAGE_KEY = "fab-engineering-equipment";

const createEquipment = (): Equipment => ({
  id: `new-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
  equipmentNo: "",
  equipmentName: "신규 배기 설비",
  exhaustType: "일반 배기",
  airflow: "0",
  quantity: "1",
  operatingQuantity: "1",
});

const numberValue = (value: string) => {
  const result = Number(value);
  return Number.isFinite(result) ? Math.max(0, result) : 0;
};

const fmt = (value: number, digits = 1) =>
  value.toLocaleString("ko-KR", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });

export default function ExhaustDesign() {
  const [equipment, setEquipment] = useState<Equipment[]>([]);
  const [simultaneity, setSimultaneity] = useState("100");
  const [margin, setMargin] = useState("10");
  const [loaded, setLoaded] = useState(false);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);

      if (saved) {
        const data: unknown = JSON.parse(saved);

        if (Array.isArray(data)) {
          const imported = data.map((item: Record<string, unknown>, index) => ({
            id: String(item.id ?? `saved-${index}`),
            equipmentNo: String(item.equipment_no ?? ""),
            equipmentName: String(item.equipment_name ?? "이름 없는 설비"),
            exhaustType: String(
              item.system_type || item.category || "미분류"
            ),
            airflow: String(item.airflow ?? 0),
            quantity: String(item.quantity ?? 0),
            operatingQuantity: String(item.operating_qty ?? 0),
          }));

          setEquipment(imported);
          setNotice(
            imported.length > 0
              ? `${imported.length}개 설비 데이터를 불러왔습니다. 배기 설비 여부를 확인해 주세요.`
              : "등록된 설비 데이터가 없습니다."
          );
        }
      }
    } catch {
      setNotice("설비 데이터를 읽지 못했습니다. 설비 데이터 형식을 확인해 주세요.");
    } finally {
      setLoaded(true);
    }
  }, []);

  const result = useMemo(() => {
    try {
      return calculateExhaust({
        equipment: equipment.map((item) => ({
          equipmentNo: item.equipmentNo,
          equipmentName: item.equipmentName,
          exhaustType: item.exhaustType,
          airflowCmm: numberValue(item.airflow),
          quantity: numberValue(item.quantity),
          operatingQuantity: numberValue(item.operatingQuantity),
        })),
        simultaneityFactor: Math.min(
          100,
          numberValue(simultaneity)
        ) / 100,
        marginPercent: numberValue(margin),
      });
    } catch {
      return null;
    }
  }, [equipment, simultaneity, margin]);


  // 통합 설계검토 보고서에 배기 설계 결과 자동 저장
  useEffect(() => {
    if (!loaded || !result) return;

    const rows = [
      { label: "설치 총풍량", value: result.installedAirflowCmm, unit: "CMM" },
      { label: "운전 총풍량", value: result.operatingAirflowCmm, unit: "CMM" },
      { label: "동시사용 적용 풍량", value: result.simultaneousAirflowCmm, unit: "CMM" },
      { label: "대기 설비 풍량", value: result.standbyAirflowCmm, unit: "CMM" },
      { label: "최종 설계 배기 풍량", value: result.designAirflowCmm, unit: "CMM" },
      { label: "설계 배기 풍량", value: result.designAirflowM3s, unit: "m³/s" },
      { label: "동시사용률", value: numberValue(simultaneity), unit: "%" },
      { label: "설계 여유율", value: numberValue(margin), unit: "%" },
      { label: "배기 설비 수량", value: equipment.length, unit: "대상 항목" },
    ];

    result.details.forEach((item, index) => {
      rows.push(
        {
          label: `${item.equipmentName} 설치 풍량`,
          value: item.installedAirflowCmm,
          unit: "CMM",
        },
        {
          label: `${item.equipmentName} 운전 풍량`,
          value: item.operatingAirflowCmm,
          unit: "CMM",
        },
        {
          label: `${item.equipmentName} 대기 수량`,
          value: item.standbyQuantity,
          unit: "대",
        }
      );
    });

    localStorage.setItem(
      "fab-report-exhaust",
      JSON.stringify({
        title: "배기 설계",
        rows,
        updatedAt: new Date().toISOString(),
      })
    );
  }, [loaded, result, equipment.length, simultaneity, margin]);


  function updateRow(
    id: string,
    field: keyof Equipment,
    value: string
  ) {
    setEquipment((previous) =>
      previous.map((item) =>
        item.id === id ? { ...item, [field]: value } : item
      )
    );
  }

  function importEquipment() {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);

      if (!saved) {
        setNotice("불러올 설비 데이터가 없습니다.");
        return;
      }

      const data: unknown = JSON.parse(saved);

      if (!Array.isArray(data)) {
        setNotice("설비 데이터 형식이 올바르지 않습니다.");
        return;
      }

      const imported: Equipment[] = data.map(
        (item: Record<string, unknown>, index) => ({
          id: String(item.id ?? `saved-${index}`),
          equipmentNo: String(item.equipment_no ?? ""),
          equipmentName: String(item.equipment_name ?? "이름 없는 설비"),
          exhaustType: String(
            item.system_type || item.category || "미분류"
          ),
          airflow: String(item.airflow ?? 0),
          quantity: String(item.quantity ?? 0),
          operatingQuantity: String(item.operating_qty ?? 0),
        })
      );

      setEquipment(imported);
      setNotice(
        `${imported.length}개 설비를 불러왔습니다. 배기 계통과 운전 조건을 확인해 주세요.`
      );
    } catch {
      setNotice("설비 데이터를 불러오지 못했습니다.");
    }
  }

  function addRow() {
    setEquipment((previous) => [...previous, createEquipment()]);
  }

  function removeRow(id: string) {
    setEquipment((previous) =>
      previous.filter((item) => item.id !== id)
    );
  }

  if (!loaded) {
    return <div className="p-8 text-slate-500">설비 데이터를 확인하고 있습니다.</div>;
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <header>
        <p className="text-xs font-bold tracking-widest text-fab-accent">
          ENGINEERING MODULE / EXHAUST DESIGN
        </p>
        <h1 className="mt-2 text-3xl font-extrabold text-fab-navy">
          배기 설계
        </h1>
        <p className="mt-2 text-sm text-slate-500">
          설비별 배기 풍량과 운전 조건을 기준으로 설계 풍량을 산정합니다.
        </p>
      </header>

      <section className="rounded-2xl border border-fab-line bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold">설비 데이터</h2>
            <p className="mt-1 text-xs text-slate-500">
              기존 설비 데이터 또는 직접 입력한 설비를 사용합니다.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={importEquipment}
              className="rounded-lg border border-fab-line px-4 py-2 text-sm font-semibold hover:bg-slate-50"
            >
              설비 데이터 불러오기
            </button>
            <button
              type="button"
              onClick={addRow}
              className="rounded-lg bg-fab-navy px-4 py-2 text-sm font-semibold text-white"
            >
              설비 추가
            </button>
          </div>
        </div>

        {notice && (
          <p className="mt-4 rounded-lg bg-blue-50 p-3 text-sm text-blue-800">
            {notice}
          </p>
        )}

        <div className="mt-5 overflow-x-auto">
          <table className="w-full min-w-[850px] text-left text-sm">
            <thead className="bg-slate-50 text-slate-600">
              <tr>
                <th className="p-3">설비 번호</th>
                <th className="p-3">설비명</th>
                <th className="p-3">배기 계통</th>
                <th className="p-3">단위 풍량(CMM)</th>
                <th className="p-3">설치 수량</th>
                <th className="p-3">운전 수량</th>
                <th className="p-3">삭제</th>
              </tr>
            </thead>
            <tbody>
              {equipment.map((item) => (
                <tr key={item.id} className="border-t border-slate-100">
                  <td className="p-2">
                    <input
                      value={item.equipmentNo}
                      onChange={(e) =>
                        updateRow(item.id, "equipmentNo", e.target.value)
                      }
                      className="input-style"
                      placeholder="EX-001"
                    />
                  </td>
                  <td className="p-2">
                    <input
                      value={item.equipmentName}
                      onChange={(e) =>
                        updateRow(item.id, "equipmentName", e.target.value)
                      }
                      className="input-style"
                    />
                  </td>
                  <td className="p-2">
                    <select
                      value={item.exhaustType}
                      onChange={(e) =>
                        updateRow(item.id, "exhaustType", e.target.value)
                      }
                      className="input-style"
                    >
                      <option>일반 배기</option>
                      <option>산 배기</option>
                      <option>알칼리 배기</option>
                      <option>유기용제 배기</option>
                      <option>열 배기</option>
                      <option>분진 배기</option>
                      <option>미분류</option>
                    </select>
                  </td>
                  <td className="p-2">
                    <input
                      type="number"
                      min="0"
                      value={item.airflow}
                      onChange={(e) =>
                        updateRow(item.id, "airflow", e.target.value)
                      }
                      className="input-style"
                    />
                  </td>
                  <td className="p-2">
                    <input
                      type="number"
                      min="0"
                      step="1"
                      value={item.quantity}
                      onChange={(e) =>
                        updateRow(item.id, "quantity", e.target.value)
                      }
                      className="input-style"
                    />
                  </td>
                  <td className="p-2">
                    <input
                      type="number"
                      min="0"
                      step="1"
                      max={item.quantity}
                      value={item.operatingQuantity}
                      onChange={(e) =>
                        updateRow(item.id, "operatingQuantity", e.target.value)
                      }
                      className="input-style"
                    />
                  </td>
                  <td className="p-2">
                    <button
                      type="button"
                      onClick={() => removeRow(item.id)}
                      className="rounded-lg px-3 py-2 text-red-600 hover:bg-red-50"
                    >
                      삭제
                    </button>
                  </td>
                </tr>
              ))}
              {equipment.length === 0 && (
                <tr>
                  <td colSpan={7} className="p-8 text-center text-slate-400">
                    등록된 설비가 없습니다. 설비를 추가하거나 기존 데이터를 불러와 주세요.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      <section className="grid gap-5 md:grid-cols-2">
        <div className="rounded-2xl border border-fab-line bg-white p-5">
          <h2 className="text-lg font-bold">설계 조건</h2>
          <div className="mt-5 space-y-4">
            <label className="block text-sm font-semibold">
              동시사용률 (%)
              <input
                type="number"
                min="0"
                max="100"
                value={simultaneity}
                onChange={(e) => setSimultaneity(e.target.value)}
                className="input-style mt-2"
              />
            </label>
            <label className="block text-sm font-semibold">
              설계 여유율 (%)
              <input
                type="number"
                min="0"
                value={margin}
                onChange={(e) => setMargin(e.target.value)}
                className="input-style mt-2"
              />
            </label>
          </div>
          <p className="mt-4 text-xs leading-5 text-slate-500">
            동시사용률은 승인된 공정 운전 시나리오를 기준으로 입력하세요.
            서로 다른 배기 계통은 물질 특성과 처리 조건을 검토하기 전
            하나의 헤더 풍량으로 합산하지 마세요.
          </p>
        </div>

        <div className="rounded-2xl border border-fab-line bg-white p-5">
          <h2 className="text-lg font-bold">설계 풍량 결과</h2>
          {result ? (
            <div className="mt-4 space-y-3">
              <div className="rounded-xl bg-slate-50 p-4">
                <p className="text-sm text-slate-500">설계 배기 풍량</p>
                <p className="mt-1 text-3xl font-extrabold text-fab-navy">
                  {fmt(result.designAirflowCmm)}{" "}
                  <span className="text-base font-semibold">CMM</span>
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  {fmt(result.designAirflowM3s, 3)} m³/s
                </p>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-lg border border-fab-line p-3">
                  <p className="text-xs text-slate-500">설치 총풍량</p>
                  <p className="mt-1 font-bold">{fmt(result.installedAirflowCmm)} CMM</p>
                </div>
                <div className="rounded-lg border border-fab-line p-3">
                  <p className="text-xs text-slate-500">운전 총풍량</p>
                  <p className="mt-1 font-bold">{fmt(result.operatingAirflowCmm)} CMM</p>
                </div>
                <div className="rounded-lg border border-fab-line p-3">
                  <p className="text-xs text-slate-500">동시사용 적용 풍량</p>
                  <p className="mt-1 font-bold">{fmt(result.simultaneousAirflowCmm)} CMM</p>
                </div>
                <div className="rounded-lg border border-fab-line p-3">
                  <p className="text-xs text-slate-500">대기 설비 풍량</p>
                  <p className="mt-1 font-bold">{fmt(result.standbyAirflowCmm)} CMM</p>
                </div>
              </div>
            </div>
          ) : (
            <p className="mt-4 rounded-lg bg-red-50 p-4 text-sm text-red-700">
              입력값을 확인해 주세요. 운전 수량은 설치 수량을 초과할 수 없습니다.
            </p>
          )}
        </div>
      </section>

      {result && (
        <section className="rounded-2xl border border-fab-line bg-white p-5">
          <h2 className="text-lg font-bold">설비별 계산 결과</h2>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[650px] text-sm">
              <thead className="bg-slate-50 text-slate-600">
                <tr>
                  <th className="p-3 text-left">설비명</th>
                  <th className="p-3 text-left">계통</th>
                  <th className="p-3 text-right">설치 풍량</th>
                  <th className="p-3 text-right">운전 풍량</th>
                  <th className="p-3 text-right">대기 수량</th>
                </tr>
              </thead>
              <tbody>
                {result.details.map((item, index) => (
                  <tr key={`${item.equipmentNo}-${index}`} className="border-t border-slate-100">
                    <td className="p-3">{item.equipmentName}</td>
                    <td className="p-3">{item.exhaustType}</td>
                    <td className="p-3 text-right">{fmt(item.installedAirflowCmm)} CMM</td>
                    <td className="p-3 text-right">{fmt(item.operatingAirflowCmm)} CMM</td>
                    <td className="p-3 text-right">{item.standbyQuantity} 대</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      <section className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs leading-6 text-amber-900">
        <strong>설계 검토 주의사항</strong>
        <p className="mt-2">
          본 계산은 입력된 설비 풍량과 운전 수량을 이용한 개략 합산입니다.
          산·알칼리·유기용제 등 배기 종류별 처리 방식, 혼합 가능성,
          장비 제작사 요구 풍량, 배관·덕트 압력손실 및 현장 설계 기준을
          별도로 확인해야 합니다. 계산 결과만으로 설계 적합성을 확정하지 않습니다.
        </p>
      </section>
    </div>
  );
}
