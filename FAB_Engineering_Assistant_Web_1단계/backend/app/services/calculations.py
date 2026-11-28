import math

def airflow_summary(items: list[dict]) -> dict:
    installed = operating = 0.0
    standby = installed_qty = operating_qty = 0
    for item in items:
        q = float(item["airflow_cmm"]); qty = int(item["quantity"]); op = int(item["operating_qty"])
        if q < 0 or qty < 0 or op < 0 or op > qty:
            raise ValueError("풍량과 수량을 확인하세요. 운전 수량은 설치 수량을 초과할 수 없습니다.")
        installed += q * qty
        operating += q * op
        installed_qty += qty
        operating_qty += op
        standby += qty - op
    return {
        "installed_airflow_cmm": round(installed, 3),
        "operating_airflow_cmm": round(operating, 3),
        "standby_quantity": standby,
        "installed_quantity": installed_qty,
        "operating_quantity": operating_qty,
        "operating_airflow_cmh": round(operating * 60, 3),
        "operating_airflow_m3s": round(operating / 60, 6),
        "unit_note": "CMM=m³/min, CMH=m³/h, m³/s=m³/s"
    }

def design_airflow(operating_airflow_cmm: float, diversity_pct: float, margin_pct: float) -> dict:
    if operating_airflow_cmm < 0 or not 0 < diversity_pct <= 100 or not 0 <= margin_pct <= 50:
        raise ValueError("운전 풍량·동시 운전율·설계 여유율 입력 범위를 확인하세요.")
    diversity = operating_airflow_cmm * diversity_pct / 100.0
    design = diversity * (1.0 + margin_pct / 100.0)
    return {
        "operating_airflow_cmm": round(operating_airflow_cmm, 3),
        "diversity_airflow_cmm": round(diversity, 3),
        "design_airflow_cmm": round(design, 3),
        "design_airflow_cmh": round(design * 60, 3),
        "design_airflow_m3s": round(design / 60, 6),
        "formula": "동시 운전 적용 풍량 = 운전 풍량 × 동시 운전율; 최종 설계 풍량 = 동시 운전 적용 풍량 × (1 + 설계 여유율)"
    }

def duct_sizing(airflow_cmm: float, velocity_ms: float, shape: str,
                width_mm: float | None = None, height_mm: float | None = None,
                diameter_mm: float | None = None) -> dict:
    if airflow_cmm <= 0 or velocity_ms <= 0: raise ValueError("풍량과 풍속은 0보다 커야 합니다.")
    q_m3s = airflow_cmm / 60.0
    required_area = q_m3s / velocity_ms
    result = {"airflow_cmm": airflow_cmm, "airflow_m3s": round(q_m3s, 6),
              "target_velocity_ms": velocity_ms, "required_area_m2": round(required_area, 6)}
    if shape == "round":
        theoretical_d = math.sqrt(4.0 * required_area / math.pi) * 1000.0
        standard = [100,125,150,175,200,225,250,275,300,350,400,450,500,550,600,650,700,750,800,900,1000,1100,1200,1300,1400,1500]
        suggested = next((d for d in standard if d >= theoretical_d), standard[-1])
        actual_d = diameter_mm or suggested
        actual_area = math.pi * (actual_d / 1000.0) ** 2 / 4.0
        result.update({"shape":"round","theoretical_diameter_mm":round(theoretical_d,2),
                       "suggested_standard_diameter_mm":suggested,"selected_diameter_mm":actual_d,
                       "actual_area_m2":round(actual_area,6),
                       "actual_velocity_ms":round(q_m3s/actual_area,3)})
    elif shape == "rectangular":
        if not width_mm or not height_mm: raise ValueError("사각 덕트는 폭과 높이를 입력해야 합니다.")
        actual_area = width_mm * height_mm / 1_000_000.0
        result.update({"shape":"rectangular","width_mm":width_mm,"height_mm":height_mm,
                       "actual_area_m2":round(actual_area,6),
                       "actual_velocity_ms":round(q_m3s/actual_area,3)})
    else: raise ValueError("지원하지 않는 덕트 형식입니다.")
    return result

def pressure_loss(airflow_cmm: float, length_m: float, density_kg_m3: float,
                  shape: str, friction_factor: float, local_k_sum: float,
                  fan_efficiency_pct: float, diameter_mm: float | None = None,
                  width_mm: float | None = None, height_mm: float | None = None) -> dict:
    q = airflow_cmm / 60.0
    if shape == "round":
        if not diameter_mm: raise ValueError("원형 덕트 내경을 입력해야 합니다.")
        d = diameter_mm / 1000.0
        area = math.pi * d**2 / 4.0
        hydraulic_d = d
    elif shape == "rectangular":
        if not width_mm or not height_mm: raise ValueError("사각 덕트 폭과 높이를 입력해야 합니다.")
        w, h = width_mm/1000.0, height_mm/1000.0
        area = w*h
        hydraulic_d = 2*w*h/(w+h)
    else: raise ValueError("지원하지 않는 덕트 형식입니다.")
    velocity = q / area
    dynamic_p = density_kg_m3 * velocity**2 / 2.0
    straight = friction_factor * (length_m / hydraulic_d) * dynamic_p
    local = local_k_sum * dynamic_p
    total = straight + local
    air_kw = q * total / 1000.0
    shaft_kw = air_kw / (fan_efficiency_pct/100.0)
    return {"airflow_cmm":airflow_cmm,"velocity_ms":round(velocity,3),
            "dynamic_pressure_pa":round(dynamic_p,3),"straight_loss_pa":round(straight,3),
            "local_loss_pa":round(local,3),"total_pressure_loss_pa":round(total,3),
            "air_power_kw":round(air_kw,4),"estimated_shaft_power_kw":round(shaft_kw,4),
            "formula_note":"Pv=ρV²/2; ΔPf=f(L/Dh)Pv; ΔPl=ΣK·Pv; P=QΔP/1000; 축동력=공기동력/팬 효율"}
