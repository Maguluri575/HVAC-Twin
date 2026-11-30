import asyncio, random, math, os
import pandas as pd
from datetime import datetime, timedelta
from sqlalchemy.orm import Session
from app.db.models import SensorReading, SimulationSettings, FaultPrediction, RULPrediction, RiskAssessment, Alert, HVACUnit
from app.services.analytics import predict, rul, risk
from app.services.dataset_manager import dataset_manager

BASE = {
    "HVAC-001": (24.5, 4.0, 360, 1.8, 9.8, 50, 0.82),
    "HVAC-002": (25.2, 4.1, 345, 2.2, 10.2, 53, 0.79),
    "HVAC-003": (24.0, 3.9, 370, 1.6, 9.4, 48, 0.85),
    "HVAC-004": (26.0, 4.3, 330, 2.7, 11.0, 57, 0.76),
    "HVAC-005": (24.8, 4.0, 355, 2.0, 10.0, 51, 0.81),
}

from pathlib import Path

# Per-unit override state
UNIT_EVENTS = {}
LATEST_UNIT_STATE = {}
DATA_DIR = Path("backend/data") if Path("backend").exists() else Path("data")
PLAYBACK_FILE = str(DATA_DIR / "uploaded_playback.csv")
playback_df = None

# Scripted Demo Scenario State for Viva / Project Defense
demo_scenario_state = {
    "active": False,
    "step": 0,
    "target_unit": "HVAC-003",
    "description": "Idle"
}

def make_reading(equipment_id: str, event: str = "NORMAL", step: int = 0):
    t, p, a, v, e, h, ce = BASE.get(equipment_id, (24.5, 4.0, 350, 2.0, 10.0, 50, 0.80))
    drift = 0.0

    if event == "HIGH_VIBRATION":
        v += 2.8 + min(3.5, 0.15 * step)
        e += 1.8
        ce -= 0.10
    elif event == "LOW_AIRFLOW":
        a -= (95 + min(120, step * 2.5))
        e += 1.4
        ce -= 0.12
    elif event == "HIGH_TEMPERATURE":
        t += 6.5 + min(4.0, 0.12 * step)
        ce -= 0.15
        e += 1.5
    elif event == "PRESSURE_SPIKE":
        p += 1.8 + min(1.0, 0.05 * step)
        e += 1.2
    elif event == "DEGRADATION":
        drift = min(2.5, step * 0.08)
        v += drift * 1.6
        e += drift * 1.1
        ce -= drift * 0.04
        a -= drift * 18.0
        t += drift * 1.5

    noise = lambda scale: random.gauss(0, scale)

    # Injected minor outliers occasionally (1% chance)
    if random.random() < 0.01:
        v += random.choice([-0.8, 1.2])

    comp_status = "ON"
    fan_status = "ON"
    if event == "CRITICAL_SHUTDOWN":
        comp_status = "TRIPPED"
        fan_status = "OFF"

    return {
        "equipment_id": equipment_id,
        "timestamp": datetime.utcnow(),
        "temperature": round(t + noise(0.22), 2),
        "pressure": round(p + noise(0.06), 2),
        "airflow": round(max(50.0, a + noise(4.5)), 1),
        "vibration": round(max(0.2, v + noise(0.10)), 2),
        "energy_consumption": round(max(1.0, e + noise(0.18)), 2),
        "humidity": round(max(15.0, min(95.0, h + noise(1.0))), 1),
        "compressor_status": comp_status,
        "fan_status": fan_status,
        "cooling_efficiency": round(max(0.30, min(0.98, ce + noise(0.01))), 2),
        "simulated_event": event
    }

def advance_demo_scenario(app_state):
    """
    Executes the 6-phase viva demonstration scenario:
    1. Healthy Baseline (HVAC-003 healthy, RUL 45d, risk low)
    2. Subtle Degradation (vibration and energy begin rising)
    3. Warning Condition (rules trigger, risk increases to MEDIUM)
    4. Critical ML Fault (XGBoost/RF classifies Compressor/Fan Fault, RUL drops < 7d)
    5. SHAP attribution identifies Vibration & Pressure as root cause, REPAIR recommended
    6. Maintenance action completed -> Unit returns to Normal Healthy state.
    """
    global demo_scenario_state
    if not demo_scenario_state["active"]:
        return

    step = demo_scenario_state["step"]
    target = demo_scenario_state["target_unit"]

    if step < 5:
        demo_scenario_state["description"] = f"Phase 1/5: Establishing baseline for {target} (Healthy, RUL ~45 days)"
        UNIT_EVENTS[target] = "NORMAL"
    elif step < 12:
        demo_scenario_state["description"] = f"Phase 2/5: Injecting gradual mechanical degradation on {target}"
        UNIT_EVENTS[target] = "DEGRADATION"
    elif step < 22:
        demo_scenario_state["description"] = f"Phase 3/5: Fault intensifying into High Vibration & Thermal Stress"
        UNIT_EVENTS[target] = "HIGH_VIBRATION"
    elif step < 30:
        demo_scenario_state["description"] = f"Phase 4/5: Critical Fault predicted by ML & SHAP, RUL dropping"
        UNIT_EVENTS[target] = "HIGH_VIBRATION"
    elif step == 30:
        demo_scenario_state["description"] = f"Phase 5/5: Maintenance Work Order executed; System restored to Normal."
        UNIT_EVENTS[target] = "NORMAL"
    elif step > 35:
        demo_scenario_state["active"] = False
        demo_scenario_state["description"] = "Demo Scenario complete. System is running in steady-state."
        UNIT_EVENTS[target] = "NORMAL"

    demo_scenario_state["step"] += 1

