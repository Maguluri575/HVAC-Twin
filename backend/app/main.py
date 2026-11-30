import asyncio, json, os, io
from pathlib import Path
from datetime import datetime, timedelta
from typing import Optional, List
import pandas as pd
from fastapi import FastAPI, Depends, HTTPException, UploadFile, File, WebSocket, WebSocketDisconnect, Query, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.security import OAuth2PasswordRequestForm
from sqlalchemy.orm import Session
from sqlalchemy import desc, func

from app.config import settings
from app.db.database import Base, engine, SessionLocal, get_db, sync_missing_columns
from app.db.models import *
from app.utils.security import hash_password, verify_password, create_token, current_user, require_roles
from app.services.analytics import predict, rul, risk, explanation, generate_recommendation, THRESHOLDS
from app.services.dataset_manager import dataset_manager
from app.services.audit import record_login, record_action, portal_from_role
from app.ml.training import train_fault_model, train_rul_model, get_active_model_name, set_active_model_name
from app.simulation.simulator import loop, UNIT_EVENTS, demo_scenario_state, LATEST_UNIT_STATE

Base.metadata.create_all(bind=engine)
sync_missing_columns()

app = FastAPI(
    title="Explainable Digital Twin and Machine Learning Framework for Intelligent Predictive Maintenance of HVAC Systems",
    version="2.0.0",
    description="Software-only predictive maintenance platform using simulated real-time telemetry, hybrid fault detection, XGBoost/Random Forest, SHAP, and Digital Twin."
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[x.strip() for x in settings.cors_origins.split(",") if x.strip()],
    allow_origin_regex=r"https://.*\.vercel\.app",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"]
)

state = {
    "running": True,
    "speed": 1,
    "event": "NORMAL",
    "active_model": "Random Forest",
    "playback_mode": False
}

@app.on_event("startup")
async def startup():
    db = SessionLocal()
    try:
        # Seed users if empty
        if not db.query(User).count():
            for email, pw, role, portal, name in [
                ("admin@hvac.local", "admin123", "ADMIN", "admin", "System Administrator"),
                ("engineer@hvac.local", "engineer123", "MAINTENANCE_ENGINEER", "engineer", "Field Engineer"),
                ("viewer@hvac.local", "viewer123", "VIEWER", "viewer", "Dashboard Viewer")
            ]:
                db.add(User(full_name=name, email=email, password_hash=hash_password(pw), role=role, portal=portal))
        else:
            for existing_u in db.query(User).all():
                expected_portal = portal_from_role(existing_u.role)
                if existing_u.portal != expected_portal:
                    existing_u.portal = expected_portal
                
        # Seed 5 standard industrial HVAC units with detailed facility locations
        loc_map = {
            "HVAC-001": "Building A - Floor 1, Room 101 (Daikin VRV-X)",
            "HVAC-002": "Building A - Floor 2, Room 201 (Carrier AquaEdge)",
            "HVAC-003": "Building A - Floor 3, Room 301 (Trane Sintesis)",
            "HVAC-004": "Building B - Floor 1, Room 105 (Mitsubishi City Multi)",
            "HVAC-005": "Building B - Floor 2, Room 205 (Johnson Controls YORK)",
        }
        if not db.query(HVACUnit).count():
            for eid, loc in loc_map.items():
                db.add(HVACUnit(equipment_id=eid, location=loc))
        else:
            for u in db.query(HVACUnit).all():
                if u.equipment_id in loc_map:
                    u.location = loc_map[u.equipment_id]

        # Seed historical CMMS maintenance records from dataset history if empty
        if db.query(MaintenanceRecord).count() <= 2:
            cmms_items = [
                ("HVAC-001", "2026-01-14", "Normal wear / Vibration Alert", "Fan Impeller Dynamic Balancing & Inspection", "Field Service Engineer", "Impeller Bushing, Fan Belt", 145.0, "COMPLETED", "Preventive vibration dampening executed."),
                ("HVAC-002", "2026-01-28", "Low Airflow / Filter Saturation", "Differential Pressure Sensor Calibration & Filter Replacement", "HVAC Systems Specialist", "HEPA Pre-Filter Set", 85.0, "COMPLETED", "Airflow restored to 950 m3/h baseline."),
                ("HVAC-003", "2026-02-10", "Compressor Overheating Fault", "Overhauled Compressor Valves & Recharged Refrigerant", "Lead Refrigeration Tech", "Expansion Valve, Filter Drier, R-134a", 620.0, "COMPLETED", "Discharge temperature returned to nominal 22.8C."),
                ("HVAC-004", "2026-02-22", "Refrigerant Pressure Spike", "High-Pressure Cutout Switch Reset & Line Purge", "Senior Field Engineer", "Pressure Relief Valve", 180.0, "COMPLETED", "Operating pressure stabilized at 2.95 bar."),
                ("HVAC-005", "2026-03-05", "High Vibration Mechanical Looseness", "Replaced Motor Bearings & Vibration Isolators", "Mechanical Systems Tech", "SKF Deep-Groove Bearing, Isolation Pads", 120.0, "COMPLETED", "Vibration level stabilized at 1.7 mm/s."),
                ("HVAC-001", "2026-03-19", "Cooling Coil Scaling", "Chemical Condenser & Evaporator Coil Descaling", "Maintenance Specialist", "Coil Cleaner Solution, Gaskets", 95.0, "COMPLETED", "Thermodynamic heat exchange efficiency restored."),
                ("HVAC-002", "2026-04-02", "Airflow Damper Actuator Malfunction", "Calibrated VAV Modulating Dampers & Duct Sensors", "Controls Engineer", "Belimo Damper Actuator", 210.0, "COMPLETED", "Supply air distribution verified."),
                ("HVAC-003", "2026-04-18", "Scheduled 6-Month Compressor Overhaul", "Full Mechanical Lubrication & Contactor Replacement", "Senior Chiller Specialist", "Synthetic Polyolester Oil, Contactor Relay", 350.0, "COMPLETED", "Operating parameters within factory tolerances.")
            ]
            for eid, dt_str, fault, act, tech, parts, cost, st, notes in cmms_items:
                db.add(MaintenanceRecord(
                    equipment_id=eid,
                    date=datetime.fromisoformat(dt_str),
                    fault=fault,
                    action_taken=act,
                    technician=tech,
                    parts_replaced=parts,
                    maintenance_cost=cost,
                    status=st,
                    notes=notes
                ))
                
        if not db.query(SimulationSettings).count():
            db.add(SimulationSettings(running=True, speed=1, event="NORMAL"))
            
        db.commit()
    finally:
        db.close()
        
    # Pre-load datasets into memory
    dataset_manager.load_all()
    
    # Launch background simulation generator
    asyncio.create_task(loop(state, SessionLocal))

