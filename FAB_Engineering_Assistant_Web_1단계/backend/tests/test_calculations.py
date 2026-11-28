from app.services.calculations import airflow_summary, design_airflow, duct_sizing, pressure_loss

def test_airflow_preserves_installed_operating_standby():
    r = airflow_summary([{"airflow_cmm":4000,"quantity":6,"operating_qty":4}])
    assert r["installed_airflow_cmm"] == 24000
    assert r["operating_airflow_cmm"] == 16000
    assert r["standby_quantity"] == 2

def test_design_airflow():
    r = design_airflow(1000, 80, 10)
    assert r["design_airflow_cmm"] == 880

def test_duct_round_area():
    r = duct_sizing(100, 10, "round")
    assert r["theoretical_diameter_mm"] > 0
    assert r["actual_velocity_ms"] > 0

def test_pressure_loss_positive():
    r = pressure_loss(100,20,1.2,"round",0.02,2,65,diameter_mm=800)
    assert r["total_pressure_loss_pa"] > 0
