from fastapi import APIRouter, HTTPException
from app.services.calculations import airflow_summary, design_airflow, duct_sizing, pressure_loss
from app.schemas import AirflowItem, AirflowRequest, DesignAirflowRequest, DuctSizingRequest, PressureLossRequest

router = APIRouter(prefix="/calculations", tags=["calculations"])

@router.post("/airflow")
def calc_airflow(payload: AirflowRequest):
    try: return airflow_summary([item.model_dump() for item in payload.items])
    except ValueError as exc: raise HTTPException(status_code=422, detail=str(exc))

@router.post("/design-airflow")
def calc_design_airflow(payload: DesignAirflowRequest):
    try: return design_airflow(payload.operating_airflow_cmm, payload.diversity_pct, payload.margin_pct)
    except ValueError as exc: raise HTTPException(status_code=422, detail=str(exc))

@router.post("/duct-sizing")
def calc_duct_sizing(payload: DuctSizingRequest):
    try: return duct_sizing(payload.airflow_cmm, payload.velocity_ms, payload.shape, payload.width_mm, payload.height_mm, payload.diameter_mm)
    except ValueError as exc: raise HTTPException(status_code=422, detail=str(exc))

@router.post("/pressure-loss")
def calc_pressure_loss(payload: PressureLossRequest):
    try: return pressure_loss(**payload.model_dump())
    except ValueError as exc: raise HTTPException(status_code=422, detail=str(exc))
