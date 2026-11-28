import os
import io
import math
import sqlite3
from datetime import date, datetime

import pandas as pd
import streamlit as st

# ============================================================
# 1. 기본 설정 및 데이터베이스
# ============================================================
st.set_page_config(
    page_title="FAB 설비 통합 설계 프로그램",
    page_icon="🏭",
    layout="wide",
)

DB_FOLDER = "data"
DB_PATH = os.path.join(DB_FOLDER, "projects.db")
os.makedirs(DB_FOLDER, exist_ok=True)

HVAC_TYPES = ["OAC", "AHU", "MAU", "FCU", "기타 공조"]
EXHAUST_TYPES = ["일반배기", "산배기", "알칼리배기", "유기배기", "장비배기", "기타 배기"]


def get_connection():
    return sqlite3.connect(DB_PATH)


def create_tables():
    conn = get_connection()
    conn.execute(
        """
        CREATE TABLE IF NOT EXISTS projects (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            project_no TEXT NOT NULL,
            project_name TEXT NOT NULL,
            site_name TEXT,
            manager TEXT,
            design_type TEXT,
            start_date TEXT,
            created_at TEXT
        )
        """
    )
    conn.execute(
        """
        CREATE TABLE IF NOT EXISTS equipment (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            project_id INTEGER NOT NULL,
            equipment_no TEXT NOT NULL,
            equipment_name TEXT NOT NULL,
            category TEXT NOT NULL,
            system_type TEXT NOT NULL,
            airflow REAL NOT NULL,
            quantity INTEGER NOT NULL,
            operating_qty INTEGER NOT NULL,
            operation_status TEXT NOT NULL,
            memo TEXT,
            FOREIGN KEY (project_id) REFERENCES projects(id)
        )
        """
    )
    conn.execute(
        """
        CREATE TABLE IF NOT EXISTS duct_nodes (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            project_id INTEGER NOT NULL,
            node_name TEXT NOT NULL,
            node_type TEXT NOT NULL,
            system_type TEXT,
            design_airflow REAL DEFAULT 0,
            memo TEXT,
            FOREIGN KEY (project_id) REFERENCES projects(id)
        )
        """
    )
    conn.execute(
        """
        CREATE TABLE IF NOT EXISTS duct_connections (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            project_id INTEGER NOT NULL,
            from_node_id INTEGER NOT NULL,
            to_node_id INTEGER NOT NULL,
            airflow REAL NOT NULL,
            duct_shape TEXT,
            duct_size TEXT,
            memo TEXT,
            FOREIGN KEY (project_id) REFERENCES projects(id)
        )
        """
    )
    conn.execute("""CREATE TABLE IF NOT EXISTS design_criteria (
        id INTEGER PRIMARY KEY AUTOINCREMENT, project_id INTEGER NOT NULL,
        criterion_name TEXT NOT NULL, criterion_value REAL NOT NULL,
        unit TEXT, category TEXT, memo TEXT,
        FOREIGN KEY(project_id) REFERENCES projects(id))""")
    conn.execute("""CREATE TABLE IF NOT EXISTS duct_segments (
        id INTEGER PRIMARY KEY AUTOINCREMENT, project_id INTEGER NOT NULL,
        segment_name TEXT NOT NULL, system_type TEXT NOT NULL, duct_position TEXT NOT NULL,
        airflow_cmm REAL NOT NULL, shape TEXT NOT NULL, length_m REAL DEFAULT 0,
        diameter_mm REAL, width_mm REAL, height_mm REAL, velocity_ms REAL,
        roughness_mm REAL DEFAULT 0.15, friction_factor REAL DEFAULT 0.02,
        local_k REAL DEFAULT 0, density REAL DEFAULT 1.2, memo TEXT,
        created_at TEXT, FOREIGN KEY(project_id) REFERENCES projects(id))""")
    conn.execute("""CREATE TABLE IF NOT EXISTS calculation_runs (
        id INTEGER PRIMARY KEY AUTOINCREMENT, project_id INTEGER NOT NULL,
        run_type TEXT NOT NULL, run_name TEXT, input_json TEXT, result_json TEXT,
        created_at TEXT, FOREIGN KEY(project_id) REFERENCES projects(id))""")
    conn.commit()
    conn.close()


# ============================================================
# 2. 프로젝트 데이터 기능
# ============================================================
def add_project(project_no, project_name, site_name, manager, design_type, start_date):
    conn = get_connection()
    conn.execute(
        """
        INSERT INTO projects
        (project_no, project_name, site_name, manager, design_type, start_date, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?)
        """,
        (project_no, project_name, site_name, manager, design_type, str(start_date), str(date.today())),
    )
    conn.commit()
    conn.close()


def get_projects():
    conn = get_connection()
    df = pd.read_sql_query("SELECT * FROM projects ORDER BY id DESC", conn)
    conn.close()
    return df


def delete_project(project_id):
    conn = get_connection()
    # 프로젝트 삭제 시 연결된 하위 데이터도 함께 정리합니다.
    for table in ("duct_connections", "duct_nodes", "duct_segments", "design_criteria", "calculation_runs", "equipment"):
        conn.execute(f"DELETE FROM {table} WHERE project_id = ?", (project_id,))
    conn.execute("DELETE FROM projects WHERE id = ?", (project_id,))
    conn.commit()
    conn.close()


def get_project_label(project_id, projects):
    row = projects[projects["id"] == project_id].iloc[0]
    return f'{row["project_no"]} - {row["project_name"]}'


# ============================================================
# 3. 설비 데이터 기능
# ============================================================
def get_equipment(project_id):
    conn = get_connection()
    df = pd.read_sql_query(
        "SELECT * FROM equipment WHERE project_id = ? ORDER BY id DESC",
        conn,
        params=(project_id,),
    )
    conn.close()
    return df


def add_equipment(data):
    conn = get_connection()
    conn.execute(
        """
        INSERT INTO equipment
        (project_id, equipment_no, equipment_name, category, system_type,
         airflow, quantity, operating_qty, operation_status, memo)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """,
        data,
    )
    conn.commit()
    conn.close()


def update_equipment(equipment_id, data):
    conn = get_connection()
    conn.execute(
        """
        UPDATE equipment
        SET equipment_no = ?, equipment_name = ?, category = ?, system_type = ?,
            airflow = ?, quantity = ?, operating_qty = ?, operation_status = ?, memo = ?
        WHERE id = ?
        """,
        (*data, equipment_id),
    )
    conn.commit()
    conn.close()


def delete_equipment(equipment_id):
    conn = get_connection()
    conn.execute("DELETE FROM equipment WHERE id = ?", (equipment_id,))
    conn.commit()
    conn.close()


def equipment_summary(df):
    if df.empty:
        return 0.0, 0.0, 0
    installed = (df["airflow"] * df["quantity"]).sum()
    operating = (df["airflow"] * df["operating_qty"]).sum()
    standby = (df["quantity"] - df["operating_qty"]).sum()
    return float(installed), float(operating), int(standby)


# ============================================================
# 4. 풍량 계산 기능
# ============================================================
def calculate_airflow(df):
    if df.empty:
        return pd.DataFrame()
    result = df.copy()
    result["installed_airflow"] = result["airflow"] * result["quantity"]
    result["operating_airflow"] = result["airflow"] * result["operating_qty"]
    result["standby_qty"] = result["quantity"] - result["operating_qty"]
    return result


def get_system_summary(df):
    if df.empty:
        return pd.DataFrame()
    return df.groupby(["category", "system_type"], as_index=False).agg(
        설비수량=("quantity", "sum"),
        운전수량=("operating_qty", "sum"),
        대기수량=("standby_qty", "sum"),
        설치풍량=("installed_airflow", "sum"),
        운전풍량=("operating_airflow", "sum"),
    )


def get_category_summary(df, category):
    filtered = df[df["category"] == category]
    if filtered.empty:
        return {
            "equipment_count": 0,
            "operating_count": 0,
            "standby_count": 0,
            "installed_airflow": 0.0,
            "operating_airflow": 0.0,
        }
    return {
        "equipment_count": int(filtered["quantity"].sum()),
        "operating_count": int(filtered["operating_qty"].sum()),
        "standby_count": int(filtered["standby_qty"].sum()),
        "installed_airflow": float(filtered["installed_airflow"].sum()),
        "operating_airflow": float(filtered["operating_airflow"].sum()),
    }


# ============================================================
# 5. 공통 화면 함수
# ============================================================
def render_project_selector(label="대상 프로젝트", key=None):
    projects = get_projects()
    if projects.empty:
        st.warning("먼저 프로젝트를 등록해 주세요.")
        return None, projects
    selected_id = st.selectbox(
        label,
        projects["id"].tolist(),
        format_func=lambda x: get_project_label(x, projects),
        key=key,
    )
    return selected_id, projects


def render_equipment_table(df):
    display_df = df[[
        "equipment_no", "equipment_name", "category", "system_type",
        "airflow", "quantity", "operating_qty", "operation_status",
    ]].copy()
    display_df.columns = [
        "설비 번호", "설비명", "구분", "계통", "단위 풍량(CMM)",
        "설치 수량", "운전 수량", "운전 상태",
    ]
    st.dataframe(display_df, use_container_width=True, hide_index=True)


# ============================================================
# 6. 데이터베이스 초기화 및 메뉴
# ============================================================
create_tables()

st.title("🏭 FAB 설비 통합 설계 프로그램")
st.caption("반도체 FAB 공조 · 배기 · 덕트 통합 설계 시스템")
st.divider()

menu = st.sidebar.radio(
    "메인 메뉴",
    [
        "설계 현황",
        "프로젝트 관리",
        "설비 데이터 관리",
        "공조 설계",
        "배기 설계",
        "덕트 설계",
        "덕트 네트워크",
        "압력손실·팬 계산",
        "풍량 계산",
        "설계 검토",
        "보고서 출력",
    ],
)

