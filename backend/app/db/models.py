from datetime import datetime, date as date_type
from sqlalchemy import (
    String,
    Float,
    Integer,
    Date,
    DateTime,
    Boolean,
    Text,
    ForeignKey,
    Index,
)
from sqlalchemy.orm import Mapped, mapped_column
from app.db.database import Base


# ==================== PART 1: AUTH, LOGINS & USER-SCOPED TABLES ====================

class User(Base):
    __tablename__ = "users"
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    full_name: Mapped[str] = mapped_column(String(200), default="")
    email: Mapped[str] = mapped_column(String(160), unique=True, index=True)
    password_hash: Mapped[str] = mapped_column(String(255))
    role: Mapped[str] = mapped_column(String(40), default="VIEWER")
    portal: Mapped[str] = mapped_column(String(30), default="viewer")
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)
    created_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True, default=datetime.utcnow)
    last_login_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)


class LoginHistory(Base):
    __tablename__ = "login_history"
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    user_id: Mapped[int | None] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), nullable=True)
    email: Mapped[str] = mapped_column(String(160))
    portal: Mapped[str] = mapped_column(String(30))
    role_at_login: Mapped[str | None] = mapped_column(String(40), nullable=True)
    login_status: Mapped[str] = mapped_column(String(30))
    ip_address: Mapped[str] = mapped_column(String(64), default="")
    user_agent: Mapped[str] = mapped_column(String(300), default="")
    failure_reason: Mapped[str] = mapped_column(String(255), default="")
    logged_in_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    logged_out_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    __table_args__ = (Index("ix_login_history_user_time", "user_id", "logged_in_at"),)


class UserSession(Base):
    __tablename__ = "user_sessions"
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"))
    portal: Mapped[str] = mapped_column(String(30))
    token_jti: Mapped[str] = mapped_column(String(64), unique=True)
    revoked: Mapped[bool] = mapped_column(Boolean, default=False)
    expires_at: Mapped[datetime] = mapped_column(DateTime)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    __table_args__ = (Index("ix_user_sessions_user", "user_id", "revoked"),)


class ActivityAuditLog(Base):
    __tablename__ = "activity_audit_logs"
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"))
    login_history_id: Mapped[int | None] = mapped_column(ForeignKey("login_history.id", ondelete="SET NULL"), nullable=True)
    portal: Mapped[str] = mapped_column(String(30))
    action: Mapped[str] = mapped_column(String(80))
    target_table: Mapped[str] = mapped_column(String(60), default="")
    target_id: Mapped[str] = mapped_column(String(60), default="")
    details_json: Mapped[str] = mapped_column(Text, default="{}")
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    __table_args__ = (Index("ix_audit_user_time", "user_id", "created_at"),)


class UserPreference(Base):
    __tablename__ = "user_preferences"
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), unique=True)
    default_unit_id: Mapped[str] = mapped_column(String(40), default="HVAC-001")
    alert_severity_filter: Mapped[str] = mapped_column(String(30), default="ALL")
    pinned_units_json: Mapped[str] = mapped_column(Text, default='["HVAC-001"]')
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)


class UploadedDataset(Base):
    __tablename__ = "uploaded_datasets"
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"))
    filename: Mapped[str] = mapped_column(String(255))
    row_count: Mapped[int] = mapped_column(Integer, default=0)
    preprocessing_stats_json: Mapped[str] = mapped_column(Text, default="{}")
    fault_distribution_json: Mapped[str] = mapped_column(Text, default="{}")
    uploaded_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    __table_args__ = (Index("ix_uploaded_datasets_user", "user_id", "uploaded_at"),)


# ==================== PART 2: LOGIN-OWNED OPERATIONAL TABLES ====================

class HVACUnit(Base):
    __tablename__ = "hvac_units"
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    equipment_id: Mapped[str] = mapped_column(String(40), unique=True, index=True)
    location: Mapped[str] = mapped_column(String(120))
    owner_user_id: Mapped[int | None] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"), nullable=True, index=True)
    commissioned_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    last_maintenance: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)


class SensorReading(Base):
    __tablename__ = "sensor_readings"
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    user_id: Mapped[int | None] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    equipment_id: Mapped[str] = mapped_column(ForeignKey("hvac_units.equipment_id", ondelete="CASCADE"), index=True)
    timestamp: Mapped[datetime] = mapped_column(DateTime, index=True)
    temperature: Mapped[float] = mapped_column(Float)
    pressure: Mapped[float] = mapped_column(Float)
    airflow: Mapped[float] = mapped_column(Float)
    vibration: Mapped[float] = mapped_column(Float)
    energy_consumption: Mapped[float] = mapped_column(Float)
    humidity: Mapped[float] = mapped_column(Float)
    compressor_status: Mapped[str] = mapped_column(String(20))
    fan_status: Mapped[str] = mapped_column(String(20))
    cooling_efficiency: Mapped[float] = mapped_column(Float)
    simulated_event: Mapped[str] = mapped_column(String(80), default="NORMAL")
    __table_args__ = (
        Index("ix_sensor_equipment_time", "equipment_id", "timestamp"),
        Index("ix_sensor_user_time", "user_id", "timestamp"),
    )


