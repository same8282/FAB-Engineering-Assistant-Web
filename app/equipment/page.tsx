
"use client";

import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { Plus, Trash2, Pencil, ClipboardList, X } from "lucide-react";

function generateId() {
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

type Equipment = {
  id: string;
  equipment_no: string;
  equipment_name: string;
  category: string;
  system_type: string;
  airflow: number;
  quantity: number;
  operating_qty: number;
  operation_status: string;
  memo: string;
};

const STORAGE_KEY = "fab-engineering-equipment";

const emptyForm = {
  equipment_no: "",
  equipment_name: "",
  category: "공조",
  system_type: "",
  airflow: "0",
  quantity: "1",
  operating_qty: "1",
  operation_status: "운전",
  memo: "",
};

export default function Equipment() {
  const [items, setItems] = useState<Equipment[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(emptyForm);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) setItems(JSON.parse(saved));
    } catch {
      setItems([]);
    }
    setLoaded(true);
  }, []);

  useEffect(() => {
    if (loaded) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    }
  }, [items, loaded]);

  function updateField(field: keyof typeof emptyForm, value: string) {
    setForm((prev) => ({ ...prev, [field]: value }));
  }

  function resetForm() {
    setForm(emptyForm);
    setEditingId(null);
  }

  function saveEquipment(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();

    const quantity = Number(form.quantity);
    const operatingQty = Number(form.operating_qty);
    const airflow = Number(form.airflow);

    if (!form.equipment_no.trim() || !form.equipment_name.trim()) {
      alert("설비번호와 설비명을 입력해 주세요.");
      return;
    }

    if (
      !Number.isFinite(airflow) ||
      !Number.isFinite(quantity) ||
      !Number.isFinite(operatingQty) ||
      airflow < 0 ||
      quantity < 1 ||
      operatingQty < 0 ||
      operatingQty > quantity
    ) {
      alert("풍량과 수량을 올바르게 입력해 주세요.");
      return;
    }

    const duplicate = items.some(
      (item) =>
        item.equipment_no.toLowerCase() === form.equipment_no.trim().toLowerCase() &&
        item.id !== editingId
    );

    if (duplicate) {
      alert("이미 등록된 설비번호입니다.");
      return;
    }

    const equipment: Equipment = {
      id: editingId ?? generateId(),
      equipment_no: form.equipment_no.trim(),
      equipment_name: form.equipment_name.trim(),
      category: form.category,
      system_type: form.system_type.trim(),
      airflow,
      quantity,
      operating_qty: operatingQty,
      operation_status: form.operation_status,
      memo: form.memo.trim(),
    };

    if (editingId) {
      setItems((prev) =>
        prev.map((item) => item.id === editingId ? equipment : item)
      );
    } else {
      setItems((prev) => [equipment, ...prev]);
    }

    resetForm();
  }

  function editEquipment(item: Equipment) {
    setEditingId(item.id);
    setForm({
      equipment_no: item.equipment_no,
      equipment_name: item.equipment_name,
      category: item.category,
      system_type: item.system_type,
      airflow: String(item.airflow),
      quantity: String(item.quantity),
      operating_qty: String(item.operating_qty),
      operation_status: item.operation_status,
      memo: item.memo,
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function deleteEquipment(id: string) {
    if (!confirm("이 설비를 삭제하시겠습니까?")) return;
    setItems((prev) => prev.filter((item) => item.id !== id));
    if (editingId === id) resetForm();
  }

  const totalQuantity = items.reduce((sum, item) => sum + item.quantity, 0);
  const totalOperating = items.reduce((sum, item) => sum + item.operating_qty, 0);
  const totalAirflow = items.reduce(
    (sum, item) => sum + item.airflow * item.operating_qty,
    0
  );

  return (
    <div className="mx-auto max-w-6xl">
      <p className="text-xs font-bold tracking-widest text-fab-accent">WORKSPACE</p>
      <h1 className="mt-2 text-3xl font-extrabold">설비 데이터 관리</h1>
      <p className="mt-2 text-sm text-slate-500">
        공조·배기 설비의 기본 정보와 운전 풍량을 등록하고 관리합니다.
      </p>

      <div className="mt-7 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[
          ["등록 설비", `${items.length} 종`],
          ["설치 수량", `${totalQuantity} 대`],
          ["운전 수량", `${totalOperating} 대`],
          ["총 운전 풍량", `${totalAirflow.toLocaleString()} CMM`],
        ].map(([label, value]) => (
          <div key={label} className="rounded-2xl border border-fab-line bg-white p-5">
            <p className="text-sm text-slate-500">{label}</p>
            <p className="mt-3 text-2xl font-extrabold text-fab-navy">{value}</p>
          </div>
        ))}
      </div>

      <form onSubmit={saveEquipment} className="mt-7 rounded-2xl border border-fab-line bg-white p-6">
        <div className="mb-5 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Plus size={20} />
            <h2 className="font-bold">{editingId ? "설비 정보 수정" : "신규 설비 등록"}</h2>
          </div>
          {editingId && (
            <button type="button" onClick={resetForm} className="text-sm text-slate-500">
              <X size={16} className="inline" /> 수정 취소
            </button>
          )}
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <Field label="설비번호 *">
            <input required value={form.equipment_no} onChange={(e) => updateField("equipment_no", e.target.value)} placeholder="예: OAC-001" className="input-style" />
          </Field>
          <Field label="설비명 *">
            <input required value={form.equipment_name} onChange={(e) => updateField("equipment_name", e.target.value)} placeholder="예: 외조기" className="input-style" />
          </Field>
          <Field label="설비 분류">
            <select value={form.category} onChange={(e) => updateField("category", e.target.value)} className="input-style">
              <option>공조</option><option>배기</option><option>기타</option>
            </select>
          </Field>
          <Field label="계통">
            <input value={form.system_type} onChange={(e) => updateField("system_type", e.target.value)} placeholder="예: FA / 일반배기 / 산배기" className="input-style" />
          </Field>
          <Field label="단위 풍량 (CMM)">
            <input type="number" min="0" step="any" value={form.airflow} onChange={(e) => updateField("airflow", e.target.value)} className="input-style" />
          </Field>
          <Field label="설치 수량">
            <input type="number" min="1" step="1" value={form.quantity} onChange={(e) => updateField("quantity", e.target.value)} className="input-style" />
          </Field>
          <Field label="운전 수량">
            <input type="number" min="0" step="1" value={form.operating_qty} onChange={(e) => updateField("operating_qty", e.target.value)} className="input-style" />
          </Field>
          <Field label="운전 상태">
            <select value={form.operation_status} onChange={(e) => updateField("operation_status", e.target.value)} className="input-style">
              <option>운전</option><option>정지</option><option>대기</option><option>점검</option>
            </select>
          </Field>
          <Field label="비고">
            <input value={form.memo} onChange={(e) => updateField("memo", e.target.value)} placeholder="설비 관련 메모" className="input-style" />
          </Field>
        </div>

        <button type="submit" className="mt-6 inline-flex items-center gap-2 rounded-xl bg-fab-navy px-5 py-3 text-sm font-bold text-white hover:opacity-90">
          <Plus size={17} />
          {editingId ? "설비 정보 수정" : "설비 등록"}
        </button>
      </form>

      <div className="mt-8">
        <div className="mb-4 flex items-center gap-2">
          <ClipboardList size={20} />
          <h2 className="text-lg font-bold">설비 목록</h2>
          <span className="text-sm text-slate-400">({items.length}건)</span>
        </div>

        {items.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
            <ClipboardList size={32} className="mx-auto text-slate-400" />
            <p className="mt-3 font-semibold text-slate-600">등록된 설비가 없습니다.</p>
            <p className="mt-1 text-sm text-slate-400">위 입력창에서 설비를 등록해 주세요.</p>
          </div>
        ) : (
          <div className="overflow-x-auto rounded-2xl border border-fab-line bg-white">
            <table className="w-full min-w-[950px] text-left text-sm">
              <thead className="bg-slate-50 text-slate-500">
                <tr>
                  {["설비번호","설비명","분류","계통","단위 풍량","설치","운전","상태","비고","관리"].map((label) => (
                    <th key={label} className="px-4 py-4 font-semibold">{label}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {items.map((item) => (
                  <tr key={item.id} className="border-t border-slate-100">
                    <td className="px-4 py-4 font-semibold">{item.equipment_no}</td>
                    <td className="px-4 py-4">{item.equipment_name}</td>
                    <td className="px-4 py-4">{item.category}</td>
                    <td className="px-4 py-4">{item.system_type || "-"}</td>
                    <td className="px-4 py-4">{item.airflow.toLocaleString()} CMM</td>
                    <td className="px-4 py-4">{item.quantity}</td>
                    <td className="px-4 py-4">{item.operating_qty}</td>
                    <td className="px-4 py-4">{item.operation_status}</td>
                    <td className="max-w-40 truncate px-4 py-4">{item.memo || "-"}</td>
                    <td className="px-4 py-4">
                      <div className="flex gap-2">
                        <button type="button" onClick={() => editEquipment(item)} className="rounded-lg p-2 text-blue-600 hover:bg-blue-50" title="수정"><Pencil size={16} /></button>
                        <button type="button" onClick={() => deleteEquipment(item.id)} className="rounded-lg p-2 text-red-500 hover:bg-red-50" title="삭제"><Trash2 size={16} /></button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <p className="mt-5 text-xs text-slate-400">
        테스트 버전: 데이터는 현재 브라우저에 저장되며 다른 기기와 자동 공유되지 않습니다.
      </p>
    </div>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-2 block text-sm font-semibold">{label}</span>
      {children}
    </label>
  );
}
