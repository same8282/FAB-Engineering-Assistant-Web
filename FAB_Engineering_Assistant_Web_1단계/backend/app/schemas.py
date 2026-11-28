from typing import Literal
from pydantic import BaseModel, Field, model_validator

class AirflowItem(BaseModel):
    airflow_cmm: float = Field(ge=0)
    quantity: int = Field(ge=0)
    operating_qty: int = Field(ge=0)
    @model_validator(mode="after")
    def check_operating(self):
        if self.operating_qty > self.quantity:
            raise ValueError("운전 수량은 설치 수량을 초과할 수 없습니다.")
        return self

class AirflowRequest(BaseModel):
    items: list[AirflowItem]

class DesignAirflowRequest(BaseModel):
    operating_airflow_cmm: float = Field(ge=0)
    diversity_pct: float = Field(gt=0, le=100)
    margin_pct: float = Field(ge=0, le=50)

class DuctSizingRequest(BaseModel):
    airflow_cmm: float = Field(gt=0)
    velocity_ms: float = Field(gt=0)
    shape: Literal["round","rectangular"]
    width_mm: float | None = Field(default=None, gt=0)
    height_mm: float | None = Field(default=None, gt=0)
    diameter_mm: float | None = Field(default=None, gt=0)

class PressureLossRequest(BaseModel):
    airflow_cmm: float = Field(gt=0)
    length_m: float = Field(ge=0)
    density_kg_m3: float = Field(gt=0)
    shape: Literal["round","rectangular"]
    diameter_mm: float | None = Field(default=None, gt=0)
    width_mm: float | None = Field(default=None, gt=0)
    height_mm: float | None = Field(default=None, gt=0)
    friction_factor: float = Field(gt=0.001, le=0.2)
    local_k_sum: float = Field(ge=0)
    fan_efficiency_pct: float = Field(gt=0, le=100)