@app.get("/health")
def health():
    return {
        "status": "ok",
        "project": "HVAC Predictive Maintenance & Operational Digital Twin",
        "telemetry_stream": state,
        "data_source": "Multi-unit dataset telemetry stream",
        "pipeline": "Active ML Real-Time Diagnostic Pipeline"
    }

# ================= AUTHENTICATION =================

ROLE_MAP = {
    "admin": "ADMIN",
    "engineer": "MAINTENANCE_ENGINEER",
    "viewer": "VIEWER",
    # Also accept uppercase directly
    "ADMIN": "ADMIN",
    "MAINTENANCE_ENGINEER": "MAINTENANCE_ENGINEER",
    "VIEWER": "VIEWER",
}

@app.post("/auth/login")
def login(request: Request, form_data: OAuth2PasswordRequestForm = Depends(), db: Session = Depends(get_db)):
    user = db.query(User).filter(User.email == form_data.username).first()
    if not user or not verify_password(form_data.password, user.password_hash):
        record_login(
            db,
            email=form_data.username,
            portal=portal_from_role(user.role) if user else "unknown",
            status="FAILED",
            request=request,
            user=user,
            failure_reason="Invalid email or password",
        )
        raise HTTPException(status_code=401, detail="Invalid email or password. Use demo credentials on login page.")
    record_login(db, email=user.email, portal=portal_from_role(user.role), status="SUCCESS", request=request, user=user)
    return {
        "access_token": create_token(user),
        "token_type": "bearer",
        "user": {
            "id": user.id,
            "email": user.email,
            "role": user.role,
            "portal": user.portal or portal_from_role(user.role),
            "full_name": user.full_name or ""
        }
    }

@app.get("/auth/quick-token/{role}")
@app.post("/auth/quick-login")
def quick_login(request: Request, role: Optional[str] = None, payload: Optional[dict] = None, db: Session = Depends(get_db)):
    role_key = (role or (payload.get("role") if payload else "") or "admin").strip().lower()
    role_db = ROLE_MAP.get(role_key, "ADMIN")
    user = db.query(User).filter(User.role == role_db).first()
    if not user:
        user = db.query(User).first()
    if user:
        record_login(db, email=user.email, portal=portal_from_role(user.role), status="SUCCESS", request=request, user=user)
    return {
        "access_token": create_token(user),
        "token_type": "bearer",
        "user": {
            "id": user.id,
            "email": user.email,
            "role": user.role,
            "portal": user.portal or portal_from_role(user.role),
            "full_name": user.full_name or ""
        }
    }