class FaultPrediction(Base):
    __tablename__ = "fault_predictions"
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    user_id: Mapped[int | None] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    equipment_id: Mapped[str] = mapped_column(ForeignKey("hvac_units.equipment_id", ondelete="CASCADE"), index=True)
    timestamp: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    predicted_fault: Mapped[str] = mapped_column(String(80))
    probability: Mapped[float] = mapped_column(Float)
    model_name: Mapped[str] = mapped_column(String(80))
    confidence: Mapped[float] = mapped_column(Float)
    explanation_json: Mapped[str] = mapped_column(Text, default="{}")
    __table_args__ = (Index("ix_fault_pred_user_eq", "user_id", "equipment_id"),)


class RULPrediction(Base):
    __tablename__ = "rul_predictions"
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    user_id: Mapped[int | None] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    equipment_id: Mapped[str] = mapped_column(ForeignKey("hvac_units.equipment_id", ondelete="CASCADE"), index=True)
    timestamp: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    rul_days: Mapped[float] = mapped_column(Float)
    status: Mapped[str] = mapped_column(String(30))
    model_name: Mapped[str] = mapped_column(String(80))
    __table_args__ = (Index("ix_rul_pred_user_eq", "user_id", "equipment_id"),)


class RiskAssessment(Base):
    __tablename__ = "risk_assessments"
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    user_id: Mapped[int | None] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    equipment_id: Mapped[str] = mapped_column(ForeignKey("hvac_units.equipment_id", ondelete="CASCADE"), index=True)
    timestamp: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    risk_score: Mapped[float] = mapped_column(Float)
    risk_level: Mapped[str] = mapped_column(String(30))
    priority: Mapped[str] = mapped_column(String(30))
    factors_json: Mapped[str] = mapped_column(Text, default="{}")
    __table_args__ = (Index("ix_risk_user_eq", "user_id", "equipment_id"),)


class MaintenanceRecord(Base):
    __tablename__ = "maintenance_records"
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    created_by_user_id: Mapped[int | None] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    equipment_id: Mapped[str] = mapped_column(ForeignKey("hvac_units.equipment_id", ondelete="CASCADE"), index=True)
    date: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    fault: Mapped[str] = mapped_column(String(120))
    action_taken: Mapped[str] = mapped_column(String(120))
    technician: Mapped[str] = mapped_column(String(120))
    parts_replaced: Mapped[str] = mapped_column(String(250), default="")
    maintenance_cost: Mapped[float] = mapped_column(Float, default=0)
    status: Mapped[str] = mapped_column(String(40), default="COMPLETED")
    notes: Mapped[str] = mapped_column(Text, default="")
    __table_args__ = (Index("ix_maint_user_date", "created_by_user_id", "date"),)


class Alert(Base):
    __tablename__ = "alerts"
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    equipment_id: Mapped[str] = mapped_column(ForeignKey("hvac_units.equipment_id", ondelete="CASCADE"), index=True)
    timestamp: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    alert_type: Mapped[str] = mapped_column(String(100))
    severity: Mapped[str] = mapped_column(String(30))
    message: Mapped[str] = mapped_column(String(500))
    acknowledged: Mapped[bool] = mapped_column(Boolean, default=False)
    acknowledged_by_user_id: Mapped[int | None] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    acknowledged_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    __table_args__ = (Index("ix_alerts_ack_user", "acknowledged_by_user_id", "timestamp"),)


class ModelVersion(Base):
    __tablename__ = "model_versions"
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    trained_by_user_id: Mapped[int | None] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    model_name: Mapped[str] = mapped_column(String(80))
    version: Mapped[str] = mapped_column(String(40))
    training_date: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    dataset_size: Mapped[int] = mapped_column(Integer)
    accuracy: Mapped[float | None] = mapped_column(Float, nullable=True)
    precision: Mapped[float | None] = mapped_column(Float, nullable=True)
    recall: Mapped[float | None] = mapped_column(Float, nullable=True)
    f1: Mapped[float | None] = mapped_column(Float, nullable=True)
    mae: Mapped[float | None] = mapped_column(Float, nullable=True)
    rmse: Mapped[float | None] = mapped_column(Float, nullable=True)
    status: Mapped[str] = mapped_column(String(40), default="READY")


class SimulationSettings(Base):
    __tablename__ = "simulation_settings"
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    updated_by_user_id: Mapped[int | None] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    running: Mapped[bool] = mapped_column(Boolean, default=False)
    speed: Mapped[int] = mapped_column(Integer, default=1)
    event: Mapped[str] = mapped_column(String(80), default="NORMAL")
    updated_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True, default=datetime.utcnow)


# ==================== PART 3: HISTORICAL / DATASET TABLES ====================

