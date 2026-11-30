import os
from datetime import datetime
import pandas as pd
import numpy as np
from typing import Dict, Any, Optional, List
from app.preprocessing.pipeline import preprocessing_pipeline

PROJECT_ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "../../../"))
DATASETS_DIR = os.path.join(PROJECT_ROOT, "hvac_all_datasets")

# Map short IDs (HVAC-01) → long IDs (HVAC-001) used by the DB
_ID_MAP = {
    "HVAC-01": "HVAC-001",
    "HVAC-02": "HVAC-002",
    "HVAC-03": "HVAC-003",
    "HVAC-04": "HVAC-004",
    "HVAC-05": "HVAC-005",
}
_ID_MAP_REVERSE = {v: k for k, v in _ID_MAP.items()}

def _normalize_id(uid: str) -> str:
    """Convert any variant (HVAC-01, HVAC-001, hvac-01) to canonical HVAC-001 form."""
    uid = uid.strip().upper()
    return _ID_MAP.get(uid, uid)

def _short_id(uid: str) -> str:
    """Convert HVAC-001 → HVAC-01 for CSV lookup."""
    return _ID_MAP_REVERSE.get(uid, uid)


class DatasetManager:
    """
    Manages multi-source historical datasets:
    1. Telemetry (9,000 records across 5 units)
    2. Fault labels (timestamp-aligned)
    3. Failure RUL trajectories (18,000 records)
    4. CMMS maintenance history
    5. Building environmental parameters
    6. HVAC equipment static metadata
    """
    def __init__(self, datasets_dir: str = DATASETS_DIR):
        self.datasets_dir = datasets_dir
        self.telemetry_df: Optional[pd.DataFrame] = None
        self.fault_labels_df: Optional[pd.DataFrame] = None
        self.rul_history_df: Optional[pd.DataFrame] = None
        self.cmms_history_df: Optional[pd.DataFrame] = None
        self.environment_df: Optional[pd.DataFrame] = None
        self.metadata_df: Optional[pd.DataFrame] = None
        self.preprocessing_stats: Dict[str, Any] = {}

        # Per-unit replay cursor: equipment_id → current row index in telemetry_df
        self._replay_idx: Dict[str, int] = {}

    def load_all(self):
        """Loads and normalizes all 6 CSV datasets."""
        if not os.path.exists(self.datasets_dir):
            return

        # 1. Telemetry
        tele_path = os.path.join(self.datasets_dir, "hvac_telemetry.csv")
        if os.path.exists(tele_path):
            raw_tele = pd.read_csv(tele_path, parse_dates=["timestamp"])
            # Normalize IDs
            raw_tele["unit_id"] = raw_tele["unit_id"].apply(_normalize_id)
            # Rename columns to match DB schema
            raw_tele.rename(columns={
                "unit_id": "equipment_id",
                "temperature_c": "temperature",
                "humidity_pct": "humidity",
                "pressure_bar": "pressure",
                "airflow_m3h": "airflow",
                "vibration_mm_s": "vibration",
                "power_kw": "energy_consumption",
                # Keep extended columns as-is
            }, inplace=True)
            # Derive cooling_efficiency if not present
            if "cooling_efficiency" not in raw_tele.columns:
                raw_tele["cooling_efficiency"] = (
                    raw_tele["energy_consumption"] / raw_tele["energy_consumption"].max()
                ).clip(0.3, 0.98).round(3)
            try:
                clean_tele, self.preprocessing_stats = preprocessing_pipeline.process(raw_tele)
                # Restore extended columns lost by pipeline
                for col in ["fan_speed_pct", "compressor_current_a", "outdoor_temperature_c",
                            "occupancy_pct", "setpoint_c", "operating_mode"]:
                    if col in raw_tele.columns and col not in clean_tele.columns:
                        clean_tele = clean_tele.merge(
                            raw_tele[["equipment_id", "timestamp", col]],
                            on=["equipment_id", "timestamp"], how="left"
                        )
                self.telemetry_df = clean_tele
            except Exception:
                self.telemetry_df = raw_tele

            # Init replay cursors
            for eid in self.telemetry_df["equipment_id"].unique():
                self._replay_idx[eid] = 0

        # 2. Fault Labels
        fault_path = os.path.join(self.datasets_dir, "hvac_fault_labels.csv")
        if os.path.exists(fault_path):
            self.fault_labels_df = pd.read_csv(fault_path, parse_dates=["timestamp"])
            self.fault_labels_df["unit_id"] = self.fault_labels_df["unit_id"].apply(_normalize_id)
            self.fault_labels_df.rename(columns={"unit_id": "equipment_id"}, inplace=True)
            if self.telemetry_df is not None and "fault_type" not in self.telemetry_df.columns:
                self.telemetry_df = self.telemetry_df.merge(
                    self.fault_labels_df[["equipment_id", "timestamp", "fault_type"]],
                    on=["equipment_id", "timestamp"],
                    how="left"
                )

        # 3. RUL History
        rul_path = os.path.join(self.datasets_dir, "hvac_failure_rul_history.csv")
        if os.path.exists(rul_path):
            self.rul_history_df = pd.read_csv(rul_path, parse_dates=["timestamp"])
            self.rul_history_df["unit_id"] = self.rul_history_df["unit_id"].apply(_normalize_id)
            self.rul_history_df.rename(columns={
                "unit_id": "equipment_id",
                "temperature_c": "temperature",
                "airflow_m3h": "airflow",
                "vibration_mm_s": "vibration",
                "days_to_failure": "remaining_useful_life"
            }, inplace=True)
            for col in ["pressure", "energy_consumption", "humidity", "cooling_efficiency"]:
                if col not in self.rul_history_df.columns:
                    self.rul_history_df[col] = (
                        4.0 if col == "pressure" else
                        10.0 if col == "energy_consumption" else
                        50.0 if col == "humidity" else 0.8
                    )

        # 4. CMMS History
        cmms_path = os.path.join(self.datasets_dir, "maintenance_cmms_history.csv")
        if os.path.exists(cmms_path):
            self.cmms_history_df = pd.read_csv(cmms_path, parse_dates=["date"])
            self.cmms_history_df["unit_id"] = self.cmms_history_df["unit_id"].apply(_normalize_id)
            self.cmms_history_df.rename(columns={"unit_id": "equipment_id"}, inplace=True)

        # 5. Building Environment
        env_path = os.path.join(self.datasets_dir, "building_environment.csv")
        if os.path.exists(env_path):
            self.environment_df = pd.read_csv(env_path, parse_dates=["timestamp"])

        # 6. Equipment Metadata
        meta_path = os.path.join(self.datasets_dir, "hvac_equipment_metadata.csv")
        if os.path.exists(meta_path):
            self.metadata_df = pd.read_csv(meta_path)
            self.metadata_df["unit_id"] = self.metadata_df["unit_id"].apply(_normalize_id)
            self.metadata_df.rename(columns={"unit_id": "equipment_id"}, inplace=True)

    # ─────────────────── TELEMETRY REPLAY ───────────────────

    def get_next_telemetry_row(self, equipment_id: str, event: str = "NORMAL", step: int = 0) -> Optional[Dict[str, Any]]:
        """
        Returns the next real telemetry row from the dataset for the given unit.
        If an event condition is active (NORMAL, HIGH_VIBRATION, LOW_AIRFLOW, HIGH_TEMPERATURE, PRESSURE_SPIKE),
        it streams actual sensor records corresponding to that physical state.
        """
        if self.telemetry_df is None:
            self.load_all()
        if self.telemetry_df is None:
            return None

        equipment_id = _normalize_id(equipment_id)
        unit_df = self.telemetry_df[self.telemetry_df["equipment_id"] == equipment_id]
        if unit_df.empty:
            return None

        event_map = {
            "NORMAL": "normal",
            "HIGH_VIBRATION": "high_vibration",
            "LOW_AIRFLOW": "low_airflow",
            "HIGH_TEMPERATURE": "high_temperature",
            "PRESSURE_SPIKE": "pressure_spike",
        }

        # Check for degradation trajectory mode
        if event == "DEGRADATION" and self.rul_history_df is not None:
            rul_unit = self.rul_history_df[self.rul_history_df["equipment_id"] == equipment_id]
            if not rul_unit.empty:
                rul_unit = rul_unit.sort_values("operating_hours").reset_index(drop=True)
                key = f"{equipment_id}_degradation"
                idx = (self._replay_idx.get(key, 0) + step * 10) % len(rul_unit)
                self._replay_idx[key] = idx + 1
                rul_row = rul_unit.iloc[idx].to_dict()

                base_row = unit_df.iloc[0].to_dict()
                base_row["timestamp"] = datetime.utcnow()
                base_row["vibration"] = round(float(rul_row.get("vibration", 2.2)), 2)
                base_row["temperature"] = round(float(rul_row.get("temperature", 24.5)), 2)
                base_row["airflow"] = round(float(rul_row.get("airflow", 850.0)), 1)
                base_row["pressure"] = round(float(base_row.get("pressure", 2.95)), 2)
                base_row["energy_consumption"] = round(float(base_row.get("energy_consumption", 6.5)) + (idx / len(rul_unit)) * 2.5, 2)
                base_row["cooling_efficiency"] = round(max(0.35, float(base_row.get("cooling_efficiency", 0.85)) - (idx / len(rul_unit)) * 0.3), 2)
                base_row["compressor_status"] = "ON"
                base_row["fan_status"] = "ON"
                base_row["simulated_event"] = "DEGRADATION"
                return base_row

        target_fault = event_map.get(event)
        if target_fault and "fault_type" in unit_df.columns:
            matching = unit_df[unit_df["fault_type"] == target_fault]
            if not matching.empty:
                unit_df = matching

        unit_df = unit_df.reset_index(drop=True)
        cursor_key = f"{equipment_id}_{event}"
        idx = self._replay_idx.get(cursor_key, 0) % len(unit_df)
        self._replay_idx[cursor_key] = idx + 1
        row = unit_df.iloc[idx].to_dict()

        row["timestamp"] = datetime.utcnow()
        row["simulated_event"] = event if event != "NORMAL" else "NOMINAL"

        if event == "CRITICAL_SHUTDOWN":
            row["compressor_status"] = "TRIPPED"
            row["fan_status"] = "OFF"
            row["energy_consumption"] = 0.2
            row["cooling_efficiency"] = 0.0

        return row

    def get_latest_telemetry(self, equipment_id: str) -> Optional[Dict[str, Any]]:
        """Returns the latest replayed row for a unit (without advancing the cursor)."""
        if self.telemetry_df is None:
            self.load_all()
        if self.telemetry_df is None:
            return None
        equipment_id = _normalize_id(equipment_id)
        unit_df = self.telemetry_df[self.telemetry_df["equipment_id"] == equipment_id]
        if unit_df.empty:
            return None
        idx = max(0, self._replay_idx.get(equipment_id, 1) - 1) % len(unit_df)
        return unit_df.reset_index(drop=True).iloc[idx].to_dict()

    # ─────────────────── RUL ───────────────────

    def get_rul_for_unit(self, equipment_id: str) -> Dict[str, Any]:
        """
        Returns real RUL data from the failure history CSV.
        """
        if self.rul_history_df is None:
            self.load_all()
        if self.rul_history_df is None:
            return {"rul_days": 45.0, "degradation_index": 0.0, "operating_hours": 0}

        equipment_id = _normalize_id(equipment_id)
        unit_df = self.rul_history_df[self.rul_history_df["equipment_id"] == equipment_id]
        if unit_df.empty:
            return {"rul_days": 45.0, "degradation_index": 0.0, "operating_hours": 0}

        unit_df = unit_df.sort_values("timestamp").reset_index(drop=True)
        tele_rows = 0
        if self.telemetry_df is not None:
            tele_unit = self.telemetry_df[self.telemetry_df["equipment_id"] == equipment_id]
            tele_rows = len(tele_unit)

        cursor = self._replay_idx.get(equipment_id, 0)
        fraction = min(1.0, cursor / max(1, tele_rows))
        row_idx = min(int(fraction * len(unit_df)), len(unit_df) - 1)
        row = unit_df.iloc[row_idx]
        hours = float(row.get("remaining_useful_life", 1080.0))
        return {
            "rul_days": round(hours / 24.0, 1) if hours > 100 else round(hours, 1),
            "degradation_index": float(row.get("degradation_index", 0.0)),
            "operating_hours": int(row.get("operating_hours", 0)),
        }

    def get_rul_trajectory(self, equipment_id: str, limit: int = 60) -> List[Dict[str, Any]]:
        """Returns the degradation trajectory from real failure history for charts."""
        if self.rul_history_df is None:
            self.load_all()
        if self.rul_history_df is None:
            return []
        equipment_id = _normalize_id(equipment_id)
        unit_df = self.rul_history_df[self.rul_history_df["equipment_id"] == equipment_id]
        if unit_df.empty:
            return []
        unit_df = unit_df.sort_values("operating_hours").reset_index(drop=True)
        step = max(1, len(unit_df) // limit)
        sample = unit_df.iloc[::step].head(limit)
        return [
            {
                "timestamp": str(r["timestamp"]),
                "operating_hours": int(r.get("operating_hours", 0)),
                "rul_days": round(float(r.get("remaining_useful_life", 1080.0)) / 24.0, 1),
                "degradation_index": round(float(r.get("degradation_index", 0)), 4),
                "vibration": round(float(r.get("vibration", 2.0)), 2),
                "temperature": round(float(r.get("temperature", 24.0)), 1),
                "airflow": round(float(r.get("airflow", 850.0)), 1)
            }
            for _, r in sample.iterrows()
        ]

    # ─────────────────── CMMS HISTORY ───────────────────

    def get_cmms_records(self, equipment_id: Optional[str] = None) -> List[Dict[str, Any]]:
        """Returns real CMMS history records, optionally filtered by unit."""
        if self.cmms_history_df is None:
            self.load_all()
        if self.cmms_history_df is None:
            return []
        df = self.cmms_history_df.copy()
        if equipment_id:
            df = df[df["equipment_id"] == equipment_id]
        records = []
        for _, r in df.iterrows():
            records.append({
                "maintenance_id": str(r.get("maintenance_id", "")),
                "equipment_id": str(r.get("equipment_id", "")),
                "date": str(r.get("date", "")),
                "maintenance_type": str(r.get("maintenance_type", "")),
                "action": str(r.get("action", "")),
                "component": str(r.get("component", "")),
                "technician_hours": float(r.get("technician_hours", 0)),
                "maintenance_cost": float(r.get("maintenance_cost_eur", 0)),
                "downtime_hours": float(r.get("downtime_hours", 0)),
                "work_order_status": str(r.get("work_order_status", "Completed")),
                "failure_cause": str(r.get("failure_cause", "")),
            })
        return records

    # ─────────────────── ENVIRONMENT ───────────────────

    def get_environment_for_unit(self, equipment_id: str) -> Dict[str, Any]:
        """Returns the latest building environment row for the unit's building."""
        if self.environment_df is None or self.metadata_df is None:
            self.load_all()
        default = {"outdoor_temperature_c": 28.0, "outdoor_humidity_pct": 65.0, "occupancy_pct": 60.0, "co2_ppm": 520.0}
        if self.metadata_df is None or self.environment_df is None:
            return default
        meta_row = self.metadata_df[self.metadata_df["equipment_id"] == equipment_id]
        if meta_row.empty:
            return default
        building_id = meta_row.iloc[0].get("building_id", "Building-A")
        env = self.environment_df[self.environment_df["building_id"] == building_id]
        if env.empty:
            return default
        row = env.sort_values("timestamp").iloc[-1]
        return {
            "outdoor_temperature_c": round(float(row.get("outdoor_temperature_c", 28.0)), 1),
            "outdoor_humidity_pct": round(float(row.get("outdoor_humidity_pct", 65.0)), 1),
            "occupancy_pct": round(float(row.get("occupancy_pct", 60.0)), 1),
            "co2_ppm": round(float(row.get("co2_ppm", 520.0)), 0),
        }

    # ─────────────────── METADATA ───────────────────

    def get_equipment_metadata(self, unit_id: str) -> Dict[str, Any]:
        unit_id = _normalize_id(unit_id)
        if self.metadata_df is None:
            self.load_all()
        if self.metadata_df is not None:
            row = self.metadata_df[self.metadata_df["equipment_id"] == unit_id]
            if not row.empty:
                return row.iloc[0].to_dict()
        return {
            "equipment_id": unit_id,
            "model": "Centrifugal Chiller / AHU-VAV",
            "manufacturer": "Carrier / Trane Industrial",
            "capacity_kw": 45.0,
            "refrigerant_type": "R-410A",
            "installation_date": "2021-01-01",
        }

    # ─────────────────── TRAINING DATA ───────────────────

    def get_training_data_for_fault_classification(self) -> pd.DataFrame:
        """Joins telemetry with ground-truth fault labels, metadata, and environment."""
        if self.telemetry_df is None:
            self.load_all()
        if self.telemetry_df is None or self.fault_labels_df is None:
            return pd.DataFrame()
        df = pd.merge(self.telemetry_df, self.fault_labels_df, on=["timestamp", "equipment_id"], how="inner")
        if self.metadata_df is not None:
            df = pd.merge(df, self.metadata_df[["equipment_id", "building_id"]], on="equipment_id", how="left")
        if self.environment_df is not None and "building_id" in df.columns:
            df = pd.merge(df, self.environment_df, on=["timestamp", "building_id"], how="left")
        return df

    def get_training_data_for_rul(self) -> pd.DataFrame:
        """Returns the RUL degradation trajectory dataset."""
        if self.rul_history_df is None:
            self.load_all()
        return self.rul_history_df.copy() if self.rul_history_df is not None else pd.DataFrame()

    # ─────────────────── CMMS FEEDBACK LOOP ───────────────────

    def append_cmms_feedback(self, record: Dict[str, Any]):
        """Stores completed maintenance result into CMMS dataset loop for model improvement."""
        if self.cmms_history_df is not None:
            new_row = pd.DataFrame([{
                "equipment_id": record.get("equipment_id"),
                "date": record.get("date"),
                "maintenance_type": "Corrective",
                "action": record.get("action_taken"),
                "component": "General",
                "technician_hours": 2.0,
                "maintenance_cost_eur": record.get("maintenance_cost", 450),
                "downtime_hours": 0,
                "work_order_status": record.get("status", "COMPLETED"),
                "failure_cause": record.get("fault", ""),
            }])
            self.cmms_history_df = pd.concat([self.cmms_history_df, new_row], ignore_index=True)

    def get_preprocessing_stats(self) -> Dict[str, Any]:
        if not self.preprocessing_stats:
            self.load_all()
        return preprocessing_pipeline.last_stats


dataset_manager = DatasetManager()