# ============================================================
# 7. 설계 현황
# ============================================================
if menu == "설계 현황":
    st.header("설계 현황")
    projects = get_projects()
    conn = get_connection()
    all_equipment = pd.read_sql_query("SELECT * FROM equipment", conn)
    conn.close()

    total_equipment = int(all_equipment["quantity"].sum()) if not all_equipment.empty else 0
    total_operating_airflow = (
        float((all_equipment["airflow"] * all_equipment["operating_qty"]).sum())
        if not all_equipment.empty else 0.0
    )
    total_standby = (
        int((all_equipment["quantity"] - all_equipment["operating_qty"]).sum())
        if not all_equipment.empty else 0
    )

    c1, c2, c3, c4 = st.columns(4)
    c1.metric("전체 프로젝트", f"{len(projects)}건")
    c2.metric("등록 설비", f"{total_equipment:,}대")
    c3.metric("총 운전 풍량", f"{total_operating_airflow:,.1f} CMM")
    c4.metric("미운전 설비", f"{total_standby:,}대")

    st.subheader("최근 등록 프로젝트")
    if projects.empty:
        st.info("등록된 프로젝트가 없습니다.")
    else:
        st.dataframe(
            projects[["project_no", "project_name", "site_name", "manager", "design_type", "start_date"]],
            use_container_width=True,
            hide_index=True,
        )

    st.subheader("개발 모듈")
    st.write("- 공조 설계: OAC / AHU / MAU 등 공조 설비 설계")
    st.write("- 배기 설계: 일반·산·알칼리·유기·장비 배기 계통 관리")
    st.write("- 덕트 설계: 메인 헤더 및 분기 덕트 규격 산정")
    st.write("- 풍량 계산: 설비별 설치 풍량 및 운전 풍량 집계")

# ============================================================
# 8. 프로젝트 관리
# ============================================================
elif menu == "프로젝트 관리":
    st.header("프로젝트 관리")
    st.subheader("신규 프로젝트 등록")

    with st.form("project_form"):
        c1, c2 = st.columns(2)
        with c1:
            project_no = st.text_input("프로젝트 번호", placeholder="예: FAB-2026-001")
            project_name = st.text_input("프로젝트명", placeholder="예: 반도체 FAB 공조 및 배기 설계")
            site_name = st.text_input("현장명", placeholder="예: OO 반도체 FAB")
        with c2:
            manager = st.text_input("설계 담당자")
            design_type = st.selectbox("설계 구분", ["공조·배기 통합", "공조 설계", "배기 설계"])
            start_date = st.date_input("설계 시작일", value=date.today())
        submitted = st.form_submit_button("프로젝트 등록", use_container_width=True)

    if submitted:
        if not project_no.strip() or not project_name.strip():
            st.error("프로젝트 번호와 프로젝트명은 필수 입력 항목입니다.")
        else:
            add_project(project_no.strip(), project_name.strip(), site_name, manager, design_type, start_date)
            st.success("프로젝트가 등록되었습니다.")
            st.rerun()

    st.divider()
    st.subheader("등록된 프로젝트")
    projects = get_projects()
    if projects.empty:
        st.info("등록된 프로젝트가 없습니다.")
    else:
        st.dataframe(
            projects[["id", "project_no", "project_name", "site_name", "manager", "design_type", "start_date"]],
            use_container_width=True,
            hide_index=True,
        )
        delete_id = st.selectbox(
            "삭제할 프로젝트 선택",
            projects["id"].tolist(),
            format_func=lambda x: get_project_label(x, projects),
        )
        if st.button("프로젝트 삭제", type="secondary"):
            delete_project(delete_id)
            st.success("프로젝트와 연결된 설비 데이터가 삭제되었습니다.")
            st.rerun()

# ============================================================
# 9. 설비 데이터 관리
# ============================================================
elif menu == "설비 데이터 관리":
    st.header("설비 데이터 관리")
    st.caption("프로젝트별 공조 및 배기 설비 등록 · 수정 · 삭제")
    selected_project, projects = render_project_selector()

    if selected_project is not None:
        st.subheader("신규 설비 등록")
        with st.form("equipment_form"):
            c1, c2 = st.columns(2)
            with c1:
                equipment_no = st.text_input("설비 번호", placeholder="예: OAC-001")
                equipment_name = st.text_input("설비명", placeholder="예: 외조기 1호기")
                category = st.selectbox("설비 구분", ["공조", "배기"])
                system_options = HVAC_TYPES if category == "공조" else EXHAUST_TYPES
                system_type = st.selectbox("계통 종류", system_options)
            with c2:
                airflow = st.number_input("단위 풍량 (CMM)", min_value=0.0, value=100.0, step=10.0)
                quantity = st.number_input("설치 수량 (대)", min_value=1, value=1, step=1)
                operating_qty = st.number_input("운전 수량 (대)", min_value=0, value=1, step=1)
                operation_status = st.selectbox("운전 상태", ["운전", "대기", "정지"])
            memo = st.text_input("비고")
            submitted = st.form_submit_button("설비 등록", use_container_width=True)

        if submitted:
            if not equipment_no.strip() or not equipment_name.strip():
                st.error("설비 번호와 설비명을 입력해 주세요.")
            elif operating_qty > quantity:
                st.error("운전 수량은 설치 수량보다 클 수 없습니다.")
            elif operation_status == "운전" and operating_qty == 0:
                st.error("운전 상태에서는 운전 수량을 1대 이상 입력해 주세요.")
            elif operation_status != "운전" and operating_qty != 0:
                st.error("대기 또는 정지 상태에서는 운전 수량을 0으로 입력해 주세요.")
            else:
                add_equipment((
                    selected_project, equipment_no.strip(), equipment_name.strip(), category,
                    system_type, airflow, int(quantity), int(operating_qty), operation_status, memo,
                ))
                st.success("설비가 등록되었습니다.")
                st.rerun()

        st.divider()
        st.subheader("등록된 설비 목록")
        df = get_equipment(selected_project)
        if df.empty:
            st.info("등록된 설비가 없습니다.")
        else:
            installed, operating, standby = equipment_summary(df)
            c1, c2, c3 = st.columns(3)
            c1.metric("설치 총풍량", f"{installed:,.1f} CMM")
            c2.metric("운전 총풍량", f"{operating:,.1f} CMM")
            c3.metric("미운전 수량", f"{standby:,}대")
            render_equipment_table(df)

            st.divider()
            st.subheader("설비 수정")
            edit_id = st.selectbox(
                "수정할 설비 선택",
                df["id"].tolist(),
                format_func=lambda x: (
                    f'{df.loc[df["id"] == x, "equipment_no"].iloc[0]} - '
                    f'{df.loc[df["id"] == x, "equipment_name"].iloc[0]}'
                ),
            )
            item = df[df["id"] == edit_id].iloc[0]
            with st.form(f"edit_equipment_{edit_id}"):
                edit_no = st.text_input("설비 번호", value=item["equipment_no"])
                edit_name = st.text_input("설비명", value=item["equipment_name"])
                edit_category = st.selectbox(
                    "설비 구분", ["공조", "배기"], index=0 if item["category"] == "공조" else 1
                )
                edit_options = HVAC_TYPES if edit_category == "공조" else EXHAUST_TYPES
                old_type = item["system_type"]
                edit_type = st.selectbox(
                    "계통 종류", edit_options,
                    index=edit_options.index(old_type) if old_type in edit_options else 0,
                )
                edit_airflow = st.number_input("단위 풍량 (CMM)", min_value=0.0, value=float(item["airflow"]))
                edit_quantity = st.number_input("설치 수량", min_value=1, value=int(item["quantity"]))
                edit_operating_qty = st.number_input(
                    "운전 수량", min_value=0, max_value=int(edit_quantity),
                    value=min(int(item["operating_qty"]), int(edit_quantity)),
                )
                status_options = ["운전", "대기", "정지"]
                edit_status = st.selectbox(
                    "운전 상태", status_options, index=status_options.index(item["operation_status"])
                )
                edit_memo = st.text_input("비고", value=item["memo"] or "")
                edit_submitted = st.form_submit_button("수정 내용 저장", use_container_width=True)

            if edit_submitted:
                if not edit_no.strip() or not edit_name.strip():
                    st.error("설비 번호와 설비명을 입력해 주세요.")
                elif edit_status == "운전" and edit_operating_qty == 0:
                    st.error("운전 상태에서는 운전 수량이 필요합니다.")
                elif edit_status != "운전" and edit_operating_qty != 0:
                    st.error("대기 또는 정지 상태에서는 운전 수량을 0으로 입력해 주세요.")
                else:
                    update_equipment(edit_id, (
                        edit_no.strip(), edit_name.strip(), edit_category, edit_type,
                        edit_airflow, int(edit_quantity), int(edit_operating_qty), edit_status, edit_memo,
                    ))
                    st.success("설비 정보가 수정되었습니다.")
                    st.rerun()

            st.divider()
            st.subheader("설비 삭제")
            delete_id = st.selectbox(
                "삭제할 설비 선택",
                df["id"].tolist(),
                format_func=lambda x: (
                    f'{df.loc[df["id"] == x, "equipment_no"].iloc[0]} - '
                    f'{df.loc[df["id"] == x, "equipment_name"].iloc[0]}'
                ),
                key="delete_equipment_select",
            )
            if st.button("선택 설비 삭제"):
                delete_equipment(delete_id)
                st.success("설비가 삭제되었습니다.")
                st.rerun()

