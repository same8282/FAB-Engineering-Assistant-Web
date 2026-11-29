
"use client";

import {
  calculateRectangularDuct,
  recommendRectangularDuct,
} from "@/lib/calculations/duct";

import {
  calculatePressureLoss,
} from "@/lib/calculations/pressureLoss";

import {
  calculateFan,
} from "@/lib/calculations/fan";

import ExhaustDesign from "@/components/design/ExhaustDesign";
import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import {
  Wind,
  Ruler,
  Calculator,
  Plus,
  Trash2,
  RefreshCw,
  Fan,
  Thermometer,
  Gauge,
} from "lucide-react";


const labels: Record<string, { title: string; desc: string }> = {
  airflow: {
    title: "공조 및 배기 풍량 계산",
    desc: "풍량, 풍속, 단면적 및 덕트 규격을 계산합니다.",
  },
  hvac: {
    title: "공조 설계",
    desc: "OAC·AHU·MAU·FCU 등 공조 계통별 설계 조건과 용량을 검토합니다.",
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
  id: string | number;
  name: string;
  airflow: string;
  quantity: string;
  operating: string;
  equipmentNo?: string;
  category?: string;
  systemType?: string;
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


type ReportRow = {
  label: string;
  value: string | number;
  unit?: string;
};

type ReportSection = {
  title: string;
  rows: ReportRow[];
  updatedAt: string;
};

function saveReportSection(
  key: string,
  title: string,
  rows: ReportRow[]
) {
  if (typeof window === "undefined") return;

  const section: ReportSection = {
    title,
    rows,
    updatedAt: new Date().toLocaleString("ko-KR"),
  };

  localStorage.setItem(
    `fab-report-${key}`,
    JSON.stringify(section)
  );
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

function PressureLossFanPage() {
  const [airflow, setAirflow] = useState("100");
  const [diameter, setDiameter] = useState("300");
  const [length, setLength] = useState("20");
  const [localK, setLocalK] = useState("3");

  const [fanEfficiency, setFanEfficiency] = useState("70");
  const [motorEfficiency, setMotorEfficiency] = useState("90");
  const [safetyFactor, setSafetyFactor] = useState("1.1");

  const q = number(airflow);
  const d = number(diameter);
  const l = number(length);
  const k = number(localK);

  const fanEff = number(fanEfficiency) / 100;
  const motorEff = number(motorEfficiency) / 100;
  const safety = number(safetyFactor);

  const valid =
    q > 0 &&
    d > 0 &&
    l >= 0 &&
    k >= 0 &&
    fanEff > 0 &&
    fanEff <= 1 &&
    motorEff > 0 &&
    motorEff <= 1 &&
    safety >= 1;

  const pressure = valid
    ? calculatePressureLoss({
        airflowCmm: q,
        diameterMm: d,
        lengthM: l,
        localLossK: k,
      })
    : null;

  const fan =
    pressure && valid
      ? calculateFan({
          airflowCmm: q,
          totalPressurePa: pressure.totalPressurePa,
          fanEfficiency: fanEff,
          motorEfficiency: motorEff,
          safetyFactor: safety,
        })
      : null;


useEffect(() => {
  if (!pressure || !fan) return;

  saveReportSection("pressure-loss", "압력손실 및 팬 계산", [
    { label: "설계 풍량", value: q, unit: "CMM" },
    { label: "덕트 직경", value: d, unit: "mm" },
    { label: "직관 길이", value: l, unit: "m" },
    { label: "국부손실계수", value: k, unit: "K" },
    { label: "덕트 내부 풍속", value: pressure.velocityMs, unit: "m/s" },
    { label: "동압", value: pressure.dynamicPressurePa, unit: "Pa" },
    { label: "직관 마찰손실", value: pressure.straightLossPa, unit: "Pa" },
    { label: "국부손실", value: pressure.localLossPa, unit: "Pa" },
    { label: "총 압력손실", value: pressure.totalPressureLossPa, unit: "Pa" },
    { label: "공기동력", value: fan.airPowerKw, unit: "kW" },
    { label: "팬 축동력", value: fan.shaftPowerKw, unit: "kW" },
    { label: "모터 입력 요구동력", value: fan.motorInputKw, unit: "kW" },
    { label: "안전율 적용 요구동력", value: fan.requiredMotorKw, unit: "kW" },
    {
      label: "추천 표준 모터 용량",
      value: fan.recommendedMotorKw ?? "범위 초과",
      unit: "kW",
    },
  ]);
}, [
  q, d, l, k,
  pressure, fan,
]);


  function reset() {
    setAirflow("100");
    setDiameter("300");
    setLength("20");
    setLocalK("3");
    setFanEfficiency("70");
    setMotorEfficiency("90");
    setSafetyFactor("1.1");
  }

  return (
    <div className="mx-auto max-w-6xl">
      <p className="text-xs font-bold tracking-widest text-fab-accent">
        ENGINEERING MODULE / PRESSURE LOSS & FAN
      </p>

      <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-3xl font-extrabold text-fab-navy">
            압력손실 및 팬 계산
          </h1>
          <p className="mt-2 text-sm text-slate-500">
            직관 마찰손실, 국부손실 및 팬 동력을 산정합니다.
          </p>
        </div>

        <button
          type="button"
          onClick={reset}
          className="inline-flex items-center gap-2 rounded-lg border border-fab-line bg-white px-4 py-2 text-sm font-semibold"
        >
          <RefreshCw size={15} />
          초기화
        </button>
      </div>

      <section className="mt-7 rounded-2xl border border-fab-line bg-white p-6">
        <h2 className="text-lg font-bold">덕트 설계 입력 조건</h2>

        <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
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
              원형 덕트 직경 (mm)
            </label>
            <input
              type="number"
              min="1"
              step="any"
              value={diameter}
              onChange={(e) => setDiameter(e.target.value)}
              className="input-style"
            />
          </div>

          <div>
            <label className="mb-2 block text-sm font-semibold">
              직관 길이 (m)
            </label>
            <input
              type="number"
              min="0"
              step="any"
              value={length}
              onChange={(e) => setLength(e.target.value)}
              className="input-style"
            />
          </div>

          <div>
            <label className="mb-2 block text-sm font-semibold">
              국부손실계수 합계 K
            </label>
            <input
              type="number"
              min="0"
              step="any"
              value={localK}
              onChange={(e) => setLocalK(e.target.value)}
              className="input-style"
            />
          </div>
        </div>

        <p className="mt-4 text-xs leading-6 text-slate-400">
          K값은 엘보, 티, 댐퍼 등 해당 계통의 국부손실계수를 합산해 입력합니다.
          임의의 기본값 3.0은 테스트용이므로 실제 설계에서는 적용 기준에 맞게 수정해야 합니다.
        </p>
      </section>

      <section className="mt-5 rounded-2xl border border-fab-line bg-white p-6">
        <h2 className="text-lg font-bold">팬 선정 조건</h2>

        <div className="mt-5 grid gap-4 sm:grid-cols-3">
          <div>
            <label className="mb-2 block text-sm font-semibold">
              팬 효율 (%)
            </label>
            <input
              type="number"
              min="1"
              max="100"
              value={fanEfficiency}
              onChange={(e) => setFanEfficiency(e.target.value)}
              className="input-style"
            />
          </div>

          <div>
            <label className="mb-2 block text-sm font-semibold">
              모터 효율 (%)
            </label>
            <input
              type="number"
              min="1"
              max="100"
              value={motorEfficiency}
              onChange={(e) => setMotorEfficiency(e.target.value)}
              className="input-style"
            />
          </div>

          <div>
            <label className="mb-2 block text-sm font-semibold">
              안전율
            </label>
            <input
              type="number"
              min="1"
              step="0.05"
              value={safetyFactor}
              onChange={(e) => setSafetyFactor(e.target.value)}
              className="input-style"
            />
          </div>
        </div>
      </section>

      {pressure && fan ? (
        <>
          <section className="mt-5 rounded-2xl border border-fab-line bg-slate-50 p-6">
            <h2 className="text-lg font-bold">압력손실 계산 결과</h2>

            <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <Result
                label="덕트 내부 풍속"
                value={fmt(pressure.velocityMs)}
                unit="m/s"
              />
              <Result
                label="레이놀즈수"
                value={fmt(pressure.reynoldsNumber, 0)}
                unit="-"
              />
              <Result
                label="동압"
                value={fmt(pressure.dynamicPressurePa)}
                unit="Pa"
              />
              <Result
                label="마찰계수"
                value={fmt(pressure.frictionFactor, 5)}
                unit="-"
              />
              <Result
                label="직관 마찰손실"
                value={fmt(pressure.straightLossPa)}
                unit="Pa"
              />
              <Result
                label="국부손실"
                value={fmt(pressure.localLossPa)}
                unit="Pa"
              />
              <Result
                label="국부손실계수"
                value={fmt(pressure.localLossK)}
                unit="K"
              />
              <Result
                label="총 압력손실"
                value={fmt(pressure.totalPressureLossPa)}
                unit="Pa"
              />
            </div>
          </section>

          <section className="mt-5 rounded-2xl border border-fab-line bg-white p-6">
            <div className="flex items-center gap-2">
              <Fan size={20} className="text-fab-accent" />
              <h2 className="text-lg font-bold">팬 동력 및 모터 선정</h2>
            </div>

            <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <Result
                label="공기동력"
                value={fmt(fan.airPowerKw)}
                unit="kW"
              />
              <Result
                label="팬 축동력"
                value={fmt(fan.shaftPowerKw)}
                unit="kW"
              />
              <Result
                label="모터 입력 요구동력"
                value={fmt(fan.motorInputKw)}
                unit="kW"
              />
              <Result
                label="안전율 적용 요구동력"
                value={fmt(fan.requiredMotorKw)}
                unit="kW"
              />
              <Result
                label="추천 표준 모터 용량"
                value={
                  fan.recommendedMotorKw
                    ? fmt(fan.recommendedMotorKw)
                    : "범위 초과"
                }
                unit="kW"
              />
              <Result
                label="설계 풍량"
                value={fmt(fan.airflowCmm)}
                unit="CMM"
              />
            </div>
          </section>
        </>
      ) : (
        <div className="mt-5 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
          입력값을 확인해 주세요. 풍량, 직경, 효율은 0보다 커야 하며
          효율은 100%를 초과할 수 없습니다.
        </div>
      )}

      <section className="mt-5 rounded-xl border border-amber-200 bg-amber-50 p-5 text-xs leading-6 text-amber-900">
        <strong>계산 기준 및 설계 유의사항</strong>
        <p className="mt-2">
          1. 직관 손실은 Darcy-Weisbach 식을 적용합니다.
        </p>
        <p>
          2. 국부손실은 입력한 K값과 동압을 이용해 계산합니다.
        </p>
        <p>
          3. 팬 동력은 계산된 압력손실이 팬의 전체 요구 정압을 대표한다고
          가정한 예비 산정입니다.
        </p>
        <p>
          4. 실제 팬 선정 시에는 분기 손실, 필터, 코일, 장비 저항,
          토출 조건 및 최원단 경로를 포함한 시스템 압력손실을 검토해야 합니다.
        </p>
        <p>
          5. 제조사 팬 성능곡선과 시스템 저항곡선의 교점을 확인해야
          최종 운전점을 결정할 수 있습니다.
        </p>
      </section>
    </div>
  );
}

function HvacDesignPage() {
  // 설계 조건
  const [systemName, setSystemName] = useState("AHU-01");
  const [systemType, setSystemType] = useState("AHU");

  // 온도 조건
  const [indoorTemp, setIndoorTemp] = useState("24");
  const [coolingSupplyTemp, setCoolingSupplyTemp] = useState("13");
  const [heatingSupplyTemp, setHeatingSupplyTemp] = useState("35");

  // 부하 조건
  const [sensibleLoad, setSensibleLoad] = useState("250");
  const [latentLoad, setLatentLoad] = useState("60");
  const [heatingLoad, setHeatingLoad] = useState("180");

  // 외기 및 설계 여유율
  const [outdoorAirflow, setOutdoorAirflow] = useState("3000");
  const [margin, setMargin] = useState("10");

  const indoor = number(indoorTemp);
  const coolingSupply = number(coolingSupplyTemp);
  const heatingSupply = number(heatingSupplyTemp);

  const sensible = Math.max(0, number(sensibleLoad));
  const latent = Math.max(0, number(latentLoad));
  const heating = Math.max(0, number(heatingLoad));

  const outdoor = Math.max(0, number(outdoorAirflow));
  const marginRate = Math.max(0, number(margin)) / 100;

  // 공기 밀도 1.2 kg/m³, 정압비열 1.006 kJ/kg·K 가정
  const airDensity = 1.2;
  const specificHeat = 1.006;

  // 냉방 급기 온도차
  const coolingDelta = indoor - coolingSupply;

  // 난방 급기 온도차
  const heatingDelta = heatingSupply - indoor;

  // 냉방 필요 풍량 (CMM)
  const coolingAirflow =
    coolingDelta > 0
      ? (sensible / (airDensity * specificHeat * coolingDelta)) * 60
      : 0;

  // 난방 필요 풍량 (CMM)
  const heatingAirflow =
    heatingDelta > 0
      ? (heating / (airDensity * specificHeat * heatingDelta)) * 60
      : 0;

  // 설계 풍량은 냉방·난방 필요 풍량 중 큰 값 적용
  const designAirflow = Math.max(coolingAirflow, heatingAirflow);

  // 외기 비율
  const outdoorRatio =
    designAirflow > 0
      ? (outdoor / designAirflow) * 100
      : 0;

  // 코일 용량
  const coolingCoil = (sensible + latent) * (1 + marginRate);
  const heatingCoil = heating * (1 + marginRate);

  // 냉동톤 환산
  const coolingRT = coolingCoil / 3.517;

  // 설계 풍량에 여유율 적용
  const finalAirflow = designAirflow * (1 + marginRate);


useEffect(() => {
  saveReportSection("hvac", "공조 설계", [
    { label: "설비 번호", value: systemName || "-" },
    { label: "설비 종류", value: systemType },
    { label: "실내 설계 온도", value: indoor, unit: "℃" },
    { label: "냉방 급기 온도", value: coolingSupply, unit: "℃" },
    { label: "난방 급기 온도", value: heatingSupply, unit: "℃" },
    { label: "냉방 현열 부하", value: sensible, unit: "kW" },
    { label: "냉방 잠열 부하", value: latent, unit: "kW" },
    { label: "난방 부하", value: heating, unit: "kW" },
    { label: "외기 도입 풍량", value: outdoor, unit: "CMM" },
    { label: "설계 여유율", value: marginRate * 100, unit: "%" },
    { label: "냉방 필요 풍량", value: coolingAirflow, unit: "CMM" },
    { label: "난방 필요 풍량", value: heatingAirflow, unit: "CMM" },
    { label: "기준 설계 풍량", value: designAirflow, unit: "CMM" },
    { label: "여유율 적용 풍량", value: finalAirflow, unit: "CMM" },
    { label: "냉각코일 선정 용량", value: coolingCoil, unit: "kW" },
    { label: "냉각코일 용량", value: coolingRT, unit: "RT" },
    { label: "가열코일 선정 용량", value: heatingCoil, unit: "kW" },
    { label: "외기 도입 비율", value: outdoorRatio, unit: "%" },
  ]);
}, [
  systemName, systemType,
  indoor, coolingSupply, heatingSupply,
  sensible, latent, heating, outdoor,
  marginRate, coolingAirflow, heatingAirflow,
  designAirflow, finalAirflow, coolingCoil,
  coolingRT, heatingCoil, outdoorRatio,
]);


  function resetHvac() {
    setSystemName("AHU-01");
    setSystemType("AHU");
    setIndoorTemp("24");
    setCoolingSupplyTemp("13");
    setHeatingSupplyTemp("35");
    setSensibleLoad("250");
    setLatentLoad("60");
    setHeatingLoad("180");
    setOutdoorAirflow("3000");
    setMargin("10");
  }

  return (
    <div className="mx-auto max-w-6xl">
      <p className="text-xs font-bold tracking-widest text-fab-accent">
        ENGINEERING MODULE / HVAC DESIGN
      </p>

      <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-3xl font-extrabold text-fab-navy">
            공조 설계
          </h1>
          <p className="mt-2 text-sm text-slate-500">
            공조 계통의 설계 조건, 필요 풍량 및 코일 용량을 산정합니다.
          </p>
        </div>

        <button
          type="button"
          onClick={resetHvac}
          className="inline-flex items-center gap-2 rounded-lg border border-fab-line bg-white px-4 py-2 text-sm font-semibold"
        >
          <RefreshCw size={15} />
          초기화
        </button>
      </div>

      {/* 계통 정보 */}
      <section className="mt-7 rounded-2xl border border-fab-line bg-white p-6">
        <div className="flex items-center gap-2">
          <Fan size={20} className="text-fab-accent" />
          <h2 className="text-lg font-bold">공조 계통 정보</h2>
        </div>

        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-2 block text-sm font-semibold">
              설비 번호 / 계통명
            </label>
            <input
              value={systemName}
              onChange={(e) => setSystemName(e.target.value)}
              className="input-style"
              placeholder="예: AHU-01"
            />
          </div>

          <div>
            <label className="mb-2 block text-sm font-semibold">
              공조 설비 종류
            </label>
            <select
              value={systemType}
              onChange={(e) => setSystemType(e.target.value)}
              className="input-style"
            >
              <option value="OAC">OAC - 외조기</option>
              <option value="AHU">AHU - 공기조화기</option>
              <option value="MAU">MAU - 외기처리기</option>
              <option value="FCU">FCU - 팬코일유닛</option>
              <option value="PAU">PAU - 급기처리기</option>
              <option value="기타">기타</option>
            </select>
          </div>
        </div>
      </section>

      {/* 설계 조건 */}
      <section className="mt-5 rounded-2xl border border-fab-line bg-white p-6">
        <div className="flex items-center gap-2">
          <Thermometer size={20} className="text-fab-accent" />
          <h2 className="text-lg font-bold">실내 설계 및 급기 온도 조건</h2>
        </div>

        <div className="mt-5 grid gap-4 sm:grid-cols-3">
          <div>
            <label className="mb-2 block text-sm font-semibold">
              실내 설계 온도 (℃)
            </label>
            <input
              type="number"
              step="any"
              value={indoorTemp}
              onChange={(e) => setIndoorTemp(e.target.value)}
              className="input-style"
            />
          </div>

          <div>
            <label className="mb-2 block text-sm font-semibold">
              냉방 급기 온도 (℃)
            </label>
            <input
              type="number"
              step="any"
              value={coolingSupplyTemp}
              onChange={(e) => setCoolingSupplyTemp(e.target.value)}
              className="input-style"
            />
          </div>

          <div>
            <label className="mb-2 block text-sm font-semibold">
              난방 급기 온도 (℃)
            </label>
            <input
              type="number"
              step="any"
              value={heatingSupplyTemp}
              onChange={(e) => setHeatingSupplyTemp(e.target.value)}
              className="input-style"
            />
          </div>
        </div>
      </section>

      {/* 부하 입력 */}
      <section className="mt-5 rounded-2xl border border-fab-line bg-white p-6">
        <h2 className="text-lg font-bold">설계 부하 입력</h2>
        <p className="mt-1 text-xs text-slate-400">
          부하 값은 별도 부하계산 결과를 입력하는 방식입니다.
        </p>

        <div className="mt-5 grid gap-4 sm:grid-cols-3">
          <div>
            <label className="mb-2 block text-sm font-semibold">
              냉방 현열 부하 (kW)
            </label>
            <input
              type="number"
              min="0"
              step="any"
              value={sensibleLoad}
              onChange={(e) => setSensibleLoad(e.target.value)}
              className="input-style"
            />
          </div>

          <div>
            <label className="mb-2 block text-sm font-semibold">
              냉방 잠열 부하 (kW)
            </label>
            <input
              type="number"
              min="0"
              step="any"
              value={latentLoad}
              onChange={(e) => setLatentLoad(e.target.value)}
              className="input-style"
            />
          </div>

          <div>
            <label className="mb-2 block text-sm font-semibold">
              난방 부하 (kW)
            </label>
            <input
              type="number"
              min="0"
              step="any"
              value={heatingLoad}
              onChange={(e) => setHeatingLoad(e.target.value)}
              className="input-style"
            />
          </div>
        </div>
      </section>

      {/* 외기 및 여유율 */}
      <section className="mt-5 rounded-2xl border border-fab-line bg-white p-6">
        <h2 className="text-lg font-bold">외기 및 설계 여유율</h2>

        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-2 block text-sm font-semibold">
              외기 도입 풍량 (CMM)
            </label>
            <input
              type="number"
              min="0"
              step="any"
              value={outdoorAirflow}
              onChange={(e) => setOutdoorAirflow(e.target.value)}
              className="input-style"
            />
          </div>

          <div>
            <label className="mb-2 block text-sm font-semibold">
              설계 여유율 (%)
            </label>
            <input
              type="number"
              min="0"
              step="any"
              value={margin}
              onChange={(e) => setMargin(e.target.value)}
              className="input-style"
            />
          </div>
        </div>
      </section>

      {/* 계산 결과 */}
      <section className="mt-5 rounded-2xl border border-fab-line bg-slate-50 p-6">
        <div className="flex items-center gap-2">
          <Gauge size={20} className="text-fab-accent" />
          <h2 className="text-lg font-bold">공조 설계 계산 결과</h2>
        </div>

        <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Result
            label="냉방 필요 풍량"
            value={fmt(coolingAirflow)}
            unit="CMM"
          />
          <Result
            label="난방 필요 풍량"
            value={fmt(heatingAirflow)}
            unit="CMM"
          />
          <Result
            label="기준 설계 풍량"
            value={fmt(designAirflow)}
            unit="CMM"
          />
          <Result
            label="여유율 적용 풍량"
            value={fmt(finalAirflow)}
            unit="CMM"
          />
        </div>

        <h3 className="mt-7 text-base font-bold">코일 용량 산정</h3>

        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <Result
            label="냉방 총 부하"
            value={fmt(sensible + latent)}
            unit="kW"
          />
          <Result
            label="냉각코일 선정 용량"
            value={fmt(coolingCoil)}
            unit="kW"
          />
          <Result
            label="냉각코일 용량"
            value={fmt(coolingRT)}
            unit="RT"
          />
          <Result
            label="난방 부하"
            value={fmt(heating)}
            unit="kW"
          />
          <Result
            label="가열코일 선정 용량"
            value={fmt(heatingCoil)}
            unit="kW"
          />
          <Result
            label="외기 도입 비율"
            value={fmt(outdoorRatio)}
            unit="%"
          />
        </div>

        <div className="mt-5 rounded-xl border border-fab-line bg-white p-5">
          <h3 className="font-bold text-fab-navy">AHU 설계 사양 요약</h3>

          <div className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
            <div>
              <span className="text-slate-500">설비 번호</span>
              <p className="mt-1 font-bold">{systemName || "-"}</p>
            </div>
            <div>
              <span className="text-slate-500">설비 종류</span>
              <p className="mt-1 font-bold">{systemType}</p>
            </div>
            <div>
              <span className="text-slate-500">설계 풍량</span>
              <p className="mt-1 font-bold">{fmt(finalAirflow)} CMM</p>
            </div>
            <div>
              <span className="text-slate-500">외기 풍량</span>
              <p className="mt-1 font-bold">{fmt(outdoor)} CMM</p>
            </div>
            <div>
              <span className="text-slate-500">냉각코일 용량</span>
              <p className="mt-1 font-bold">{fmt(coolingCoil)} kW</p>
            </div>
            <div>
              <span className="text-slate-500">가열코일 용량</span>
              <p className="mt-1 font-bold">{fmt(heatingCoil)} kW</p>
            </div>
          </div>
        </div>

        {coolingDelta <= 0 && (
          <p className="mt-4 rounded-lg bg-amber-50 p-3 text-sm text-amber-800">
            냉방 급기 온도는 실내 설계 온도보다 낮게 입력해야 냉방 풍량을 계산할 수 있습니다.
          </p>
        )}

        {heatingDelta <= 0 && (
          <p className="mt-3 rounded-lg bg-amber-50 p-3 text-sm text-amber-800">
            난방 급기 온도는 실내 설계 온도보다 높게 입력해야 난방 풍량을 계산할 수 있습니다.
          </p>
        )}

        {designAirflow > 0 && outdoor > designAirflow && (
          <p className="mt-3 rounded-lg bg-amber-50 p-3 text-sm text-amber-800">
            외기 풍량이 기준 설계 풍량보다 큽니다. 입력 조건을 확인해 주세요.
          </p>
        )}
      </section>

      {/* 계산 기준 */}
      <section className="mt-5 rounded-xl border border-amber-200 bg-amber-50 p-5 text-xs leading-6 text-amber-900">
        <strong>계산 기준 및 설계 유의사항</strong>
        <p className="mt-2">
          1. 공기 밀도 1.2 kg/m³, 정압비열 1.006 kJ/kg·K를 가정합니다.
        </p>
        <p>
          2. 냉방 풍량은 현열 부하와 실내·급기 온도차를 이용해 산정합니다.
        </p>
        <p>
          3. 냉각코일 용량은 현열과 잠열 부하의 합계에 설계 여유율을 적용합니다.
        </p>
        <p>
          4. 가열코일 용량은 입력한 난방 부하에 설계 여유율을 적용합니다.
        </p>
        <p>
          5. 본 결과는 개략 설계 검토용입니다. 실제 AHU 선정 시에는
          외기 상태, 혼합 공기 상태, 습공기 선도, 코일 입출구 조건,
          수량 및 유량, 정압과 팬 운전점을 별도로 검토해야 합니다.
        </p>
      </section>
    </div>
  );
}


function IntegratedReportPage() {
  const [sections, setSections] = useState<
    Record<string, ReportSection>
  >({});

  function loadReport() {
    const keys = ["hvac", "airflow", "pressure-loss", "exhaust"];
    const result: Record<string, ReportSection> = {};

    keys.forEach((key) => {
      const saved = localStorage.getItem(`fab-report-${key}`);

      if (saved) {
        try {
          result[key] = JSON.parse(saved) as ReportSection;
        } catch {
          // 손상된 저장 데이터는 제외
        }
      }
    });

    setSections(result);
  }

  useEffect(() => {
    loadReport();
  }, []);

  async function exportExcel() {
    const ExcelJS = (await import("exceljs")).default;
    const workbook = new ExcelJS.Workbook();

    workbook.creator = "FAB Engineering Assistant";
    workbook.created = new Date();

    const sheet = workbook.addWorksheet("통합 설계검토");

    sheet.columns = [
      { header: "구분", key: "section", width: 25 },
      { header: "검토 항목", key: "label", width: 30 },
      { header: "계산 결과", key: "value", width: 20 },
      { header: "단위", key: "unit", width: 15 },
    ];

    sheet.addRow(["FAB ENGINEERING ASSISTANT"]);
    sheet.addRow(["통합 설계검토 보고서"]);
    sheet.addRow(["출력 일시", new Date().toLocaleString("ko-KR")]);
    sheet.addRow([]);

    Object.values(sections).forEach((section) => {
      section.rows.forEach((row) => {
        sheet.addRow({
          section: section.title,
          label: row.label,
          value: row.value,
          unit: row.unit ?? "",
        });
      });
      sheet.addRow([]);
    });

    sheet.getRow(1).font = { bold: true, size: 16 };
    sheet.getRow(2).font = { bold: true, size: 14 };
    sheet.getRow(5).font = { bold: true };

    sheet.views = [{ state: "frozen", ySplit: 5 }];
    sheet.autoFilter = {
      from: "A5",
      to: "D5",
    };

    const buffer = await workbook.xlsx.writeBuffer();
    const blob = new Blob([buffer], {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    });

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = `FAB_통합설계검토_${new Date()
      .toISOString()
      .slice(0, 10)}.xlsx`;

    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="mx-auto max-w-6xl">
      <p className="text-xs font-bold tracking-widest text-fab-accent">
        ENGINEERING MODULE / REPORT
      </p>

      <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-3xl font-extrabold text-fab-navy">
            통합 설계검토 보고서
          </h1>
          <p className="mt-2 text-sm text-slate-500">
            각 설계 메뉴의 계산 결과를 하나의 보고서로 정리합니다.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={loadReport}
            className="rounded-lg border border-fab-line bg-white px-4 py-2 text-sm font-bold"
          >
            결과 새로고침
          </button>

          <button
            type="button"
            onClick={() => window.print()}
            className="rounded-lg border border-fab-line bg-white px-4 py-2 text-sm font-bold"
          >
            PDF 출력
          </button>

          <button
            type="button"
            onClick={exportExcel}
            disabled={Object.keys(sections).length === 0}
            className="rounded-lg bg-fab-navy px-4 py-2 text-sm font-bold text-white disabled:opacity-40"
          >
            Excel 다운로드
          </button>
        </div>
      </div>

      <div className="mt-7 rounded-2xl border border-fab-line bg-white p-6">
        <h2 className="text-xl font-bold text-fab-navy">
          설계 검토 결과 요약
        </h2>

        <p className="mt-2 text-sm text-slate-500">
          출력 일시: {new Date().toLocaleString("ko-KR")}
        </p>

        {Object.keys(sections).length === 0 ? (
          <div className="mt-6 rounded-xl bg-slate-50 p-6 text-sm text-slate-500">
            저장된 계산 결과가 없습니다. 각 설계 메뉴에서 계산을 진행한 뒤
            이 화면에서 결과 새로고침을 눌러주세요.
          </div>
        ) : (
          <div className="mt-6 space-y-7">
            {Object.entries(sections).map(([key, section]) => (
              <section key={key}>
                <h3 className="border-b border-fab-line pb-3 text-lg font-bold">
                  {section.title}
                </h3>

                <p className="mt-2 text-xs text-slate-400">
                  최근 저장: {section.updatedAt}
                </p>

                <div className="mt-3 overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-slate-50">
                      <tr>
                        <th className="p-3">검토 항목</th>
                        <th className="p-3">계산 결과</th>
                        <th className="p-3">단위</th>
                      </tr>
                    </thead>
                    <tbody>
                      {section.rows.map((row, index) => (
                        <tr key={index} className="border-t border-slate-100">
                          <td className="p-3">{row.label}</td>
                          <td className="p-3 font-semibold">
                            {typeof row.value === "number"
                              ? fmt(row.value)
                              : row.value}
                          </td>
                          <td className="p-3 text-slate-500">
                            {row.unit ?? "-"}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            ))}
          </div>
        )}
      </div>

      <p className="mt-4 text-xs text-slate-400">
        본 보고서는 프로그램에 저장된 계산 결과를 정리한 검토용 자료입니다.
        최종 설계 승인 전에는 설계 기준 및 현장 조건을 별도로 확인해야 합니다.
      </p>
    </div>
  );
}


export default function DesignPage() {
  const params = useParams();


const module = String(params.module ?? "airflow");
const item = labels[module] ?? labels.airflow;

const [tab, setTab] = useState(
  module === "duct" ? "duct" : "basic"
);

  // 기본 풍량 계산
  const [airflow, setAirflow] = useState("16000");
  const [velocity, setVelocity] = useState("13");

  const q = number(airflow);
  const v = number(velocity);
  const cms = q / 60;
  const area = v > 0 ? cms / v : 0;

  const diameter =
    area > 0
      ? Math.sqrt((4 * area) / Math.PI) * 1000
      : 0;

  const recommendedRound =
    standardRound.find((size) => size >= diameter) ?? 0;

  const actualRoundVelocity =
    recommendedRound > 0
      ? cms /
        (Math.PI * Math.pow(recommendedRound / 1000, 2) / 4)
      : 0;

  // 사각 덕트 계산
  const [rectWidth, setRectWidth] = useState("4000");
  const [rectHeight, setRectHeight] = useState("4000");

  const rw = number(rectWidth);
  const rh = number(rectHeight);

  const rectArea =
    rw > 0 && rh > 0
      ? (rw * rh) / 1000000
      : 0;

  const rectVelocity =
    rectArea > 0 ? cms / rectArea : 0;





    const rectResult =
  q > 0 && rw > 0 && rh > 0
    ? calculateRectangularDuct(q, rw, rh)
    : null;

const recommendedRectangular =
  q > 0 && v > 0
    ? recommendRectangularDuct(q, v)
    : [];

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
    (sum, row) =>
      sum + number(row.airflow) * number(row.quantity),
    0
  );

  const totalOperating = equipment.reduce(
    (sum, row) =>
      sum + number(row.airflow) * number(row.operating),
    0
  );

  const totalStandby = equipment.reduce(
    (sum, row) =>
      sum +
      number(row.airflow) *
        Math.max(
          0,
          number(row.quantity) - number(row.operating)
        ),
    0
  );


useEffect(() => {
  if (module !== "airflow" && module !== "duct") return;

  saveReportSection("airflow", "풍량 및 덕트 설계", [
    { label: "설계 풍량", value: q, unit: "CMM" },
    { label: "시간당 풍량", value: q * 60, unit: "CMH" },
    { label: "초당 풍량", value: cms, unit: "m³/s" },
    { label: "목표 설계 풍속", value: v, unit: "m/s" },
    { label: "필요 단면적", value: area, unit: "m²" },
    { label: "이론 원형 덕트 직경", value: diameter, unit: "mm" },
    { label: "추천 원형 덕트 규격", value: recommendedRound, unit: "mm" },
    { label: "추천 규격 실제 풍속", value: actualRoundVelocity, unit: "m/s" },
    { label: "사각 덕트 가로", value: rw, unit: "mm" },
    { label: "사각 덕트 세로", value: rh, unit: "mm" },
    { label: "사각 덕트 단면적", value: rectArea, unit: "m²" },
    { label: "사각 덕트 실제 풍속", value: rectVelocity, unit: "m/s" },
    { label: "설치 총 풍량", value: totalInstalled, unit: "CMM" },
    { label: "실제 운전 풍량", value: totalOperating, unit: "CMM" },
    { label: "대기 설비 풍량", value: totalStandby, unit: "CMM" },
  ]);
}, [
  module, q, v, cms, area, diameter,
  recommendedRound, actualRoundVelocity,
  rw, rh, rectArea, rectVelocity,
  totalInstalled, totalOperating, totalStandby,
]);


  function updateEquipment(
    id: string | number,
    field: keyof EquipmentRow,
    value: string
  ) {
    setEquipment((prev) =>
      prev.map((row) =>
        row.id === id ? { ...row, [field]: value } : row
      )
    );
  }

  // 기존 설비 데이터 불러오기
  function importSavedEquipment() {
    try {
      const saved = localStorage.getItem(
        "fab-engineering-equipment"
      );

      if (!saved) {
        alert("등록된 설비 데이터가 없습니다.");
        return;
      }

      const data = JSON.parse(saved);

      if (!Array.isArray(data) || data.length === 0) {
        alert("불러올 설비 데이터가 없습니다.");
        return;
      }

      const imported: EquipmentRow[] = data.map(
        (item, index) => {
          const quantity = Math.max(
            0,
            Number(item.quantity) || 0
          );

          const operating = Math.min(
            quantity,
            Math.max(
              0,
              Number(item.operating_qty) || 0
            )
          );

          return {
            id: `saved-${item.id ?? index}`,
            name: item.equipment_name || "미등록 설비",
            equipmentNo: item.equipment_no || "",
            category: item.category || "",
            systemType: item.system_type || "",
            airflow: String(
              Math.max(0, Number(item.airflow) || 0)
            ),
            quantity: String(quantity),
            operating: String(operating),
          };
        }
      );

      setEquipment(imported);
      alert(`${imported.length}개 설비를 불러왔습니다.`);
    } catch {
      alert(
        "설비 데이터를 불러오지 못했습니다. 저장 데이터를 확인해 주세요."
      );
    }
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

 // 공조 설계 화면 연결
if (module === "hvac") {
  return <HvacDesignPage />;
}


if (module === "report") {
  return <IntegratedReportPage />;
}

if (module === "review") {
    return <IntegratedReportPage />;
}

// 압력손실 및 팬 계산 화면 연결
if (module === "pressure-loss") {
  return <PressureLossFanPage />;
}

// 배기 설계 화면 연결
if (module === "exhaust") {
  return <ExhaustDesign />;
}

  

// 아직 구현하지 않은 메뉴
if (module !== "airflow" && module !== "duct") {
  return (
    <div className="mx-auto max-w-6xl">
      <p className="text-xs font-bold tracking-widest text-fab-accent">
        ENGINEERING MODULE
      </p>

      <h1 className="mt-2 text-3xl font-extrabold">
        {item.title}
      </h1>

      <p className="mt-2 text-sm text-slate-500">
        {item.desc}
      </p>

      <div className="mt-7 rounded-2xl border border-fab-line bg-white p-8">
        <p className="font-bold text-fab-navy">
          모듈 개발 예정
        </p>
        <p className="mt-2 text-sm text-slate-500">
          해당 설계 모듈은 순차적으로 구현할 예정입니다.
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

      {/* 계산 메뉴 */}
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

      {/* 기본 풍량 계산 */}
      {tab === "basic" && (
        <div className="mt-6 grid gap-5 lg:grid-cols-2">
          <section className="rounded-2xl border border-fab-line bg-white p-6">
            <h2 className="text-lg font-bold">
              계산 입력 조건
            </h2>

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
            <h2 className="text-lg font-bold">
              계산 결과
            </h2>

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

      {/* 덕트 사이즈 계산 */}
      {tab === "duct" && (
        <div className="mt-6 space-y-5">
          <section className="rounded-2xl border border-fab-line bg-white p-6">
            <h2 className="text-lg font-bold">
              원형 덕트 규격 산정
            </h2>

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
              <Result
                label="이론 직경"
                value={fmt(diameter, 1)}
                unit="mm"
              />
              <Result
                label="추천 규격"
                value={recommendedRound ? fmt(recommendedRound, 0) : "-"}
                unit="mm"
              />
              <Result
                label="추천 규격 실제 풍속"
                value={
                  recommendedRound
                    ? fmt(actualRoundVelocity)
                    : "-"
                }
                unit="m/s"
              />
            </div>

            <p className="mt-4 text-xs text-slate-400">
              표준 후보 중 이론 직경보다 크거나 같은 첫 번째 규격을
              추천합니다. 실제 발주 규격은 적용 표준과 제작 조건을
              확인해야 합니다.
            </p>
          </section>

          <section className="rounded-2xl border border-fab-line bg-white p-6">
            <h2 className="text-lg font-bold">
              사각 덕트 실제 풍속 계산
            </h2>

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

            <div className="mt-5 grid gap-3 sm:grid-cols-2"><Result
  label="사각 덕트 수력직경"
  value={
    rectResult
      ? fmt(rectResult.hydraulicDiameterMm, 1)
      : "-"
  }
  unit="mm"
/>

<Result
  label="사각 덕트 등가직경"
  value={
    rectResult
      ? fmt(rectResult.equivalentDiameterMm, 1)
      : "-"
  }
  unit="mm"
/>
              <Result
                label="사각 덕트 단면적"
                value={fmt(rectArea)}
                unit="m²"
              />
              <Result
                label="실제 통과 풍속"
                value={fmt(rectVelocity)}
                unit="m/s"
              />
            </div>
          </section>
        </div>
        
      )}

      {/* 다중 설비 풍량 */}
      {tab === "equipment" && (
        <section className="mt-6 rounded-2xl border border-fab-line bg-white p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold">
                다중 설비 풍량 집계
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                설비별 설치 수량과 실제 운전 수량을 구분합니다.
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={importSavedEquipment}
                className="inline-flex items-center gap-2 rounded-lg border border-fab-line bg-white px-4 py-2 text-sm font-bold text-fab-navy"
              >
                <RefreshCw size={16} />
                설비 데이터 불러오기
              </button>

              <button
                type="button"
                onClick={addEquipment}
                className="inline-flex items-center gap-2 rounded-lg bg-fab-navy px-4 py-2 text-sm font-bold text-white"
              >
                <Plus size={16} />
                설비 추가
              </button>
            </div>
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
                      <div className="space-y-1">
                        <input
                          value={row.name}
                          onChange={(e) =>
                            updateEquipment(row.id, "name", e.target.value)
                          }
                          className="input-style"
                        />

                        {row.equipmentNo && (
                          <p className="px-1 text-xs text-slate-400">
                            {row.equipmentNo} · {row.category} · {row.systemType}
                          </p>
                        )}
                      </div>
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
            운전 수량은 설치 수량을 초과할 수 없습니다.
            대기 풍량은 예비 설비의 정격 풍량 합계이며 실제 운전 풍량에는
            포함하지 않습니다.
          </p>
        </section>
      )}

      <div className="mt-6 rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs leading-6 text-amber-900">
        <strong>설계 유의사항</strong>
        <p>
          본 계산은 단면적과 덕트 규격의 기초 산정용입니다.
          실제 설계에서는 계통별 설계 기준, 압력손실, 소음,
          제작 규격, 분기 풍량 및 팬 운전점을 별도로 검토해야 합니다.
        </p>
      </div>
    </div>
  );
}