@app.post("/auth/register")
def register(payload: dict, db: Session = Depends(get_db)):
    email = (payload.get("email") or "").strip().lower()
    password = payload.get("password") or ""
    full_name = (payload.get("full_name") or "").strip()
    role_raw = (payload.get("role") or "viewer").strip()

    # Validate inputs
    if not email or "@" not in email:
        raise HTTPException(status_code=400, detail="A valid email address is required.")
    if len(password) < 6:
        raise HTTPException(status_code=400, detail="Password must be at least 6 characters.")
    if not full_name:
        raise HTTPException(status_code=400, detail="Full name is required.")

    # Check if email already exists
    existing = db.query(User).filter(User.email == email).first()
    if existing:
        raise HTTPException(status_code=409, detail="An account with this email already exists. Please sign in instead.")

    # Map frontend role to backend role
    mapped_role = ROLE_MAP.get(role_raw, "VIEWER")

    user = User(
        full_name=full_name,
        email=email,
        password_hash=hash_password(password),
        role=mapped_role,
        portal=portal_from_role(mapped_role),
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    record_action(db, user, "REGISTER_ACCOUNT", "users", user.id, {"portal": user.portal, "role": user.role})

    return {
        "message": "Account created successfully!",
        "user": {
            "id": user.id,
            "email": user.email,
            "role": user.role,
            "portal": user.portal,
            "full_name": user.full_name,
        }
    }

@app.get("/me")
def me(user: User = Depends(current_user)):
    return {
        "id": user.id,
        "email": user.email,
        "role": user.role,
        "portal": user.portal or portal_from_role(user.role),
        "full_name": user.full_name or "",
        "last_login_at": user.last_login_at.isoformat() if user.last_login_at else None,
    }

@app.get("/me/data")
def my_login_data(db: Session = Depends(get_db), user: User = Depends(current_user)):
    """Returns all login history and operational records scoped strictly to the current logged-in user."""
    logins = db.query(LoginHistory).filter_by(user_id=user.id).order_by(desc(LoginHistory.logged_in_at)).limit(25).all()
    actions = db.query(ActivityAuditLog).filter_by(user_id=user.id).order_by(desc(ActivityAuditLog.created_at)).limit(50).all()
    work_orders = db.query(MaintenanceRecord).filter_by(created_by_user_id=user.id).order_by(desc(MaintenanceRecord.date)).all()
    acked_alerts = db.query(Alert).filter_by(acknowledged_by_user_id=user.id).order_by(desc(Alert.acknowledged_at)).all()
    uploads = db.query(UploadedDataset).filter_by(user_id=user.id).order_by(desc(UploadedDataset.uploaded_at)).all()
    models = db.query(ModelVersion).filter_by(trained_by_user_id=user.id).order_by(desc(ModelVersion.training_date)).all()
    prefs = db.query(UserPreference).filter_by(user_id=user.id).first()

    return {
        "user": {
            "id": user.id,
            "email": user.email,
            "full_name": user.full_name,
            "role": user.role,
            "portal": user.portal or portal_from_role(user.role),
            "last_login_at": user.last_login_at.isoformat() if user.last_login_at else None,
        },
        "preferences": {
            "default_unit_id": prefs.default_unit_id if prefs else "HVAC-001",
            "alert_severity_filter": prefs.alert_severity_filter if prefs else "ALL",
            "pinned_units": json.loads(prefs.pinned_units_json) if prefs else ["HVAC-001"],
        },
        "login_history": [
            {
                "id": x.id,
                "portal": x.portal,
                "status": x.login_status,
                "ip_address": x.ip_address,
                "logged_in_at": x.logged_in_at.isoformat(),
            }
            for x in logins
        ],
        "audit_logs": [
            {
                "id": x.id,
                "action": x.action,
                "target_table": x.target_table,
                "target_id": x.target_id,
                "details": json.loads(x.details_json or "{}"),
                "created_at": x.created_at.isoformat(),
            }
            for x in actions
        ],
        "my_work_orders": [
            {
                "id": w.id,
                "equipment_id": w.equipment_id,
                "fault": w.fault,
                "action_taken": w.action_taken,
                "status": w.status,
                "cost": w.maintenance_cost,
                "date": w.date.isoformat(),
            }
            for w in work_orders
        ],
        "my_acknowledged_alerts": [
            {
                "id": a.id,
                "equipment_id": a.equipment_id,
                "alert_type": a.alert_type,
                "severity": a.severity,
                "acknowledged_at": a.acknowledged_at.isoformat() if a.acknowledged_at else None,
            }
            for a in acked_alerts
        ],
        "my_uploaded_datasets": [
            {
                "id": u.id,
                "filename": u.filename,
                "row_count": u.row_count,
                "uploaded_at": u.uploaded_at.isoformat(),
            }
            for u in uploads
        ],
        "my_trained_models": [
            {
                "id": m.id,
                "model_name": m.model_name,
                "version": m.version,
                "accuracy": m.accuracy,
                "f1": m.f1,
                "training_date": m.training_date.isoformat(),
            }
            for m in models
        ],
    }

@app.put("/me/preferences")
def update_preferences(payload: dict, db: Session = Depends(get_db), user: User = Depends(current_user)):
    prefs = db.query(UserPreference).filter_by(user_id=user.id).first()
    if not prefs:
        prefs = UserPreference(user_id=user.id)
        db.add(prefs)
    if "default_unit_id" in payload:
        prefs.default_unit_id = str(payload["default_unit_id"])
    if "alert_severity_filter" in payload:
        prefs.alert_severity_filter = str(payload["alert_severity_filter"])
    if "pinned_units" in payload:
        prefs.pinned_units_json = json.dumps(payload["pinned_units"])
    prefs.updated_at = datetime.utcnow()
    db.commit()
    record_action(db, user, "UPDATE_PREFERENCES", "user_preferences", prefs.id)
    return {
        "ok": True,
        "default_unit_id": prefs.default_unit_id,
        "alert_severity_filter": prefs.alert_severity_filter,
        "pinned_units": json.loads(prefs.pinned_units_json),
    }

def serialize_sensor(s):
    if not s:
        return None
    return {
        "equipment_id": s.equipment_id,
        "timestamp": s.timestamp.isoformat(),
        "temperature": round(s.temperature, 2),
        "pressure": round(s.pressure, 2),
        "airflow": round(s.airflow, 1),
        "vibration": round(s.vibration, 2),
        "energy_consumption": round(s.energy_consumption, 2),
        "humidity": round(s.humidity, 1),
        "compressor_status": s.compressor_status,
        "fan_status": s.fan_status,
        "cooling_efficiency": round(s.cooling_efficiency, 2),
        "simulated_event": s.simulated_event
    }

# ================= HVAC FLEET & DETAIL =================

@app.get("/hvac")
def hvac(db: Session = Depends(get_db), user: User = Depends(current_user)):
    if LATEST_UNIT_STATE and len(LATEST_UNIT_STATE) >= 5:
        return list(LATEST_UNIT_STATE.values())
    units = db.query(HVACUnit).all()
    out = []
    for u in units:
        s = db.query(SensorReading).filter_by(equipment_id=u.equipment_id).order_by(desc(SensorReading.timestamp)).first()
        metadata = dataset_manager.get_equipment_metadata(u.equipment_id)
        if not s:
            out.append({
                "equipment_id": u.equipment_id,
                "location": u.location,
                "status": "Healthy",
                "data": None,
                "metadata": metadata
            })
            continue

        row = serialize_sensor(s)
        fp = predict(row)
        rr = rul(row)
        rk = risk(row, fp, rr)
        status = "Critical" if rk["risk_level"] == "HIGH" else "Warning" if rk["risk_level"] == "MEDIUM" else "Healthy"

        out.append({
            "equipment_id": u.equipment_id,
            "location": u.location,
            "status": status,
            "data": row,
            "fault_probability": fp["probability"],
            "fault": fp["predicted_fault"],
            "class_probabilities": fp.get("class_probabilities", {}),
            "rul": rr["rul_days"],
            "rul_status": rr["status"],
            "risk_score": rk["risk_score"],
            "risk_level": rk["risk_level"],
            "priority": rk["priority"],
            "last_maintenance": u.last_maintenance.isoformat() if u.last_maintenance else None,
            "metadata": metadata
        })
    return out

@app.get("/hvac/{eid}")
def hvac_detail(eid: str, db: Session = Depends(get_db), user: User = Depends(current_user)):
    u = db.query(HVACUnit).filter_by(equipment_id=eid).first()
    if not u:
        raise HTTPException(404, "HVAC unit not found")

    metadata = dataset_manager.get_equipment_metadata(eid)
    s = db.query(SensorReading).filter_by(equipment_id=eid).order_by(desc(SensorReading.timestamp)).first()
    if not s:
        return {"equipment_id": eid, "location": u.location, "metadata": metadata, "data": None, "message": "No telemetry yet. Ensure simulation is active."}

    row = serialize_sensor(s)
    fp = predict(row)
    rr = rul(row)
    rk = risk(row, fp, rr)
    ex = explanation(row, fp)
    recommendation = generate_recommendation(fp["predicted_fault"], rk, row)

    maint = db.query(MaintenanceRecord).filter_by(equipment_id=eid).order_by(desc(MaintenanceRecord.date)).limit(15).all()
    hist = db.query(SensorReading).filter_by(equipment_id=eid).order_by(desc(SensorReading.timestamp)).limit(60).all()

    # Environmental Context (dynamic or dataset aligned)
    env_context = {"outdoor_temperature_c": 32.8, "occupancy_pct": 82.0, "co2_ppm": 520}
    if metadata and "building_id" in metadata and dataset_manager.environment_df is not None:
        b_env = dataset_manager.environment_df[dataset_manager.environment_df["building_id"] == metadata["building_id"]]
        if not b_env.empty:
            env_row = b_env.iloc[0]
            env_context = {
                "outdoor_temperature_c": float(env_row["outdoor_temperature_c"]),
                "occupancy_pct": float(env_row["occupancy_pct"]),
                "co2_ppm": float(env_row["co2_ppm"])
            }

    return {
        "equipment_id": eid,
        "location": u.location,
        "metadata": metadata,
        "environment": env_context,
        "recommendation": recommendation,
        "data": row,
        "fault_prediction": fp,
        "rul": rr,
        "risk": rk,
        "explanation": ex,
        "maintenance": [{
            "id": m.id,
            "date": m.date.isoformat(),
            "fault": m.fault,
            "action_taken": m.action_taken,
            "technician": m.technician,
            "parts_replaced": m.parts_replaced,
            "maintenance_cost": m.maintenance_cost,
            "status": m.status,
            "notes": m.notes
        } for m in maint],
        "history": [serialize_sensor(x) for x in reversed(hist)]
    }

@app.get("/hvac/{eid}/sensor-data")
def sensor_data(eid: str, minutes: int = 60, db: Session = Depends(get_db), user: User = Depends(current_user)):
    since = datetime.utcnow() - timedelta(minutes=minutes)
    rows = db.query(SensorReading).filter(
        SensorReading.equipment_id == eid,
        SensorReading.timestamp >= since
    ).order_by(SensorReading.timestamp).limit(200).all()
    
    if not rows:
        # Fallback to latest 60 records if time range query returns empty
        rows = db.query(SensorReading).filter(
            SensorReading.equipment_id == eid
        ).order_by(desc(SensorReading.timestamp)).limit(60).all()
        rows.reverse()
        
    return [serialize_sensor(x) for x in rows]

@app.get("/hvac/{eid}/rul-trajectory")
def rul_trajectory(eid: str, user: User = Depends(current_user)):
    return dataset_manager.get_rul_trajectory(eid)

# ================= SIMULATION CONTROLS & DEMO SCENARIO =================

@app.post("/simulation/start")
def start_sim(db: Session = Depends(get_db), user: User = Depends(require_roles("ADMIN", "MAINTENANCE_ENGINEER"))):
    state["running"] = True
    sim_row = db.query(SimulationSettings).first()
    if sim_row:
        sim_row.running = True
        sim_row.updated_by_user_id = user.id
        sim_row.updated_at = datetime.utcnow()
    record_action(db, user, "SIMULATION_START", "simulation_settings", sim_row.id if sim_row else "")
    return state

@app.post("/simulation/pause")
def pause_sim(db: Session = Depends(get_db), user: User = Depends(require_roles("ADMIN", "MAINTENANCE_ENGINEER"))):
    state["running"] = False
    sim_row = db.query(SimulationSettings).first()
    if sim_row:
        sim_row.running = False
        sim_row.updated_by_user_id = user.id
        sim_row.updated_at = datetime.utcnow()
    record_action(db, user, "SIMULATION_PAUSE", "simulation_settings", sim_row.id if sim_row else "")
    return state

@app.post("/simulation/stop")
def stop_sim(db: Session = Depends(get_db), user: User = Depends(require_roles("ADMIN", "MAINTENANCE_ENGINEER"))):
    state["running"] = False
    sim_row = db.query(SimulationSettings).first()
    if sim_row:
        sim_row.running = False
        sim_row.updated_by_user_id = user.id
        sim_row.updated_at = datetime.utcnow()
    record_action(db, user, "SIMULATION_STOP", "simulation_settings", sim_row.id if sim_row else "")
    return state

@app.post("/simulation/reset")
def reset_sim(db: Session = Depends(get_db), user: User = Depends(require_roles("ADMIN"))):
    db.query(SensorReading).delete()
    db.query(Alert).delete()
    sim_row = db.query(SimulationSettings).first()
    if sim_row:
        sim_row.event = "NORMAL"
        sim_row.updated_by_user_id = user.id
        sim_row.updated_at = datetime.utcnow()
    db.commit()
    state["event"] = "NORMAL"
    UNIT_EVENTS.clear()
    demo_scenario_state["active"] = False
    demo_scenario_state["step"] = 0
    demo_scenario_state["description"] = "Idle"
    record_action(db, user, "SIMULATION_RESET", "simulation_settings", sim_row.id if sim_row else "")
    return {"ok": True, "message": "Simulation cleared and reset to nominal state"}

@app.post("/simulation/speed/{speed}")
def set_sim_speed(speed: int, db: Session = Depends(get_db), user: User = Depends(require_roles("ADMIN", "MAINTENANCE_ENGINEER"))):
    if speed not in [1, 2, 5, 10]:
        raise HTTPException(400, "Speed must be 1, 2, 5, or 10")
    state["speed"] = speed
    sim_row = db.query(SimulationSettings).first()
    if sim_row:
        sim_row.speed = speed
        sim_row.updated_by_user_id = user.id
        sim_row.updated_at = datetime.utcnow()
    record_action(db, user, "SIMULATION_SPEED", "simulation_settings", sim_row.id if sim_row else "", {"speed": speed})
    return state

@app.post("/simulation/event/{event}")
def inject_sim_event(event: str, unit_id: Optional[str] = None, db: Session = Depends(get_db), user: User = Depends(require_roles("ADMIN", "MAINTENANCE_ENGINEER"))):
    allowed = ["NORMAL", "HIGH_VIBRATION", "LOW_AIRFLOW", "HIGH_TEMPERATURE", "PRESSURE_SPIKE", "DEGRADATION", "CRITICAL_SHUTDOWN"]
    if event not in allowed:
        raise HTTPException(400, f"Unsupported simulation event: {event}")
    if unit_id:
        UNIT_EVENTS[unit_id] = event
    else:
        state["event"] = event
        for k in UNIT_EVENTS:
            UNIT_EVENTS[k] = event
    sim_row = db.query(SimulationSettings).first()
    if sim_row:
        sim_row.event = event
        sim_row.updated_by_user_id = user.id
        sim_row.updated_at = datetime.utcnow()
    record_action(db, user, "INJECT_SIM_EVENT", "simulation_settings", unit_id or "ALL", {"event": event, "unit_id": unit_id})
    return {"state": state, "unit_events": UNIT_EVENTS}

@app.post("/simulation/demo-scenario")
def trigger_demo_scenario(db: Session = Depends(get_db), user: User = Depends(require_roles("ADMIN", "MAINTENANCE_ENGINEER"))):
    """
    Launches automated 5-phase Viva/Capstone Demonstration Scenario on HVAC-003.
    """
    demo_scenario_state["active"] = True
    demo_scenario_state["step"] = 0
    demo_scenario_state["target_unit"] = "HVAC-003"
    demo_scenario_state["description"] = "Demo Scenario initialized: Establishing baseline on HVAC-003"
    state["running"] = True
    record_action(db, user, "TRIGGER_DEMO_SCENARIO", "simulation_settings", "HVAC-003")
    return {"ok": True, "scenario": demo_scenario_state}

@app.get("/simulation/status")
def sim_status(user: User = Depends(current_user)):
    return {
        "simulation": state,
        "unit_events": UNIT_EVENTS,
        "demo_scenario": demo_scenario_state
    }

# ================= MAINTENANCE & CMMS FEEDBACK LOOP =================

@app.get("/maintenance")
def get_maintenance_records(limit: int = 50, db: Session = Depends(get_db), user: User = Depends(current_user)):
    records = db.query(MaintenanceRecord).order_by(desc(MaintenanceRecord.date)).limit(limit).all()
    total_cost = sum(r.maintenance_cost for r in records)
    completed_count = sum(1 for r in records if r.status == "COMPLETED")
    return {
        "records": [{
            "id": r.id,
            "equipment_id": r.equipment_id,
            "date": r.date.isoformat(),
            "fault": r.fault,
            "action_taken": r.action_taken,
            "technician": r.technician,
            "parts_replaced": r.parts_replaced,
            "maintenance_cost": r.maintenance_cost,
            "status": r.status,
            "notes": r.notes
        } for r in records],
        "summary": {
            "total_records": len(records),
            "completed_count": completed_count,
            "total_cost": round(total_cost, 2)
        }
    }

@app.post("/maintenance")
def create_maintenance(payload: dict, db: Session = Depends(get_db), user: User = Depends(require_roles("ADMIN", "MAINTENANCE_ENGINEER"))):
    """
    CMMS Feedback Entry:
    1. Saves maintenance record
    2. Updates equipment last_maintenance timestamp
    3. Resets simulated abnormal event back to NORMAL
    4. Appends feedback to dataset for continuous model improvement
    """
    m = MaintenanceRecord(
        created_by_user_id=user.id,
        equipment_id=payload["equipment_id"],
        fault=payload.get("fault", "Preventive Overhaul"),
        action_taken=payload.get("action_taken", "Inspection & Part Replacement"),
        technician=payload.get("technician", user.email),
        parts_replaced=payload.get("parts_replaced", "Bearings / Filters"),
        maintenance_cost=float(payload.get("maintenance_cost", 450.0)),
        status=payload.get("status", "COMPLETED"),
        notes=payload.get("notes", "Restored to nominal condition.")
    )
    db.add(m)
    
    # Update unit status & reset fault event
    u = db.query(HVACUnit).filter_by(equipment_id=m.equipment_id).first()
    if u:
        u.last_maintenance = datetime.utcnow()
    UNIT_EVENTS[m.equipment_id] = "NORMAL"

    # Ingest into CMMS feedback dataset loop
    dataset_manager.append_cmms_feedback({
        "equipment_id": m.equipment_id,
        "date": datetime.utcnow().isoformat(),
        "fault": m.fault,
        "action_taken": m.action_taken,
        "technician": m.technician,
        "status": m.status
    })

    db.commit()
    db.refresh(m)
    record_action(db, user, "CREATE_MAINTENANCE", "maintenance_records", m.id, {"equipment_id": m.equipment_id, "fault": m.fault})
    return {
        "id": m.id,
        "status": "saved",
        "message": f"Maintenance record saved for {m.equipment_id}. Equipment restored to Normal operating status."
    }

# ================= ALERTS =================

@app.get("/alerts")
def get_alerts(acknowledged: Optional[bool] = None, db: Session = Depends(get_db), user: User = Depends(current_user)):
    q = db.query(Alert)
    if acknowledged is not None:
        q = q.filter(Alert.acknowledged == acknowledged)
    alerts = q.order_by(desc(Alert.timestamp)).limit(60).all()
    unread_count = db.query(Alert).filter(Alert.acknowledged == False).count()
    return {
        "unread_count": unread_count,
        "alerts": [{
            "id": a.id,
            "equipment_id": a.equipment_id,
            "timestamp": a.timestamp.isoformat(),
            "alert_type": a.alert_type,
            "severity": a.severity,
            "message": a.message,
            "acknowledged": a.acknowledged
        } for a in alerts]
    }

@app.post("/alerts/{aid}/ack")
def acknowledge_alert(aid: int, db: Session = Depends(get_db), user: User = Depends(current_user)):
    a = db.get(Alert, aid)
    if not a:
        raise HTTPException(404, "Alert not found")
    a.acknowledged = True
    a.acknowledged_by_user_id = user.id
    a.acknowledged_at = datetime.utcnow()
    db.commit()
    record_action(db, user, "ACK_ALERT", "alerts", a.id, {"equipment_id": a.equipment_id})
    return {"ok": True}

@app.post("/alerts/ack-all")
def acknowledge_all_alerts(db: Session = Depends(get_db), user: User = Depends(current_user)):
    now = datetime.utcnow()
    db.query(Alert).filter(Alert.acknowledged == False).update({
        "acknowledged": True,
        "acknowledged_by_user_id": user.id,
        "acknowledged_at": now,
    })
    db.commit()
    record_action(db, user, "ACK_ALL_ALERTS", "alerts", "ALL")
    return {"ok": True, "message": "All alerts acknowledged"}

# ================= DATA PREPROCESSING & DATASET UPLOAD =================

@app.get("/dataset/preprocessing-stats")
def preprocessing_stats(user: User = Depends(current_user)):
    stats = dataset_manager.get_preprocessing_stats()
    return {
        "status": "success",
        "pipeline": "HVAC Robust Preprocessing & Outlier Pipeline",
        "statistics": stats
    }

@app.post("/dataset/upload")
async def upload_dataset(file: UploadFile = File(...), db: Session = Depends(get_db), user: User = Depends(require_roles("ADMIN"))):
    if not file.filename.lower().endswith(".csv"):
        raise HTTPException(400, "Only CSV format datasets are supported.")
    raw = await file.read()
    df = pd.read_csv(io.BytesIO(raw))
    
    # Process through pipeline
    from app.preprocessing.pipeline import preprocessing_pipeline
    cleaned_df, stats = preprocessing_pipeline.process(df)
    
    required = ["equipment_id", "temperature", "pressure", "airflow", "vibration", "energy_consumption"]
    missing = [c for c in required if c not in cleaned_df.columns]
    if missing:
        raise HTTPException(400, detail={
            "error": "Missing essential HVAC telemetry columns",
            "missing_columns": missing,
            "found_columns": cleaned_df.columns.tolist()
        })
        
    data_dir = Path("backend/data") if Path("backend").exists() else Path("data")
    data_dir.mkdir(parents=True, exist_ok=True)
    cleaned_df.to_csv(data_dir / "uploaded_playback.csv", index=False)
    
    state["playback_mode"] = True
    state["playback_index"] = 0
    state["running"] = True

    fault_dist = cleaned_df.get("fault_type", pd.Series(["UNLABELED"] * len(cleaned_df))).value_counts().to_dict()
    uploaded = UploadedDataset(
        user_id=user.id,
        filename=file.filename,
        row_count=len(cleaned_df),
        preprocessing_stats_json=json.dumps(stats, default=str),
        fault_distribution_json=json.dumps(fault_dist, default=str),
    )
    db.add(uploaded)
    db.commit()
    db.refresh(uploaded)
    record_action(db, user, "UPLOAD_DATASET", "uploaded_datasets", uploaded.id, {"filename": file.filename, "rows": len(cleaned_df)})

    return {
        "dataset_id": uploaded.id,
        "validation_passed": True,
        "preprocessing_stats": stats,
        "fault_distribution": fault_dist
    }

# ================= MACHINE LEARNING MODEL MANAGEMENT =================

@app.post("/model/train")
def train_models(algorithm: str = Query("all", enum=["all", "random_forest", "xgboost", "rul"]), db: Session = Depends(get_db), user: User = Depends(require_roles("ADMIN"))):
    """
    Trains Random Forest, XGBoost, and RUL models with performance metrics.
    """
    dataset_manager.load_all()
    fault_df = dataset_manager.get_training_data_for_fault_classification()
    rul_df = dataset_manager.get_training_data_for_rul()
    
    results = []
    
    # 1. Random Forest
    if algorithm in ["all", "random_forest"]:
        try:
            rf_res = train_fault_model(fault_df, algorithm="random_forest")
            mv = ModelVersion(**rf_res, trained_by_user_id=user.id)
            db.add(mv)
            results.append(rf_res)
        except Exception as e:
            results.append({"model_name": "Random Forest", "status": "FAILED", "error": str(e)})

    # 2. XGBoost
    if algorithm in ["all", "xgboost"]:
        try:
            xgb_res = train_fault_model(fault_df, algorithm="xgboost")
            mv = ModelVersion(**xgb_res, trained_by_user_id=user.id)
            db.add(mv)
            results.append(xgb_res)
        except Exception as e:
            results.append({"model_name": "XGBoost", "status": "FAILED", "error": str(e)})

    # 3. RUL Regressor
    if algorithm in ["all", "rul"]:
        try:
            rul_res = train_rul_model(rul_df)
            mv = ModelVersion(**rul_res, trained_by_user_id=user.id)
            db.add(mv)
            results.append(rul_res)
        except Exception as e:
            results.append({"model_name": "RUL Model", "status": "FAILED", "error": str(e)})

    db.commit()
    record_action(db, user, "TRAIN_MODELS", "model_versions", algorithm, {"algorithm": algorithm})
    return results

@app.get("/model/status")
def model_status(db: Session = Depends(get_db), user: User = Depends(current_user)):
    rows = db.query(ModelVersion).order_by(desc(ModelVersion.training_date)).all()
    active_model = get_active_model_name()
    return {
        "active_fault_model": active_model,
        "models": [{
            "id": m.id,
            "model_name": m.model_name,
            "version": m.version,
            "training_date": m.training_date.isoformat(),
            "dataset_size": m.dataset_size,
            "accuracy": m.accuracy,
            "precision": m.precision,
            "recall": m.recall,
            "f1": m.f1,
            "mae": m.mae,
            "rmse": m.rmse,
            "status": m.status,
            "is_active": m.model_name == active_model
        } for m in rows]
    }

@app.post("/model/select-active")
def select_active_model(name: str = Query(..., enum=["Random Forest", "XGBoost"]), db: Session = Depends(get_db), user: User = Depends(require_roles("ADMIN"))):
    set_active_model_name(name)
    state["active_model"] = name
    record_action(db, user, "SELECT_ACTIVE_MODEL", "model_versions", name)
    return {"active_model": name, "message": f"Active live inference engine switched to {name}"}

# ================= ANALYTICS =================

@app.get("/analytics/summary")
def summary(db: Session = Depends(get_db), user: User = Depends(current_user)):
    units = hvac(db, user)
    counts = {"Healthy": 0, "Warning": 0, "Critical": 0}
    for u in units:
        counts[u["status"]] += 1
        
    active = sum(1 for u in units if u.get("fault") not in [None, "Normal"])
    high = sum(1 for u in units if u.get("risk_level") == "HIGH")
    ruls = [u["rul"] for u in units if u.get("rul") is not None]
    energy = [u["data"]["energy_consumption"] for u in units if u.get("data")]
    
    return {
        "total_units": len(units),
        "healthy": counts["Healthy"],
        "warning": counts["Warning"],
        "critical": counts["Critical"],
        "active_faults": active,
        "high_risk": high,
        "average_rul": round(sum(ruls) / len(ruls), 1) if ruls else 30.0,
        "current_energy": round(sum(energy), 1) if energy else 0.0
    }

@app.get("/analytics/detailed")
def detailed_analytics(db: Session = Depends(get_db), user: User = Depends(current_user)):
    units = hvac(db, user)
    
    # Fault distribution
    fault_counts = {}
    for u in units:
        f = u.get("fault", "Normal")
        fault_counts[f] = fault_counts.get(f, 0) + 1
        
    # Risk distribution
    risk_counts = {"LOW": 0, "MEDIUM": 0, "HIGH": 0}
    for u in units:
        lvl = u.get("risk_level", "LOW")
        risk_counts[lvl] = risk_counts.get(lvl, 0) + 1

    # Energy vs Cooling efficiency comparison
    energy_data = []
    for u in units:
        if u.get("data"):
            energy_data.append({
                "unit": u["equipment_id"],
                "power_kw": u["data"]["energy_consumption"],
                "efficiency": u["data"]["cooling_efficiency"],
                "temperature": u["data"]["temperature"]
            })

    return {
        "fault_distribution": [{"name": k, "value": v} for k, v in fault_counts.items()],
        "risk_distribution": [{"level": k, "count": v} for k, v in risk_counts.items()],
        "energy_data": energy_data,
        "mtbf_hours": 720.0,
        "mttr_hours": 4.2
    }

# ================= WEBSOCKET REAL-TIME TELEMETRY =================

@app.websocket("/ws/live")
async def ws_live(ws: WebSocket):
    await ws.accept()
    try:
        while True:
            if LATEST_UNIT_STATE and len(LATEST_UNIT_STATE) >= 5:
                payload = list(LATEST_UNIT_STATE.values())
            else:
                db = SessionLocal()
                payload = []
                try:
                    for u in db.query(HVACUnit).all():
                        s = db.query(SensorReading).filter_by(equipment_id=u.equipment_id).order_by(desc(SensorReading.timestamp)).first()
                        if s:
                            row = serialize_sensor(s)
                            fp = predict(row)
                            rr = rul(row)
                            rk = risk(row, fp, rr)
                            payload.append({
                                "equipment_id": u.equipment_id,
                                "location": u.location,
                                "status": "Critical" if rk["risk_level"] == "HIGH" else "Warning" if rk["risk_level"] == "MEDIUM" else "Healthy",
                                "data": row,
                                "fault": fp["predicted_fault"],
                                "fault_probability": fp["probability"],
                                "class_probabilities": fp.get("class_probabilities", {}),
                                "rul": rr["rul_days"],
                                "rul_status": rr["status"],
                                "risk_score": rk["risk_score"],
                                "risk_level": rk["risk_level"],
                                "priority": rk["priority"]
                            })
                finally:
                    db.close()

            db_alert = SessionLocal()
            unread_count = 0
            try:
                unread_count = db_alert.query(Alert).filter(Alert.acknowledged == False).count()
            finally:
                db_alert.close()
                
            await ws.send_json({
                "simulation": state,
                "readings": payload,
                "unread_alerts": unread_count,
                "server_time": datetime.utcnow().isoformat()
            })
            await asyncio.sleep(1.0)
    except WebSocketDisconnect:
        return
    except Exception:
        return