# ============================================================
# 10. 풍량 계산
# ============================================================
elif menu == "풍량 계산":
    st.header("공조 및 배기 풍량 계산")
    st.caption("프로젝트별 설비 운전 조건을 기준으로 풍량을 집계합니다.")
    selected_project, projects = render_project_selector("계산 대상 프로젝트", key="airflow_project")

    if selected_project is not None:
        raw_df = get_equipment(selected_project)
        if raw_df.empty:
            st.warning("선택한 프로젝트에 등록된 설비가 없습니다.")
        else:
            calc_df = calculate_airflow(raw_df)
            hvac_df = calc_df[calc_df["category"] == "공조"]
            exhaust_df = calc_df[calc_df["category"] == "배기"]
            hvac = get_category_summary(calc_df, "공조")
            exhaust = get_category_summary(calc_df, "배기")
            total_installed = hvac["installed_airflow"] + exhaust["installed_airflow"]
            total_operating = hvac["operating_airflow"] + exhaust["operating_airflow"]
            total_standby = hvac["standby_count"] + exhaust["standby_count"]

            st.divider()
            st.subheader("전체 풍량 현황")
            c1, c2, c3 = st.columns(3)
            c1.metric("전체 설치 풍량", f"{total_installed:,.1f} CMM")
            c2.metric("전체 운전 풍량", f"{total_operating:,.1f} CMM")
            c3.metric("전체 미운전 설비", f"{total_standby:,}대")

            st.divider()
            st.subheader("① 공조 풍량 계산")
            c1, c2, c3 = st.columns(3)
            c1.metric("공조 설치 풍량", f'{hvac["installed_airflow"]:,.1f} CMM')
            c2.metric("공조 운전 풍량", f'{hvac["operating_airflow"]:,.1f} CMM')
            c3.metric("공조 운전 / 대기 수량", f'{hvac["operating_count"]} / {hvac["standby_count"]}대')
            if hvac_df.empty:
                st.info("등록된 공조 설비가 없습니다.")
            else:
                st.dataframe(get_system_summary(hvac_df), use_container_width=True, hide_index=True)

            st.divider()
            st.subheader("② 배기 풍량 계산")
            c1, c2, c3 = st.columns(3)
            c1.metric("배기 설치 풍량", f'{exhaust["installed_airflow"]:,.1f} CMM')
            c2.metric("배기 운전 풍량", f'{exhaust["operating_airflow"]:,.1f} CMM')
            c3.metric("배기 운전 / 대기 수량", f'{exhaust["operating_count"]} / {exhaust["standby_count"]}대')
            if exhaust_df.empty:
                st.info("등록된 배기 설비가 없습니다.")
            else:
                st.dataframe(get_system_summary(exhaust_df), use_container_width=True, hide_index=True)

            st.divider()
            st.subheader("③ 설비별 상세 계산 결과")
            result_df = calc_df[[
                "equipment_no", "equipment_name", "category", "system_type", "airflow",
                "quantity", "operating_qty", "standby_qty", "installed_airflow", "operating_airflow",
            ]].copy()
            result_df.columns = [
                "설비 번호", "설비명", "구분", "계통", "단위 풍량(CMM)", "설치 수량",
                "운전 수량", "대기 수량", "설치 총풍량(CMM)", "운전 총풍량(CMM)",
            ]
            st.dataframe(result_df, use_container_width=True, hide_index=True)

            st.divider()
            st.subheader("④ 계산 기준 및 설계 참고사항")
            st.info(
                "설치 총풍량 = 단위 풍량 × 설치 수량\n\n"
                "운전 총풍량 = 단위 풍량 × 운전 수량\n\n"
                "대기 수량 = 설치 수량 - 운전 수량"
            )
            st.warning(
                "현재 결과는 입력된 설비별 운전 수량을 기준으로 한 단순 합계입니다. "
                "실제 설계 풍량은 동시 운전 조건, 예비기 운전, 계통 구성 및 설계 여유율을 별도로 검토해야 합니다."
            )

# ============================================================
# 11. 배기 설계
# ============================================================
elif menu == "배기 설계":
    st.header("배기 설계")
    st.caption("일반 · 산 · 알칼리 · 유기 · 장비 배기 계통을 분리하여 풍량을 검토합니다.")

    selected_project, projects = render_project_selector("설계 대상 프로젝트", key="exhaust_project")

    if selected_project is not None:
        equipment_df = get_equipment(selected_project)
        exhaust_df = equipment_df[equipment_df["category"] == "배기"].copy()

        if exhaust_df.empty:
            st.warning("선택한 프로젝트에 등록된 배기 설비가 없습니다. '설비 데이터 관리'에서 배기 설비를 먼저 등록해 주세요.")
        else:
            st.subheader("① 배기 계통 선택 및 설계 조건")
            available_systems = sorted(exhaust_df["system_type"].dropna().unique().tolist())
            system_options = ["전체 배기 계통(계통별 개별 산정)"] + available_systems
            col1, col2, col3 = st.columns(3)
            with col1:
                selected_system = st.selectbox("검토 계통", system_options, key="exhaust_system_filter")
            with col2:
                diversity_pct = st.number_input(
                    "동시 운전율 (%)", min_value=1.0, max_value=100.0,
                    value=100.0, step=5.0,
                    help="동시에 운전할 것으로 보는 풍량 비율입니다. 계통별 운전 시나리오에 따라 입력하세요."
                )
            with col3:
                margin_pct = st.number_input(
                    "설계 여유율 (%)", min_value=0.0, max_value=50.0,
                    value=10.0, step=1.0,
                    help="동시 운전 적용 풍량에 추가하는 설계 여유율입니다."
                )

            if selected_system == "전체 배기 계통(계통별 개별 산정)":
                target_df = exhaust_df.copy()
            else:
                target_df = exhaust_df[exhaust_df["system_type"] == selected_system].copy()

            calc_df = calculate_airflow(target_df)
            calc_df["diversity_airflow"] = calc_df["operating_airflow"] * diversity_pct / 100.0
            calc_df["design_airflow"] = calc_df["diversity_airflow"] * (1.0 + margin_pct / 100.0)

            st.divider()
            st.subheader("② 배기 풍량 산정 결과")

            if selected_system == "전체 배기 계통(계통별 개별 산정)":
                st.info("전체 배기 풍량은 계통별 현황을 보기 위한 참고 합계입니다. 서로 다른 배기 계통을 하나의 공통 헤더로 합산하거나 혼합해도 된다는 의미가 아닙니다.")

            installed_total = float(calc_df["installed_airflow"].sum())
            operating_total = float(calc_df["operating_airflow"].sum())
            diversity_total = float(calc_df["diversity_airflow"].sum())
            design_total = float(calc_df["design_airflow"].sum())
            standby_total = int(calc_df["standby_qty"].sum())

            c1, c2, c3, c4 = st.columns(4)
            c1.metric("설치 풍량", f"{installed_total:,.1f} CMM")
            c2.metric("운전 풍량", f"{operating_total:,.1f} CMM")
            c3.metric("동시 운전 적용", f"{diversity_total:,.1f} CMM")
            c4.metric("최종 설계 풍량", f"{design_total:,.1f} CMM")

            u1, u2, u3 = st.columns(3)
            u1.metric("최종 설계 풍량", f"{design_total * 60:,.1f} CMH")
            u2.metric("최종 설계 풍량", f"{design_total / 60:,.3f} m³/s")
            u3.metric("대기 설비 수량", f"{standby_total:,} 대")

            st.info(
                "산정식\n\n"
                "동시 운전 적용 풍량 = 운전 풍량 × 동시 운전율\n\n"
                "최종 설계 풍량 = 동시 운전 적용 풍량 × (1 + 설계 여유율)"
            )

            st.divider()
            st.subheader("③ 배기 계통별 풍량")
            summary_df = get_system_summary(calc_df)
            if not summary_df.empty:
                summary_df["동시 운전 적용 풍량(CMM)"] = summary_df["운전풍량"] * diversity_pct / 100.0
                summary_df["최종 설계 풍량(CMM)"] = summary_df["동시 운전 적용 풍량(CMM)"] * (1.0 + margin_pct / 100.0)
                summary_df = summary_df.rename(columns={
                    "system_type": "배기 계통", "설비수량": "설치 수량", "운전수량": "운전 수량",
                    "대기수량": "대기 수량", "설치풍량": "설치 풍량(CMM)", "운전풍량": "운전 풍량(CMM)"
                })
                st.dataframe(summary_df, use_container_width=True, hide_index=True)

            st.divider()
            st.subheader("④ 설비별 상세 계산 결과")
            detail_df = calc_df[[
                "equipment_no", "equipment_name", "system_type", "airflow", "quantity",
                "operating_qty", "standby_qty", "installed_airflow", "operating_airflow",
                "diversity_airflow", "design_airflow"
            ]].copy()
            detail_df.columns = [
                "설비 번호", "설비명", "배기 계통", "단위 풍량(CMM)", "설치 수량",
                "운전 수량", "대기 수량", "설치 풍량(CMM)", "운전 풍량(CMM)",
                "동시 운전 적용(CMM)", "최종 설계 풍량(CMM)"
            ]
            st.dataframe(detail_df, use_container_width=True, hide_index=True)

            st.warning(
                "중요: 이 화면은 입력된 설비 풍량·운전 수량과 사용자가 지정한 동시 운전율·여유율로 산정한 개략 검토 결과입니다. "
                "산·알칼리·유기·장비 배기는 물질 특성, 배기 처리 방식, 안전 기준 및 공정 요구조건에 따라 계통 분리 여부를 검토해야 합니다. "
                "실제 헤더 설계 전에는 계통별 동시 운전 시나리오와 장비 제작사 자료를 확인하세요."
            )