class HVACEquipmentMetadata(Base):
    __tablename__ = "hvac_equipment_metadata"
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    unit_id: Mapped[str] = mapped_column(String(20), unique=True)
    equipment_id: Mapped[str] = mapped_column(ForeignKey("hvac_units.equipment_id", ondelete="CASCADE"), unique=True)
    manufacturer: Mapped[str] = mapped_column(String(80))
    model: Mapped[str] = mapped_column(String(80))
    building_id: Mapped[str] = mapped_column(String(40))
    floor: Mapped[str] = mapped_column(String(40))
    room: Mapped[str] = mapped_column(String(40))
    capacity_kw: Mapped[float] = mapped_column(Float)
    rated_airflow_m3h: Mapped[float] = mapped_column(Float)
    rated_power_kw: Mapped[float] = mapped_column(Float)
    refrigerant_type: Mapped[str] = mapped_column(String(40))
    installation_date: Mapped[date_type] = mapped_column(Date)
    serial_number: Mapped[str] = mapped_column(String(80), unique=True)
    status: Mapped[str] = mapped_column(String(40), default="Active")


class BuildingEnvironment(Base):
    __tablename__ = "building_environment"
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    timestamp: Mapped[datetime] = mapped_column(DateTime)
    building_id: Mapped[str] = mapped_column(String(40))
    outdoor_temperature_c: Mapped[float] = mapped_column(Float)
    outdoor_humidity_pct: Mapped[float] = mapped_column(Float)
    occupancy_pct: Mapped[float] = mapped_column(Float)
    co2_ppm: Mapped[float] = mapped_column(Float)
    __table_args__ = (Index("ix_bld_env_bldg_time", "building_id", "timestamp"),)


class DatasetTelemetry(Base):
    __tablename__ = "dataset_telemetry"
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    timestamp: Mapped[datetime] = mapped_column(DateTime)
    unit_id: Mapped[str] = mapped_column(String(20))
    equipment_id: Mapped[str] = mapped_column(ForeignKey("hvac_units.equipment_id", ondelete="CASCADE"))
    temperature_c: Mapped[float] = mapped_column(Float)
    humidity_pct: Mapped[float] = mapped_column(Float)
    pressure_bar: Mapped[float] = mapped_column(Float)
    airflow_m3h: Mapped[float] = mapped_column(Float)
    vibration_mm_s: Mapped[float] = mapped_column(Float)
    power_kw: Mapped[float] = mapped_column(Float)
    compressor_current_a: Mapped[float] = mapped_column(Float)
    fan_speed_pct: Mapped[float] = mapped_column(Float)
    setpoint_c: Mapped[float] = mapped_column(Float)
    operating_mode: Mapped[str] = mapped_column(String(40))
    outdoor_temperature_c: Mapped[float] = mapped_column(Float)
    occupancy_pct: Mapped[float] = mapped_column(Float)
    __table_args__ = (Index("ix_ds_tele_eq_time", "equipment_id", "timestamp"),)


class DatasetFaultLabel(Base):
    __tablename__ = "dataset_fault_labels"
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    timestamp: Mapped[datetime] = mapped_column(DateTime)
    unit_id: Mapped[str] = mapped_column(String(20))
    equipment_id: Mapped[str] = mapped_column(ForeignKey("hvac_units.equipment_id", ondelete="CASCADE"))
    fault_type: Mapped[str] = mapped_column(String(80))
    fault_status: Mapped[int] = mapped_column(Integer)
    __table_args__ = (Index("ix_ds_fault_eq_time", "equipment_id", "timestamp"),)


class DatasetFailureRULHistory(Base):
    __tablename__ = "dataset_failure_rul_history"
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    unit_id: Mapped[str] = mapped_column(String(20))
    equipment_id: Mapped[str] = mapped_column(ForeignKey("hvac_units.equipment_id", ondelete="CASCADE"))
    timestamp: Mapped[datetime] = mapped_column(DateTime)
    operating_hours: Mapped[float] = mapped_column(Float)
    vibration_mm_s: Mapped[float] = mapped_column(Float)
    temperature_c: Mapped[float] = mapped_column(Float)
    airflow_m3h: Mapped[float] = mapped_column(Float)
    days_to_failure: Mapped[float] = mapped_column(Float)
    degradation_index: Mapped[float] = mapped_column(Float)
    __table_args__ = (Index("ix_ds_rul_eq_time", "equipment_id", "timestamp"),)


class DatasetCMMSHistory(Base):
    __tablename__ = "dataset_cmms_history"
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    maintenance_id: Mapped[str] = mapped_column(String(20), unique=True)
    unit_id: Mapped[str] = mapped_column(String(20))
    equipment_id: Mapped[str] = mapped_column(ForeignKey("hvac_units.equipment_id", ondelete="CASCADE"))
    date: Mapped[date_type] = mapped_column(Date)
    maintenance_type: Mapped[str] = mapped_column(String(60))
    action: Mapped[str] = mapped_column(String(120))
    component: Mapped[str] = mapped_column(String(80))
    technician_hours: Mapped[float] = mapped_column(Float)
    maintenance_cost_eur: Mapped[float] = mapped_column(Float)
    downtime_hours: Mapped[float] = mapped_column(Float)
    work_order_status: Mapped[str] = mapped_column(String(40))
    failure_cause: Mapped[str] = mapped_column(String(120))
    __table_args__ = (Index("ix_ds_cmms_eq_date", "equipment_id", "date"),)
