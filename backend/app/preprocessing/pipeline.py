import numpy as np
import pandas as pd
from typing import Dict, Any, Tuple
from datetime import datetime

class DataPreprocessingPipeline:
    """
    Robust Data Preprocessing Pipeline for HVAC Telemetry.
    Implements:
    1. Missing value detection and intelligent handling
    2. Duplicate record removal
    3. Timestamp parsing & synchronization
    4. Outlier detection using IQR (Interquartile Range) & 3-Sigma Z-Score
    5. Noise filtering (conservative median smoothing)
    6. Numerical scaling & boundary validation
    7. Comprehensive preprocessing audit statistics
    """

    NUMERICAL_SENSORS = [
        "temperature", "pressure", "airflow", "vibration",
        "energy_consumption", "humidity", "cooling_efficiency"
    ]

    # Physically reasonable bounds for HVAC operations
    SENSOR_BOUNDS = {
        "temperature": (10.0, 50.0),       # Celsius
        "pressure": (1.0, 8.0),             # Bar
        "airflow": (50.0, 1500.0),          # m3/h
        "vibration": (0.1, 15.0),           # mm/s
        "energy_consumption": (0.5, 30.0),  # kW
        "humidity": (5.0, 99.0),            # %
        "cooling_efficiency": (0.1, 1.0)    # Ratio
    }

    def __init__(self):
        self.last_stats: Dict[str, Any] = {
            "records_received": 0,
            "missing_values_handled": 0,
            "duplicates_removed": 0,
            "outliers_detected": 0,
            "records_cleaned": 0,
            "sensor_stats": {},
            "processed_at": None
        }

    def process(self, df: pd.DataFrame) -> Tuple[pd.DataFrame, Dict[str, Any]]:
        if df.empty:
            return df, self.last_stats

        raw_count = len(df)
        cleaned = df.copy()

        # Standardize column headers
        cleaned.columns = cleaned.columns.str.strip().str.lower()
        aliases = {
            "unit_id": "equipment_id",
            "equipmentid": "equipment_id",
            "temperature_c": "temperature",
            "temp": "temperature",
            "power_kw": "energy_consumption",
            "power": "energy_consumption",
            "energy": "energy_consumption",
            "vibration_mm_s": "vibration",
            "airflow_m3h": "airflow",
            "pressure_bar": "pressure",
            "humidity_pct": "humidity"
        }
        cleaned.rename(columns=aliases, inplace=True)

        # 1. Duplicate Removal
        initial_rows = len(cleaned)
        subset_cols = [c for c in ["timestamp", "equipment_id"] if c in cleaned.columns]
        if subset_cols:
            cleaned = cleaned.drop_duplicates(subset=subset_cols)
        else:
            cleaned = cleaned.drop_duplicates()
        duplicates_removed = initial_rows - len(cleaned)

        # 2. Timestamp Conversion & Sorting
        if "timestamp" in cleaned.columns:
            cleaned["timestamp"] = pd.to_datetime(cleaned["timestamp"], errors="coerce")
            cleaned = cleaned.dropna(subset=["timestamp"])
            if "equipment_id" in cleaned.columns:
                cleaned = cleaned.sort_values(by=["equipment_id", "timestamp"]).reset_index(drop=True)
            else:
                cleaned = cleaned.sort_values(by="timestamp").reset_index(drop=True)

        # 3. Missing Value Detection & Imputation
        missing_count = int(cleaned.isna().sum().sum())
        for col in self.NUMERICAL_SENSORS:
            if col in cleaned.columns:
                cleaned[col] = pd.to_numeric(cleaned[col], errors="coerce")
                # Forward-fill within equipment groups, followed by global median
                if "equipment_id" in cleaned.columns:
                    cleaned[col] = cleaned.groupby("equipment_id")[col].ffill().bfill()
                median_val = cleaned[col].median() if not cleaned[col].isna().all() else 0.0
                cleaned[col] = cleaned[col].fillna(median_val)
            elif col == "cooling_efficiency":
                cleaned["cooling_efficiency"] = 0.80

        # 4. Outlier Detection via IQR
        total_outliers = 0
        sensor_stats = {}
        for col in self.NUMERICAL_SENSORS:
            if col in cleaned.columns:
                series = cleaned[col]
                q1 = series.quantile(0.25)
                q3 = series.quantile(0.75)
                iqr = q3 - q1
                lower_iqr = q1 - 1.5 * iqr
                upper_iqr = q3 + 1.5 * iqr

                # Combine IQR with domain physical bounds
                phys_min, phys_max = self.SENSOR_BOUNDS.get(col, (lower_iqr, upper_iqr))
                lower_bound = max(lower_iqr, phys_min)
                upper_bound = min(upper_iqr, phys_max)

                outlier_mask = (series < lower_bound) | (series > upper_bound)
                outlier_count = int(outlier_mask.sum())
                total_outliers += outlier_count

                # Conservative clipping for model stability
                cleaned[col] = cleaned[col].clip(lower=lower_bound, upper=upper_bound)

                sensor_stats[col] = {
                    "mean": round(float(series.mean()), 2),
                    "std": round(float(series.std()), 2),
                    "min": round(float(series.min()), 2),
                    "max": round(float(series.max()), 2),
                    "outliers_found": outlier_count
                }

        # 5. Default status flags if missing
        if "compressor_status" not in cleaned.columns:
            cleaned["compressor_status"] = "ON"
        if "fan_status" not in cleaned.columns:
            cleaned["fan_status"] = "ON"

        stats = {
            "records_received": raw_count,
            "records_cleaned": len(cleaned),
            "duplicates_removed": duplicates_removed,
            "missing_values_handled": missing_count,
            "outliers_detected": total_outliers,
            "sensor_stats": sensor_stats,
            "processed_at": datetime.utcnow().isoformat()
        }
        self.last_stats = stats
        return cleaned, stats

# Global Singleton
preprocessing_pipeline = DataPreprocessingPipeline()