# ============================================================
# 12. 공조 설계
# ============================================================
elif menu == "공조 설계":
    st.header("공조 설계")
    st.caption("등록된 OAC · AHU · MAU · FCU 설비를 기준으로 공조 설계 풍량을 검토합니다.")

    selected_project, projects = render_project_selector("설계 대상 프로젝트", key="hvac_project")

    if selected_project is not None:
        equipment_df = get_equipment(selected_project)
        hvac_df = equipment_df[equipment_df["category"] == "공조"].copy()

        if hvac_df.empty:
            st.warning("선택한 프로젝트에 등록된 공조 설비가 없습니다. '설비 데이터 관리'에서 공조 설비를 먼저 등록해 주세요.")
        else:
            st.subheader("① 설계 조건 입력")
            col1, col2, col3 = st.columns(3)
            with col1:
                system_options = ["전체 공조 계통"] + sorted(hvac_df["system_type"].dropna().unique().tolist())
                selected_system = st.selectbox("검토 계통", system_options, key="hvac_system_filter")
            with col2:
                diversity_pct = st.number_input(
                    "동시 운전율 (%)", min_value=1.0, max_value=100.0,
                    value=100.0, step=5.0, help="동시에 운전할 것으로 보는 풍량 비율입니다. 프로젝트 설계 기준에 따라 입력하세요."
                )
            with col3:
                margin_pct = st.number_input(
                    "설계 여유율 (%)", min_value=0.0, max_value=50.0,
                    value=10.0, step=1.0, help="동시 운전 적용 풍량에 추가할 설계 여유율입니다."
                )

            target_df = hvac_df if selected_system == "전체 공조 계통" else hvac_df[hvac_df["system_type"] == selected_system]
            calc_df = calculate_airflow(target_df)

            installed_airflow = float(calc_df["installed_airflow"].sum())
            operating_airflow = float(calc_df["operating_airflow"].sum())
            diversity_airflow = operating_airflow * diversity_pct / 100.0
            design_airflow = diversity_airflow * (1.0 + margin_pct / 100.0)

            st.divider()
            st.subheader("② 공조 설계 풍량 산정 결과")
            c1, c2, c3, c4 = st.columns(4)
            c1.metric("설치 풍량", f"{installed_airflow:,.1f} CMM")
            c2.metric("운전 풍량", f"{operating_airflow:,.1f} CMM")
            c3.metric("동시 운전 적용", f"{diversity_airflow:,.1f} CMM")
            c4.metric("최종 설계 풍량", f"{design_airflow:,.1f} CMM")

            unit_col1, unit_col2, unit_col3 = st.columns(3)
            unit_col1.metric("최종 설계 풍량", f"{design_airflow * 60:,.1f} CMH")
            unit_col2.metric("최종 설계 풍량", f"{design_airflow / 60:,.3f} m³/s")
            unit_col3.metric("대상 설비 수량", f"{int(target_df['quantity'].sum())} 대")

            st.info(
                "산정식\n\n"
                "동시 운전 적용 풍량 = 운전 풍량 × 동시 운전율\n\n"
                "최종 설계 풍량 = 동시 운전 적용 풍량 × (1 + 설계 여유율)"
            )

            st.divider()
            st.subheader("③ 공조 계통별 풍량")
            summary_df = get_system_summary(calc_df)
            if not summary_df.empty:
                summary_df["동시 운전 적용 풍량(CMM)"] = summary_df["운전풍량"] * diversity_pct / 100.0
                summary_df["최종 설계 풍량(CMM)"] = summary_df["동시 운전 적용 풍량(CMM)"] * (1.0 + margin_pct / 100.0)
                summary_df = summary_df.rename(columns={
                    "system_type": "공조 계통", "설비수량": "설치 수량", "운전수량": "운전 수량",
                    "대기수량": "대기 수량", "설치풍량": "설치 풍량(CMM)", "운전풍량": "운전 풍량(CMM)"
                })
                st.dataframe(summary_df, use_container_width=True, hide_index=True)

            st.divider()
            st.subheader("④ 설비별 상세 데이터")
            detail_df = calc_df[[
                "equipment_no", "equipment_name", "system_type", "airflow", "quantity",
                "operating_qty", "standby_qty", "installed_airflow", "operating_airflow"
            ]].copy()
            detail_df.columns = [
                "설비 번호", "설비명", "공조 계통", "단위 풍량(CMM)", "설치 수량",
                "운전 수량", "대기 수량", "설치 풍량(CMM)", "운전 풍량(CMM)"
            ]
            st.dataframe(detail_df, use_container_width=True, hide_index=True)

            st.warning(
                "주의: 이 화면의 동시 운전율과 설계 여유율은 사용자가 입력한 검토값입니다. "
                "실제 설계 확정 전에는 장비 운전 시나리오, 공정 조건, 외기량, 실내 압력 밸런스, "
                "관련 설계 기준 및 장비 제작사 자료를 별도로 확인해야 합니다."
            )

# ============================================================
# 13. 덕트 설계
# ============================================================
elif menu == "덕트 설계":
    st.header("덕트 설계")
    st.caption("Main Header 및 Branch의 덕트 단면적과 규격을 산정하고 실제 풍속을 검토합니다.")

    selected_project, projects = render_project_selector("설계 대상 프로젝트", key="duct_project")

    if selected_project is not None:
        equipment_df = get_equipment(selected_project)
        st.subheader("① 덕트 설계 조건")
        source_mode = st.radio(
            "설계 풍량 입력 방식",
            ["직접 입력", "등록 설비 계통에서 불러오기"],
            horizontal=True,
            key="duct_source_mode",
        )

        design_airflow_cmm = 0.0
        if source_mode == "등록 설비 계통에서 불러오기":
            category = st.selectbox("설비 구분", ["공조", "배기"], key="duct_category")
            source_df = equipment_df[equipment_df["category"] == category].copy()
            if source_df.empty:
                st.warning(f"선택한 프로젝트에 등록된 {category} 설비가 없습니다. 직접 입력을 선택하거나 설비를 먼저 등록해 주세요.")
            else:
                systems = sorted(source_df["system_type"].dropna().unique().tolist())
                selected_duct_system = st.selectbox("대상 계통", systems, key="duct_system")
                system_df = source_df[source_df["system_type"] == selected_duct_system]
                calc_df = calculate_airflow(system_df)
                diversity = st.number_input("동시 운전율 (%)", 1.0, 100.0, 100.0, 5.0, key="duct_diversity")
                margin = st.number_input("설계 여유율 (%)", 0.0, 50.0, 10.0, 1.0, key="duct_margin")
                operating = float(calc_df["operating_airflow"].sum())
                design_airflow_cmm = operating * diversity / 100.0 * (1.0 + margin / 100.0)
                st.metric("계통 산정 설계 풍량", f"{design_airflow_cmm:,.1f} CMM")
                st.caption("설비 운전 풍량에 동시 운전율과 설계 여유율을 적용한 값입니다. 실제 Header 설계 시 연결 관계와 동시 운전 시나리오를 별도로 확인하세요.")

        if source_mode == "직접 입력" or (source_mode == "등록 설비 계통에서 불러오기" and design_airflow_cmm > 0):
            if source_mode == "직접 입력":
                design_airflow_cmm = st.number_input("설계 풍량 (CMM)", min_value=0.0, value=100.0, step=10.0, key="duct_manual_airflow")

            c1, c2, c3 = st.columns(3)
            with c1:
                duct_position = st.selectbox("덕트 구분", ["Main Header", "Branch"], key="duct_position")
            with c2:
                duct_shape = st.selectbox("덕트 형식", ["원형 덕트", "사각 덕트"], key="duct_shape")
            with c3:
                target_velocity = st.number_input("목표 풍속 (m/s)", min_value=0.1, value=13.0, step=0.5, key="duct_target_velocity")

            st.divider()
            st.subheader("② 이론 규격 산정")
            airflow_m3s = design_airflow_cmm / 60.0
            required_area = airflow_m3s / target_velocity if target_velocity > 0 else 0.0
            st.latex(r"Q_{(m^3/s)} = \frac{Q_{(CMM)}}{60}, \quad A = \frac{Q}{V}")

            if design_airflow_cmm <= 0:
                st.error("설계 풍량은 0보다 커야 합니다.")
            elif duct_shape == "원형 덕트":
                import math
                theoretical_diameter = math.sqrt(4.0 * required_area / math.pi) * 1000.0
                st.metric("필요 단면적", f"{required_area:,.4f} m²")
                st.metric("이론 직경", f"Ø {theoretical_diameter:,.0f} mm")
                st.caption("이론 직경은 목표 풍속을 만족하는 계산값이며, 실제 적용 시 제작·시공 가능한 표준 규격을 선택해야 합니다.")

                standard_diameters = [100, 125, 150, 175, 200, 225, 250, 275, 300, 350, 400, 450, 500, 550, 600, 650, 700, 750, 800, 900, 1000, 1100, 1200, 1300, 1400, 1500]
                suggested = next((d for d in standard_diameters if d >= theoretical_diameter), standard_diameters[-1])
                selected_diameter = st.selectbox(
                    "검토할 실제 원형 덕트 직경 (mm)", standard_diameters,
                    index=standard_diameters.index(suggested), key="duct_round_actual",
                )
                actual_area = math.pi * (selected_diameter / 1000.0) ** 2 / 4.0
                actual_velocity = airflow_m3s / actual_area
                r1, r2, r3 = st.columns(3)
                r1.metric("선택 직경", f"Ø {selected_diameter:,} mm")
                r2.metric("실제 풍속", f"{actual_velocity:,.2f} m/s")
                r3.metric("목표 대비", f"{actual_velocity - target_velocity:+,.2f} m/s")
                if actual_velocity > target_velocity:
                    st.warning("선택한 규격의 실제 풍속이 목표 풍속보다 높습니다. 한 단계 큰 규격을 검토하세요.")
                else:
                    st.success("선택한 규격의 실제 풍속이 목표 풍속 이하입니다. 소음·압력손실·시공성을 함께 검토하세요.")
                result = pd.DataFrame([{
                    "덕트 구분": duct_position, "덕트 형식": duct_shape,
                    "설계 풍량(CMM)": design_airflow_cmm, "설계 풍량(m³/s)": airflow_m3s,
                    "목표 풍속(m/s)": target_velocity, "필요 단면적(m²)": required_area,
                    "이론 직경(mm)": theoretical_diameter, "선택 직경(mm)": selected_diameter,
                    "실제 풍속(m/s)": actual_velocity,
                }])
                st.dataframe(result, use_container_width=True, hide_index=True)

            else:
                import math
                aspect_ratio = st.number_input("사각 덕트 폭/높이 비율 (W/H)", min_value=1.0, max_value=5.0, value=2.0, step=0.1, key="duct_aspect_ratio")
                width_theory = math.sqrt(required_area * aspect_ratio) * 1000.0
                height_theory = math.sqrt(required_area / aspect_ratio) * 1000.0
                st.metric("필요 단면적", f"{required_area:,.4f} m²")
                a1, a2 = st.columns(2)
                a1.metric("이론 폭 W", f"{width_theory:,.0f} mm")
                a2.metric("이론 높이 H", f"{height_theory:,.0f} mm")
                st.caption("폭/높이 비율을 사용해 이론 치수를 산정합니다. 실제 치수는 현장 공간, 보강 및 제작 규격을 고려해 조정하세요.")
                b1, b2 = st.columns(2)
                with b1:
                    actual_width = st.number_input("검토할 실제 폭 W (mm)", min_value=1, value=max(100, int(round(width_theory / 50) * 50)), step=50, key="duct_rect_width")
                with b2:
                    actual_height = st.number_input("검토할 실제 높이 H (mm)", min_value=1, value=max(100, int(round(height_theory / 50) * 50)), step=50, key="duct_rect_height")
                actual_area = actual_width * actual_height / 1_000_000.0
                actual_velocity = airflow_m3s / actual_area
                r1, r2, r3 = st.columns(3)
                r1.metric("선택 단면", f"{actual_width:,} × {actual_height:,} mm")
                r2.metric("실제 풍속", f"{actual_velocity:,.2f} m/s")
                r3.metric("목표 대비", f"{actual_velocity - target_velocity:+,.2f} m/s")
                if actual_velocity > target_velocity:
                    st.warning("선택한 규격의 실제 풍속이 목표 풍속보다 높습니다. 폭 또는 높이를 키워 재검토하세요.")
                else:
                    st.success("선택한 규격의 실제 풍속이 목표 풍속 이하입니다. 압력손실·소음·시공성을 함께 검토하세요.")
                result = pd.DataFrame([{
                    "덕트 구분": duct_position, "덕트 형식": duct_shape,
                    "설계 풍량(CMM)": design_airflow_cmm, "설계 풍량(m³/s)": airflow_m3s,
                    "목표 풍속(m/s)": target_velocity, "필요 단면적(m²)": required_area,
                    "이론 폭(mm)": width_theory, "이론 높이(mm)": height_theory,
                    "선택 폭(mm)": actual_width, "선택 높이(mm)": actual_height,
                    "실제 풍속(m/s)": actual_velocity,
                }])
                st.dataframe(result, use_container_width=True, hide_index=True)

            st.divider()
            st.subheader("③ 계산 기준 및 실무 검토사항")
            st.info(
                "원형 덕트 직경: D = √(4A/π)\n\n"
                "사각 덕트 단면적: A = W × H (mm²를 m²로 환산)\n\n"
                "실제 풍속: V = Q/A\n\n"
                "CMM → m³/s 환산: CMM ÷ 60"
            )
            st.warning(
                "본 모듈은 입력 풍량과 목표 풍속에 따른 1차 단면 규격 산정 도구입니다. "
                "덕트 규격 확정 전에는 계통 분리, 분기 합류 위치, 동시 운전 조건, 정압 및 압력손실, "
                "소음, 진동, 재질·부식성, 보온·내화 및 현장 시공 공간을 추가 검토해야 합니다. "
                "표준 직경 목록은 계산 편의를 위한 선택 목록이며 프로젝트 시방 및 제작사 규격을 우선하세요."
            )