async def loop(app_state: dict, SessionLocal):
    global playback_df
    step = 0
    while True:
        if not app_state.get("running"):
            await asyncio.sleep(0.5)
            continue

        advance_demo_scenario(app_state)
        db: Session = SessionLocal()
        try:
            # Check CSV Playback mode
            if app_state.get("playback_mode") and os.path.exists(PLAYBACK_FILE):
                if playback_df is None:
                    playback_df = pd.read_csv(PLAYBACK_FILE)
                    playback_df.rename(columns={
                        "unit_id": "equipment_id", "temperature_c": "temperature",
                        "power_kw": "energy_consumption", "vibration_mm_s": "vibration",
                        "airflow_m3h": "airflow", "pressure_bar": "pressure", "humidity_pct": "humidity"
                    }, inplace=True)
                    if "timestamp" not in playback_df.columns:
                        playback_df["timestamp"] = datetime.utcnow()
                    app_state["playback_timestamps"] = playback_df["timestamp"].unique().tolist()

                ts_list = app_state.get("playback_timestamps", [])
                idx = app_state.get("playback_index", 0)

                if idx >= len(ts_list):
                    app_state["running"] = False
                    app_state["playback_mode"] = False
                    playback_df = None
                    continue

                current_ts = ts_list[idx]
                rows = playback_df[playback_df["timestamp"] == current_ts]
                app_state["playback_index"] += 1

                for _, r in rows.iterrows():
                    eid = str(r.get("equipment_id", "HVAC-001"))
                    row = {
                        "equipment_id": eid,
                        "timestamp": datetime.utcnow(),
                        "temperature": float(r.get("temperature", 24.0)),
                        "pressure": float(r.get("pressure", 4.0)),
                        "airflow": float(r.get("airflow", 350.0)),
                        "vibration": float(r.get("vibration", 2.0)),
                        "energy_consumption": float(r.get("energy_consumption", 10.0)),
                        "humidity": float(r.get("humidity", 50.0)),
                        "compressor_status": str(r.get("compressor_status", "ON")),
                        "fan_status": str(r.get("fan_status", "ON")),
                        "cooling_efficiency": float(r.get("cooling_efficiency", 0.8)),
                        "simulated_event": "PLAYBACK"
                    }
                    db.add(SensorReading(**row))
                    fp = predict(row)
                    rr = rul(row)
                    rk = risk(row, fp, rr)
                    db.add(FaultPrediction(equipment_id=eid, predicted_fault=fp["predicted_fault"], probability=fp["probability"], model_name=fp["model_name"], confidence=fp["confidence"], explanation_json="{}"))
                    db.add(RULPrediction(equipment_id=eid, rul_days=rr["rul_days"] or 0, status=rr["status"], model_name=rr["model_name"]))
                    db.add(RiskAssessment(equipment_id=eid, risk_score=rk["risk_score"], risk_level=rk["risk_level"], priority=rk["priority"], factors_json=str(rk["factors"])))

                    unit_meta = dataset_manager.get_equipment_metadata(eid)
                    unit_obj = db.query(HVACUnit).filter_by(equipment_id=eid).first()
                    loc = unit_obj.location if unit_obj else f"Building - {eid}"
                    last_m = unit_obj.last_maintenance.isoformat() if (unit_obj and unit_obj.last_maintenance) else None

                    LATEST_UNIT_STATE[eid] = {
                        "equipment_id": eid,
                        "location": loc,
                        "status": "Critical" if rk["risk_level"] == "HIGH" else "Warning" if rk["risk_level"] == "MEDIUM" else "Healthy",
                        "data": row,
                        "fault_probability": fp["probability"],
                        "fault": fp["predicted_fault"],
                        "class_probabilities": fp.get("class_probabilities", {}),
                        "rul": rr["rul_days"],
                        "rul_status": rr["status"],
                        "risk_score": rk["risk_score"],
                        "risk_level": rk["risk_level"],
                        "priority": rk["priority"],
                        "last_maintenance": last_m,
                        "metadata": unit_meta
                    }
                    for flag in fp.get("rules", []):
                        sev = "CRITICAL" if rk["risk_level"] == "HIGH" else "WARNING"
                        db.add(Alert(equipment_id=eid, alert_type=flag, severity=sev, message=f"{flag} on {eid}"))

            else:
                # Continuous multi-unit telemetry stream using actual dataset records
                for eid in BASE:
                    event = UNIT_EVENTS.get(eid) or app_state.get("event") or "NORMAL"
                    raw_row = dataset_manager.get_next_telemetry_row(eid, event, step)
                    if not raw_row:
                        raw_row = make_reading(eid, event, step)

                    row = {
                        "equipment_id": eid,
                        "timestamp": datetime.utcnow(),
                        "temperature": round(float(raw_row.get("temperature", 23.5)), 2),
                        "pressure": round(float(raw_row.get("pressure", 2.95)), 2),
                        "airflow": round(float(raw_row.get("airflow", 850.0)), 1),
                        "vibration": round(float(raw_row.get("vibration", 1.85)), 2),
                        "energy_consumption": round(float(raw_row.get("energy_consumption", 6.5)), 2),
                        "humidity": round(float(raw_row.get("humidity", 52.0)), 1),
                        "compressor_status": str(raw_row.get("compressor_status", "ON")),
                        "fan_status": str(raw_row.get("fan_status", "ON")),
                        "cooling_efficiency": round(float(raw_row.get("cooling_efficiency", 0.85)), 2),
                        "simulated_event": str(raw_row.get("simulated_event", "NOMINAL"))
                    }
                    db.add(SensorReading(**row))
                    fp = predict(row)
                    rr = rul(row)
                    rk = risk(row, fp, rr)
                    db.add(FaultPrediction(equipment_id=eid, predicted_fault=fp["predicted_fault"], probability=fp["probability"], model_name=fp["model_name"], confidence=fp["confidence"], explanation_json="{}"))
                    db.add(RULPrediction(equipment_id=eid, rul_days=rr["rul_days"] or 0, status=rr["status"], model_name=rr["model_name"]))
                    db.add(RiskAssessment(equipment_id=eid, risk_score=rk["risk_score"], risk_level=rk["risk_level"], priority=rk["priority"], factors_json=str(rk["factors"])))

                    unit_meta = dataset_manager.get_equipment_metadata(eid)
                    unit_obj = db.query(HVACUnit).filter_by(equipment_id=eid).first()
                    loc = unit_obj.location if unit_obj else f"Building - {eid}"
                    last_m = unit_obj.last_maintenance.isoformat() if (unit_obj and unit_obj.last_maintenance) else None

                    LATEST_UNIT_STATE[eid] = {
                        "equipment_id": eid,
                        "location": loc,
                        "status": "Critical" if rk["risk_level"] == "HIGH" else "Warning" if rk["risk_level"] == "MEDIUM" else "Healthy",
                        "data": row,
                        "fault_probability": fp["probability"],
                        "fault": fp["predicted_fault"],
                        "class_probabilities": fp.get("class_probabilities", {}),
                        "rul": rr["rul_days"],
                        "rul_status": rr["status"],
                        "risk_score": rk["risk_score"],
                        "risk_level": rk["risk_level"],
                        "priority": rk["priority"],
                        "last_maintenance": last_m,
                        "metadata": unit_meta
                    }
                    
                    # Generate alerts if threshold exceeded without duplicate spamming
                    for flag in fp.get("rules", []):
                        sev = "CRITICAL" if rk["risk_level"] == "HIGH" else "WARNING"
                        recent = db.query(Alert).filter(
                            Alert.equipment_id == eid,
                            Alert.alert_type == flag,
                            Alert.acknowledged == False,
                            Alert.timestamp >= datetime.utcnow() - timedelta(minutes=15)
                        ).first()
                        if not recent:
                            db.add(Alert(equipment_id=eid, alert_type=flag, severity=sev, message=f"{flag} detected on {eid}"))

            db.commit()
        except Exception as e:
            print(f"Simulation loop error: {e}")
            db.rollback()
        finally:
            db.close()

        step += 1
        speed = max(1, min(10, app_state.get("speed", 1)))
        await asyncio.sleep(max(0.3, 3.0 / speed))