# ============================================================
# 14. 덕트 네트워크 구성
# ============================================================
elif menu == "덕트 네트워크":
    st.header("덕트 네트워크 구성")
    st.caption("프로젝트별 설비·분기점·팬·배출구를 연결하고 덕트 계통을 도식화합니다.")
    selected_project, projects = render_project_selector("네트워크 대상 프로젝트", key="network_project")

    if selected_project is not None:
        st.subheader("덕트 구간 데이터 등록")
        with st.form("duct_segment_form", clear_on_submit=True):
            s1,s2,s3=st.columns(3)
            seg_name=s1.text_input("덕트 구간명",placeholder="예: 산배기 Main Header-01")
            seg_system=s2.selectbox("계통",HVAC_TYPES+EXHAUST_TYPES,key="segment_system")
            seg_position=s3.selectbox("구분",["Main Header","Branch"])
            a,b,c=st.columns(3)
            seg_q=a.number_input("설계 풍량 (CMM)",min_value=0.1,value=100.0,step=10.0,key="segment_q")
            seg_shape=b.selectbox("형식",["원형","사각형"],key="segment_shape")
            seg_len=c.number_input("길이 (m)",min_value=0.0,value=10.0,step=1.0,key="segment_len")
            if seg_shape=="원형":
                seg_d=st.number_input("내경 (mm)",min_value=1,value=500,key="segment_d"); seg_w=0; seg_h=0
                seg_area=math.pi*(seg_d/1000)**2/4
                seg_dh=seg_d/1000
            else:
                x,y=st.columns(2); seg_w=x.number_input("폭 W (mm)",min_value=1,value=500,key="segment_w"); seg_h=y.number_input("높이 H (mm)",min_value=1,value=400,key="segment_h"); seg_d=0
                seg_area=seg_w*seg_h/1_000_000; seg_dh=2*(seg_w/1000)*(seg_h/1000)/((seg_w+seg_h)/1000)
            x,y,z=st.columns(3)
            seg_rough=x.number_input("절대 조도 (mm)",min_value=0.001,value=0.15,step=0.01)
            seg_f=y.number_input("마찰계수 f",min_value=0.001,max_value=0.2,value=0.02,step=0.001)
            seg_k=z.number_input("국부손실계수 ΣK",min_value=0.0,value=1.0,step=0.1)
            seg_memo=st.text_input("비고")
            save_seg=st.form_submit_button("덕트 구간 저장")
        if save_seg:
            q=seg_q/60; vel=q/seg_area
            conn=get_connection(); conn.execute("INSERT INTO duct_segments(project_id,segment_name,system_type,duct_position,airflow_cmm,shape,length_m,diameter_mm,width_mm,height_mm,velocity_ms,roughness_mm,friction_factor,local_k,density,memo,created_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",(selected_project,seg_name.strip() or "덕트구간",seg_system,seg_position,seg_q,seg_shape,seg_len,seg_d,seg_w,seg_h,vel,seg_rough,seg_f,seg_k,1.2,seg_memo,datetime.now().isoformat(timespec="seconds"))); conn.commit(); conn.close(); st.success(f"구간 저장 완료 · 실제 풍속 {vel:.2f} m/s"); st.rerun()
        conn=get_connection(); seg_view=pd.read_sql_query("SELECT * FROM duct_segments WHERE project_id=? ORDER BY id DESC",conn,params=(selected_project,)); conn.close()
        if not seg_view.empty:
            st.dataframe(seg_view[["segment_name","system_type","duct_position","airflow_cmm","shape","length_m","diameter_mm","width_mm","height_mm","velocity_ms"]].rename(columns={"segment_name":"구간명","system_type":"계통","duct_position":"구분","airflow_cmm":"풍량(CMM)","shape":"형식","length_m":"길이(m)","diameter_mm":"직경(mm)","width_mm":"폭(mm)","height_mm":"높이(mm)","velocity_ms":"실제 풍속(m/s)"}),use_container_width=True,hide_index=True)
        conn = get_connection()
        nodes = pd.read_sql_query(
            "SELECT * FROM duct_nodes WHERE project_id = ? ORDER BY id", conn, params=(selected_project,)
        )
        links = pd.read_sql_query(
            "SELECT * FROM duct_connections WHERE project_id = ? ORDER BY id", conn, params=(selected_project,)
        )
        conn.close()

        st.subheader("① 네트워크 노드 등록")
        with st.form("network_node_form", clear_on_submit=True):
            n1, n2 = st.columns(2)
            with n1:
                node_name = st.text_input("노드명", placeholder="예: OAC-01 / Main Header-01")
                node_type = st.selectbox("노드 유형", ["설비", "분기점", "팬", "배출구"])
            with n2:
                node_system = st.selectbox("계통", HVAC_TYPES + EXHAUST_TYPES, index=0)
                node_airflow = st.number_input("기준 풍량 (CMM)", min_value=0.0, value=0.0, step=100.0)
            node_memo = st.text_input("비고", placeholder="선택 입력")
            add_node_submit = st.form_submit_button("노드 등록", use_container_width=True)
        if add_node_submit:
            if not node_name.strip():
                st.error("노드명을 입력해 주세요.")
            else:
                conn = get_connection()
                conn.execute(
                    "INSERT INTO duct_nodes (project_id, node_name, node_type, system_type, design_airflow, memo) VALUES (?, ?, ?, ?, ?, ?)",
                    (selected_project, node_name.strip(), node_type, node_system, node_airflow, node_memo.strip()),
                )
                conn.commit(); conn.close()
                st.success("노드가 등록되었습니다.")
                st.rerun()

        # Refresh after node registration
        conn = get_connection()
        nodes = pd.read_sql_query("SELECT * FROM duct_nodes WHERE project_id = ? ORDER BY id", conn, params=(selected_project,))
        links = pd.read_sql_query("SELECT * FROM duct_connections WHERE project_id = ? ORDER BY id", conn, params=(selected_project,))
        conn.close()

        st.divider()
        st.subheader("② 노드 간 덕트 연결")
        if len(nodes) < 2:
            st.info("덕트를 연결하려면 먼저 노드를 2개 이상 등록해 주세요.")
        else:
            node_options = {f'{r.node_name} (ID:{r.id})': int(r.id) for r in nodes.itertuples()}
            with st.form("network_link_form", clear_on_submit=True):
                c1, c2 = st.columns(2)
                with c1:
                    from_label = st.selectbox("시작 노드", list(node_options.keys()), key="network_from")
                with c2:
                    to_label = st.selectbox("도착 노드", list(node_options.keys()), index=1, key="network_to")
                c3, c4 = st.columns(2)
                with c3:
                    link_airflow = st.number_input("연결 덕트 풍량 (CMM)", min_value=0.1, value=100.0, step=10.0)
                    link_shape = st.selectbox("덕트 형식", ["원형", "사각형", "미정"])
                with c4:
                    link_size = st.text_input("덕트 규격", placeholder="예: Ø800 mm 또는 800×500 mm")
                    link_memo = st.text_input("연결 비고")
                add_link_submit = st.form_submit_button("덕트 연결 등록", use_container_width=True)
            if add_link_submit:
                from_id, to_id = node_options[from_label], node_options[to_label]
                from_row = nodes[nodes["id"] == from_id].iloc[0]
                to_row = nodes[nodes["id"] == to_id].iloc[0]
                if from_id == to_id:
                    st.error("시작 노드와 도착 노드는 서로 달라야 합니다.")
                elif from_row["system_type"] != to_row["system_type"]:
                    st.error("서로 다른 계통은 직접 연결할 수 없습니다. 계통을 분리해 등록해 주세요.")
                else:
                    conn = get_connection()
                    conn.execute(
                        "INSERT INTO duct_connections (project_id, from_node_id, to_node_id, airflow, duct_shape, duct_size, memo) VALUES (?, ?, ?, ?, ?, ?, ?)",
                        (selected_project, from_id, to_id, link_airflow, link_shape, link_size.strip(), link_memo.strip()),
                    )
                    conn.commit(); conn.close()
                    st.success("덕트 연결이 등록되었습니다.")
                    st.rerun()

        conn = get_connection()
        nodes = pd.read_sql_query("SELECT * FROM duct_nodes WHERE project_id = ? ORDER BY id", conn, params=(selected_project,))
        links = pd.read_sql_query("SELECT * FROM duct_connections WHERE project_id = ? ORDER BY id", conn, params=(selected_project,))
        conn.close()

        st.divider()
        st.subheader("③ 네트워크 구성도")
        if nodes.empty:
            st.info("등록된 노드가 없습니다.")
        else:
            import math
            import plotly.graph_objects as go
            count = len(nodes)
            positions = {}
            for idx, row in enumerate(nodes.itertuples()):
                angle = 2 * math.pi * idx / max(count, 1) - math.pi / 2
                positions[int(row.id)] = (math.cos(angle), math.sin(angle))
            fig = go.Figure()
            for link in links.itertuples():
                x1, y1 = positions[int(link.from_node_id)]
                x2, y2 = positions[int(link.to_node_id)]
                fig.add_trace(go.Scatter(x=[x1, x2], y=[y1, y2], mode="lines", line=dict(width=2), hoverinfo="text", text=[f"{link.airflow:,.1f} CMM", f"{link.airflow:,.1f} CMM"], showlegend=False))
                fig.add_annotation(x=(x1+x2)/2, y=(y1+y2)/2, text=f"{link.airflow:,.0f} CMM", showarrow=False, yshift=12, font=dict(size=10))
            node_x = [positions[int(r.id)][0] for r in nodes.itertuples()]
            node_y = [positions[int(r.id)][1] for r in nodes.itertuples()]
            node_text = [f"{r.node_name}<br>{r.node_type}<br>{r.system_type}" for r in nodes.itertuples()]
            fig.add_trace(go.Scatter(x=node_x, y=node_y, mode="markers+text", text=node_text, textposition="bottom center", marker=dict(size=24, symbol="circle"), hoverinfo="text", hovertext=node_text, showlegend=False))
            fig.update_layout(height=520, margin=dict(l=20, r=20, t=20, b=20), xaxis=dict(visible=False), yaxis=dict(visible=False, scaleanchor="x", scaleratio=1), showlegend=False)
            st.plotly_chart(fig, use_container_width=True)

        st.divider()
        st.subheader("④ 등록 데이터 및 기본 검토")
        if not nodes.empty:
            st.dataframe(nodes[["id", "node_name", "node_type", "system_type", "design_airflow", "memo"]].rename(columns={"id":"ID", "node_name":"노드명", "node_type":"유형", "system_type":"계통", "design_airflow":"기준 풍량(CMM)", "memo":"비고"}), use_container_width=True, hide_index=True)
        if not links.empty:
            link_view = links.merge(nodes[["id", "node_name"]], left_on="from_node_id", right_on="id").rename(columns={"node_name":"시작 노드"})
            link_view = link_view.merge(nodes[["id", "node_name"]], left_on="to_node_id", right_on="id").rename(columns={"node_name":"도착 노드"})
            st.dataframe(link_view[["id_x", "시작 노드", "도착 노드", "airflow", "duct_shape", "duct_size"]].rename(columns={"id_x":"연결 ID", "airflow":"풍량(CMM)", "duct_shape":"형식", "duct_size":"규격"}), use_container_width=True, hide_index=True)
            if len(links) < len(nodes) - 1:
                st.warning("현재 연결 수가 노드 수보다 적습니다. 모든 노드가 하나의 네트워크로 연결되지 않았을 수 있습니다.")
            if links["airflow"].isna().any() or (links["airflow"] <= 0).any():
                st.error("풍량이 누락되었거나 0 이하인 연결이 있습니다.")
        else:
            st.info("아직 등록된 덕트 연결이 없습니다.")

        if not nodes.empty:
            st.caption("노드 삭제 시 해당 노드에 연결된 덕트 연결도 함께 삭제됩니다.")
            delete_label = st.selectbox("삭제할 노드", [f'{r.node_name} (ID:{r.id})' for r in nodes.itertuples()], key="network_delete_node")
            if st.button("선택 노드 및 연결 삭제", type="secondary"):
                delete_id = int(delete_label.rsplit("ID:", 1)[1].rstrip(")"))
                conn = get_connection()
                conn.execute("DELETE FROM duct_connections WHERE project_id = ? AND (from_node_id = ? OR to_node_id = ?)", (selected_project, delete_id, delete_id))
                conn.execute("DELETE FROM duct_nodes WHERE project_id = ? AND id = ?", (selected_project, delete_id))
                conn.commit(); conn.close()
                st.success("노드와 연결 데이터가 삭제되었습니다.")
                st.rerun()

# ============================================================
# 15. 압력손실 및 팬 계산
# ============================================================
elif menu == "압력손실·팬 계산":
    st.header("압력손실 및 팬 계산")
    st.caption("덕트 직관 마찰손실과 국부손실을 계산하고 팬 공기동력을 개략 산정합니다.")
    selected_project, projects = render_project_selector("대상 프로젝트", key="loss_project")
    if selected_project is not None:
        st.subheader("계산 조건")
        c1, c2, c3 = st.columns(3)
        with c1:
            q_cmm = st.number_input("풍량 (CMM)", min_value=0.1, value=100.0, step=10.0)
            length_m = st.number_input("덕트 길이 (m)", min_value=0.0, value=20.0, step=1.0)
            density = st.number_input("공기 밀도 (kg/m³)", min_value=0.1, value=1.2, step=0.05)
        with c2:
            shape = st.selectbox("덕트 형식", ["원형", "사각형"])
            if shape == "원형":
                diameter_mm = st.number_input("내경 (mm)", min_value=1, value=800, step=50)
                width_mm, height_mm = 0, 0
                area = math.pi * (diameter_mm/1000)**2/4
                hydraulic_d = diameter_mm/1000
            else:
                width_mm = st.number_input("폭 W (mm)", min_value=1, value=800, step=50)
                height_mm = st.number_input("높이 H (mm)", min_value=1, value=500, step=50)
                diameter_mm = 0
                area = width_mm*height_mm/1_000_000
                hydraulic_d = 2*(width_mm/1000)*(height_mm/1000)/((width_mm+height_mm)/1000)
        with c3:
            friction_factor = st.number_input("마찰계수 f", min_value=0.001, max_value=0.2, value=0.02, step=0.001, format="%.3f")
            local_k = st.number_input("국부손실계수 합계 ΣK", min_value=0.0, value=2.0, step=0.1)
            efficiency = st.number_input("팬 효율 (%)", min_value=1.0, max_value=100.0, value=65.0, step=1.0)
        if st.button("압력손실 계산", type="primary"):
            q = q_cmm/60
            velocity = q/area
            dynamic_p = density*velocity**2/2
            straight = friction_factor*(length_m/hydraulic_d)*dynamic_p if hydraulic_d > 0 else 0
            local = local_k*dynamic_p
            total = straight+local
            air_kw = q*total/1000
            shaft_kw = air_kw/(efficiency/100)
            st.session_state["loss_result"] = {"풍량(CMM)":q_cmm,"풍속(m/s)":velocity,"동압(Pa)":dynamic_p,"직관손실(Pa)":straight,"국부손실(Pa)":local,"총 압력손실(Pa)":total,"공기동력(kW)":air_kw,"필요 축동력 개략(kW)":shaft_kw}
            conn=get_connection()
            conn.execute("INSERT INTO calculation_runs(project_id,run_type,run_name,input_json,result_json,created_at) VALUES(?,?,?,?,?,?)",(selected_project,"압력손실","덕트 압력손실 계산",str({"풍량":q_cmm,"길이":length_m,"면적":area,"Dh":hydraulic_d,"f":friction_factor,"K":local_k}),str(st.session_state["loss_result"]),datetime.now().isoformat(timespec="seconds")))
            conn.commit(); conn.close()
        result=st.session_state.get("loss_result")
        if result:
            st.subheader("계산 결과")
            cols=st.columns(4)
            for col,(label,value) in zip(cols,list(result.items())[:4]): col.metric(label,f"{value:,.2f}")
            cols=st.columns(4)
            for col,(label,value) in zip(cols,list(result.items())[4:]): col.metric(label,f"{value:,.2f}")
            st.warning("개략 계산입니다. 실제 팬 선정에는 전체 계통의 가장 불리한 경로, 필터·코일·댐퍼·후드·스크러버 등의 장치 손실, 누설, 운전점 및 팬 성능곡선을 반영해야 합니다.")
        st.markdown("**사용식**\n\n- 동압: Pv = ρV²/2\n- 직관손실: ΔPf = f(L/Dh)Pv\n- 국부손실: ΔPl = ΣK·Pv\n- 공기동력: P = QΔP/1000 (kW)\n- 축동력 개략: 공기동력 / 팬 효율")

# ============================================================
# 16. 설계 검토 및 기준 관리
# ============================================================
elif menu == "설계 검토":
    st.header("설계 검토")
    st.caption("프로젝트별 검토 기준을 직접 등록하고 설비·덕트 입력값을 기준과 비교합니다.")
    selected_project, projects = render_project_selector("검토 대상 프로젝트", key="review_project")
    if selected_project is not None:
        conn=get_connection()
        criteria=pd.read_sql_query("SELECT * FROM design_criteria WHERE project_id=? ORDER BY id",conn,params=(selected_project,))
        conn.close()
        with st.expander("프로젝트 설계 기준 등록", expanded=True):
            with st.form("criteria_form",clear_on_submit=True):
                a,b,c=st.columns(3)
                name=a.text_input("기준 항목",placeholder="예: Main Header 최대 풍속")
                value=b.number_input("기준값",min_value=0.0,value=13.0,step=0.5)
                unit=c.text_input("단위",value="m/s")
                cat=st.selectbox("적용 분류",["덕트 풍속","압력손실","설비 풍량","기타"])
                memo=st.text_input("기준 출처 / 비고",placeholder="예: 프로젝트 설계기준서 Rev.0, 페이지")
                save=st.form_submit_button("기준 저장")
            if save:
                if not name.strip(): st.error("기준 항목명을 입력하세요.")
                else:
                    conn=get_connection(); conn.execute("INSERT INTO design_criteria(project_id,criterion_name,criterion_value,unit,category,memo) VALUES(?,?,?,?,?,?)",(selected_project,name.strip(),value,unit,cat,memo)); conn.commit(); conn.close(); st.success("기준이 저장되었습니다."); st.rerun()
        if not criteria.empty:
            st.subheader("등록된 기준")
            st.dataframe(criteria[["criterion_name","criterion_value","unit","category","memo"]].rename(columns={"criterion_name":"기준 항목","criterion_value":"기준값","unit":"단위","category":"분류","memo":"출처·비고"}),use_container_width=True,hide_index=True)
            del_id=st.selectbox("삭제할 기준",criteria.id.tolist(),format_func=lambda x:criteria.loc[criteria.id==x,"criterion_name"].iloc[0])
            if st.button("선택 기준 삭제"):
                conn=get_connection(); conn.execute("DELETE FROM design_criteria WHERE id=? AND project_id=?",(del_id,selected_project)); conn.commit(); conn.close(); st.rerun()
        st.divider(); st.subheader("자동 검토")
        eq=get_equipment(selected_project)
        if eq.empty: st.info("설비를 등록하면 설비 입력값 검토가 가능합니다.")
        else:
            checks=[]
            for r in eq.itertuples():
                if r.quantity < 1 or r.operating_qty < 0 or r.operating_qty > r.quantity or r.airflow <= 0:
                    checks.append([r.equipment_no,"설비 입력값","FAIL","수량 또는 풍량 입력값 확인"])
                else: checks.append([r.equipment_no,"설비 입력값","PASS","수량 및 풍량 입력 범위 정상"])
            seg=pd.read_sql_query("SELECT * FROM duct_segments WHERE project_id=?",get_connection(),params=(selected_project,))
            velocity_criteria=criteria[criteria.category=="덕트 풍속"] if not criteria.empty else pd.DataFrame()
            if seg.empty:
                checks.append(["덕트","덕트 규격 검토","NOT CONFIGURED","덕트 구간 데이터가 등록되지 않았습니다."])
            else:
                for r in seg.itertuples():
                    lim=float(velocity_criteria.criterion_value.min()) if not velocity_criteria.empty else None
                    status="NOT CONFIGURED" if lim is None else ("PASS" if r.velocity_ms<=lim else "FAIL")
                    note="풍속 기준 미등록" if lim is None else f"실제 풍속 {r.velocity_ms:.2f} / 기준 {lim:.2f} m/s"
                    checks.append([r.segment_name,"덕트 풍속",status,note])
            check_df=pd.DataFrame(checks,columns=["대상","검토 항목","판정","검토 내용"])
            st.dataframe(check_df,use_container_width=True,hide_index=True)
            counts=check_df["판정"].value_counts()
            a,b,c,d=st.columns(4)
            for col,status in zip([a,b,c,d],["PASS","WARNING","FAIL","NOT CONFIGURED"]): col.metric(status,int(counts.get(status,0)))
            st.caption("현재 자동 검토는 등록 데이터의 기본 유효성 및 사용자가 등록한 풍속 기준 비교를 수행합니다. 기준이 없는 항목은 적합으로 간주하지 않습니다.")

# ============================================================
# 17. 보고서 출력
# ============================================================
elif menu == "보고서 출력":
    st.header("보고서 출력")
    st.caption("프로젝트별 설비·덕트·계산 기록을 Excel 또는 PDF로 내보냅니다.")
    selected_project, projects = render_project_selector("보고서 대상 프로젝트", key="report_project")
    if selected_project is not None:
        project=projects[projects.id==selected_project].iloc[0]
        equipment=get_equipment(selected_project)
        conn=get_connection()
        nodes=pd.read_sql_query("SELECT * FROM duct_nodes WHERE project_id=?",conn,params=(selected_project,))
        links=pd.read_sql_query("SELECT * FROM duct_connections WHERE project_id=?",conn,params=(selected_project,))
        segments=pd.read_sql_query("SELECT * FROM duct_segments WHERE project_id=?",conn,params=(selected_project,))
        criteria=pd.read_sql_query("SELECT * FROM design_criteria WHERE project_id=?",conn,params=(selected_project,))
        runs=pd.read_sql_query("SELECT * FROM calculation_runs WHERE project_id=? ORDER BY id DESC",conn,params=(selected_project,))
        conn.close()
        st.write(f"**{project.project_no} - {project.project_name}**")
        st.metric("등록 설비",f"{len(equipment)}종")
        if st.button("Excel 보고서 생성",type="primary"):
            from openpyxl.styles import Font, PatternFill, Border, Side, Alignment
            from openpyxl.utils import get_column_letter
            from openpyxl.formatting.rule import FormulaRule
            from openpyxl.worksheet.table import Table, TableStyleInfo

            output = io.BytesIO()
            airflow_df = calculate_airflow(equipment)
            system_summary = get_system_summary(airflow_df) if not airflow_df.empty else pd.DataFrame()

            # 엑셀에 표시할 한글 열 제목
            column_labels = {
                "id":"ID", "project_id":"프로젝트 ID", "project_no":"프로젝트 번호",
                "project_name":"프로젝트명", "site_name":"현장명", "manager":"담당자",
                "design_type":"설계 유형", "start_date":"시작일", "created_at":"등록일시",
                "equipment_no":"설비번호", "equipment_name":"설비명", "category":"분류",
                "system_type":"계통", "airflow":"단위 풍량 (CMM)", "quantity":"설치 수량",
                "operating_qty":"운전 수량", "operation_status":"운전 상태", "memo":"비고",
                "installed_airflow":"설치 풍량 (CMM)", "operating_airflow":"운전 풍량 (CMM)",
                "standby_qty":"대기 수량", "node_name":"노드명", "node_type":"노드 유형",
                "duct_type":"덕트 유형", "from_node":"시작 노드", "to_node":"도착 노드",
                "segment_name":"덕트 구간명", "shape":"형상", "width_mm":"폭 (mm)",
                "height_mm":"높이 (mm)", "diameter_mm":"직경 (mm)", "length_m":"길이 (m)",
                "flow_cmm":"풍량 (CMM)", "velocity_ms":"풍속 (m/s)", "area_m2":"단면적 (m²)",
                "pressure_loss_pa":"압력손실 (Pa)", "criterion_name":"기준 항목",
                "criterion_value":"기준값", "unit":"단위", "category":"분류",
                "created_at":"등록일시", "run_name":"계산명", "run_type":"계산 유형",
                "status":"상태", "result_summary":"결과 요약"
            }

            # 요약 시트용 프로젝트·데이터 현황
            with pd.ExcelWriter(output, engine="openpyxl") as writer:
                summary_rows = [
                    ["프로젝트 번호", project.get("project_no", "")],
                    ["프로젝트명", project.get("project_name", "")],
                    ["현장명", project.get("site_name", "")],
                    ["담당자", project.get("manager", "")],
                    ["설계 유형", project.get("design_type", "")],
                    ["보고서 생성일", datetime.now().strftime("%Y-%m-%d %H:%M")],
                    ["등록 설비 종류", int(len(equipment))],
                    ["설치 수량 합계", int(equipment["quantity"].sum()) if not equipment.empty else 0],
                    ["운전 수량 합계", int(equipment["operating_qty"].sum()) if not equipment.empty else 0],
                    ["네트워크 노드", int(len(nodes))],
                    ["덕트 연결", int(len(links))],
                    ["덕트 구간", int(len(segments))],
                    ["등록 설계 기준", int(len(criteria))],
                    ["계산 이력", int(len(runs))],
                ]
                pd.DataFrame(summary_rows, columns=["항목", "내용"]).to_excel(
                    writer, index=False, sheet_name="프로젝트 요약", startrow=3
                )

                export_frames = [
                    (equipment, "설비 목록"),
                    (airflow_df, "풍량 계산"),
                    (system_summary, "계통별 풍량"),
                    (nodes, "네트워크 노드"),
                    (links, "덕트 연결"),
                    (segments, "덕트 구간"),
                    (criteria, "설계 기준"),
                    (runs, "계산 이력"),
                ]
                for frame, sheet_name in export_frames:
                    export_df = frame.rename(columns=column_labels)
                    export_df.to_excel(writer, index=False, sheet_name=sheet_name, startrow=3)

                # 전체 시트에 통일된 보고서 스타일 적용
                navy = "17365D"
                blue = "1F5B91"
                cyan = "2CA6BE"
                pale = "EAF2F8"
                stripe = "F5F8FB"
                white = "FFFFFF"
                gray = "64748B"
                thin_blue = Side(style="thin", color="D7E2EA")

                for sheet_index, ws in enumerate(writer.book.worksheets, start=1):
                    ws.sheet_view.showGridLines = False
                    ws.freeze_panes = "A5"
                    ws.sheet_properties.pageSetUpPr.fitToPage = True
                    ws.page_setup.fitToWidth = 1
                    ws.page_setup.fitToHeight = 0
                    ws.page_setup.orientation = "landscape"
                    ws.page_setup.paperSize = ws.PAPERSIZE_A4
                    ws.page_margins.left = 0.25
                    ws.page_margins.right = 0.25
                    ws.page_margins.top = 0.5
                    ws.page_margins.bottom = 0.5

                    if ws.title == "프로젝트 요약":
                        ws.merge_cells("A1:B1")
                        ws["A1"] = "FAB ENGINEERING ASSISTANT"
                        ws["A1"].font = Font(name="맑은 고딕", size=16, bold=True, color=white)
                        ws["A1"].fill = PatternFill("solid", fgColor=navy)
                        ws["A1"].alignment = Alignment(vertical="center")
                        ws.row_dimensions[1].height = 32
                        ws.merge_cells("A2:B2")
                        ws["A2"] = "프로젝트 설계 데이터 요약 보고서"
                        ws["A2"].font = Font(name="맑은 고딕", size=11, color=gray, italic=True)
                        ws.row_dimensions[2].height = 23
                        header_row = 4
                        for cell in ws[header_row]:
                            cell.fill = PatternFill("solid", fgColor=blue)
                            cell.font = Font(name="맑은 고딕", bold=True, color=white)
                            cell.alignment = Alignment(horizontal="center", vertical="center")
                        for row in ws.iter_rows(min_row=5):
                            for cell in row:
                                cell.font = Font(name="맑은 고딕", size=10, color="263238")
                                cell.fill = PatternFill("solid", fgColor=stripe if cell.row % 2 else white)
                                cell.border = Border(bottom=thin_blue)
                                cell.alignment = Alignment(vertical="center", wrap_text=True)
                        ws.column_dimensions["A"].width = 25
                        ws.column_dimensions["B"].width = 48
                        ws.auto_filter.ref = f"A4:B{ws.max_row}"
                    else:
                        ws.merge_cells(start_row=1, start_column=1, end_row=1, end_column=max(1, ws.max_column))
                        ws.cell(1, 1, f"FAB ENGINEERING ASSISTANT  |  {ws.title}")
                        title_cell = ws.cell(1, 1)
                        title_cell.font = Font(name="맑은 고딕", size=15, bold=True, color=white)
                        title_cell.fill = PatternFill("solid", fgColor=navy)
                        title_cell.alignment = Alignment(vertical="center")
                        ws.row_dimensions[1].height = 30
                        ws.merge_cells(start_row=2, start_column=1, end_row=2, end_column=max(1, ws.max_column))
                        ws.cell(2, 1, f"프로젝트: {project.get('project_no', '')} / {project.get('project_name', '')}    |    생성일: {datetime.now():%Y-%m-%d}")
                        ws.cell(2, 1).font = Font(name="맑은 고딕", size=9, color=gray)
                        ws.row_dimensions[2].height = 22
                        header_row = 4
                        for cell in ws[header_row]:
                            cell.fill = PatternFill("solid", fgColor=blue)
                            cell.font = Font(name="맑은 고딕", bold=True, color=white, size=10)
                            cell.alignment = Alignment(horizontal="center", vertical="center", wrap_text=True)
                            cell.border = Border(bottom=Side(style="medium", color=cyan))
                        ws.row_dimensions[header_row].height = 30
                        for row in ws.iter_rows(min_row=5):
                            for cell in row:
                                cell.font = Font(name="맑은 고딕", size=9, color="263238")
                                cell.fill = PatternFill("solid", fgColor=stripe if cell.row % 2 else white)
                                cell.border = Border(bottom=thin_blue)
                                cell.alignment = Alignment(vertical="center", wrap_text=True)
                                if isinstance(cell.value, (int, float)):
                                    cell.alignment = Alignment(horizontal="right", vertical="center")
                        # 열 너비 자동 조정(너무 넓어지는 것을 방지)
                        for col_idx in range(1, ws.max_column + 1):
                            letter = get_column_letter(col_idx)
                            values = [str(ws.cell(r, col_idx).value or "") for r in range(4, min(ws.max_row, 80) + 1)]
                            width = max([len(v) for v in values] + [10]) + 3
                            ws.column_dimensions[letter].width = min(max(width, 13), 32)
                        if ws.max_column and ws.max_row >= 4:
                            ws.auto_filter.ref = f"A4:{get_column_letter(ws.max_column)}{ws.max_row}"
                        # 표 형태의 줄무늬와 필터는 빈 시트에서는 생략
                        if ws.max_row >= 5 and ws.max_column >= 1:
                            ref = f"A4:{get_column_letter(ws.max_column)}{ws.max_row}"
                            tab = Table(displayName=f"FABTable{sheet_index}", ref=ref)
                            tab.tableStyleInfo = TableStyleInfo(name="TableStyleMedium2", showFirstColumn=False, showLastColumn=False, showRowStripes=True, showColumnStripes=False)
                            try:
                                ws.add_table(tab)
                            except ValueError:
                                pass

                        # 숫자 열 표시 형식
                        for col_idx in range(1, ws.max_column + 1):
                            heading = str(ws.cell(4, col_idx).value or "")
                            if any(k in heading for k in ["풍량", "단면적", "풍속", "압력손실", "기준값", "직경", "폭", "높이", "길이"]):
                                for row_idx in range(5, ws.max_row + 1):
                                    ws.cell(row_idx, col_idx).number_format = '#,##0.00;[Red]-#,##0.00;–'

                        # 검토 판정이 포함된 열은 상태별 색상 강조
                        for col_idx in range(1, ws.max_column + 1):
                            if str(ws.cell(4, col_idx).value or "") in ["판정", "상태"]:
                                for row_idx in range(5, ws.max_row + 1):
                                    cell = ws.cell(row_idx, col_idx)
                                    status = str(cell.value or "").upper()
                                    fills = {"PASS":"E2F0D9", "WARNING":"FFF2CC", "FAIL":"FCE4D6",
                                             "NOT CONFIGURED":"E7E6E6", "CALCULATION ERROR":"F4CCCC"}
                                    if status in fills:
                                        cell.fill = PatternFill("solid", fgColor=fills[status])
                                        cell.font = Font(name="맑은 고딕", bold=True, color=navy)
                                        cell.alignment = Alignment(horizontal="center", vertical="center")

            # Excel 파일 생성 완료 후 다운로드 버튼 표시
            excel_data = output.getvalue()
            st.success("Excel 보고서가 생성되었습니다.")
            st.download_button(
                label="Excel 파일 다운로드",
                data=excel_data,
                file_name=f"{project.get('project_no', 'FAB')}_FAB_설계보고서.xlsx",
                mime="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
                key="download_excel_report"
            )

        st.subheader("PDF 보고서")
        st.info("PDF 출력은 ReportLab 설치 시 활성화됩니다. 한글 글꼴 환경에 따라 별도 폰트 설정이 필요할 수 있습니다.")
        if st.button("PDF 보고서 생성"):
            try:
                from reportlab.lib.pagesizes import A4
                from reportlab.platypus import SimpleDocTemplate,Paragraph,Spacer,Table,TableStyle
                from reportlab.lib import colors
                from reportlab.lib.styles import getSampleStyleSheet
                from reportlab.pdfbase import pdfmetrics
                from reportlab.pdfbase.ttfonts import TTFont
                font_candidates=[r"C:\Windows\Fonts\malgun.ttf",r"C:\Windows\Fonts\gulim.ttc"]
                font_path=next((x for x in font_candidates if os.path.exists(x)),None)
                if not font_path: raise RuntimeError("Windows 한글 폰트(맑은 고딕)를 찾지 못했습니다. Excel 보고서를 이용하거나 PDF 폰트를 설치하세요.")
                pdfmetrics.registerFont(TTFont("Korean",font_path))
                buff=io.BytesIO(); doc=SimpleDocTemplate(buff,pagesize=A4)
                styles=getSampleStyleSheet(); styles["Title"].fontName="Korean"; styles["Normal"].fontName="Korean"
                story=[Paragraph("FAB 설비 통합 설계 보고서",styles["Title"]),Spacer(1,12),Paragraph(f"프로젝트: {project.project_no} - {project.project_name}",styles["Normal"]),Spacer(1,12)]
                rows=[["설비번호","설비명","구분","계통","풍량 CMM","설치","운전"]]
                for r in equipment.itertuples(): rows.append([str(r.equipment_no),str(r.equipment_name),str(r.category),str(r.system_type),f"{r.airflow:,.1f}",str(r.quantity),str(r.operating_qty)])
                tbl=Table(rows,repeatRows=1); tbl.setStyle(TableStyle([("FONTNAME",(0,0),(-1,-1),"Korean"),("BACKGROUND",(0,0),(-1,0),colors.lightgrey),("GRID",(0,0),(-1,-1),0.4,colors.grey),("FONTSIZE",(0,0),(-1,-1),8)])); story.extend([tbl,Spacer(1,12),Paragraph(f"덕트 노드 {len(nodes)}개 / 연결 {len(links)}개 / 덕트 구간 {len(segments)}개",styles["Normal"]),Paragraph(f"설계 기준 등록 {len(criteria)}건 / 계산 이력 {len(runs)}건",styles["Normal"])]); doc.build(story)
                st.download_button("PDF 파일 다운로드",data=buff.getvalue(),file_name=f"{project.project_no}_FAB_설계보고서.pdf",mime="application/pdf")
            except Exception as e: st.error(f"PDF 생성 실패: {e}")
        st.caption("보고서는 저장된 입력 데이터 및 계산 이력을 정리합니다. 도면, 공정 조건, 제조사 성능곡선 및 외부 기준서 검토를 대체하지 않습니다.")

st.divider()
st.caption("FAB 설비 통합 설계 프로그램 | 통합 개발 버전 2.0 | 설계 보조용·최종 설계 검증 별도 필요")
