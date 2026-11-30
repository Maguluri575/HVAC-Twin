import pandas as pd
import numpy as np

FEATURES = [
    "temperature", "pressure", "airflow", "vibration", "energy_consumption", "humidity",
    "cooling_efficiency", "temp_deviation", "pressure_deviation", "airflow_deviation",
    "vibration_rate", "energy_efficiency", "temp_rate_of_change", "pressure_rate_of_change",
    "vibration_trend", "load_factor"
]

def engineer_features(df: pd.DataFrame) -> pd.DataFrame:
    """
    Domain-inspired Feature Engineering Pipeline for HVAC Diagnostics:
    
    1. temp_deviation: Absolute delta from target comfort setpoint (24.0°C).
    2. pressure_deviation: Delta from standard suction/discharge equilibrium (4.0 bar).
    3. airflow_deviation: Delta from standard design airflow rate (350.0 m3/h).
    4. vibration_rate: 1st-order temporal difference in bearing/motor vibration.
    5. energy_efficiency: Cooling efficiency output per unit energy consumed.
    6. temp_rate_of_change: Rate of thermal change indicating thermal shock or cooling loss.
    7. pressure_rate_of_change: Dynamic refrigerant pressure fluctuation rate.
    8. vibration_trend: Rolling/cumulative mechanical instability marker.
    9. load_factor: Dynamic ratio of energy consumption relative to base rated power (10 kW).
    """
    out = df.copy()
    if "timestamp" in out.columns:
        out["timestamp"] = pd.to_datetime(out["timestamp"], errors="coerce")

    for col in ["temperature", "pressure", "airflow", "vibration", "energy_consumption", "humidity", "cooling_efficiency"]:
        if col in out.columns:
            out[col] = pd.to_numeric(out[col], errors="coerce").fillna(0.0)
        else:
            out[col] = 0.0

    if "equipment_id" in out.columns and "timestamp" in out.columns:
        out = out.sort_values(["equipment_id", "timestamp"]).reset_index(drop=True)

    # 1. Deviations from nominal engineering operating baselines
    out["temp_deviation"] = (out["temperature"] - 24.0).abs()
    out["pressure_deviation"] = (out["pressure"] - 4.0).abs()
    out["airflow_deviation"] = (out["airflow"] - 350.0).abs()

    # 2. Rates of change / temporal shifts
    if "equipment_id" in out.columns and len(out) > 1:
        out["vibration_rate"] = out.groupby("equipment_id")["vibration"].diff().fillna(0.0)
        out["temp_rate_of_change"] = out.groupby("equipment_id")["temperature"].diff().fillna(0.0)
        out["pressure_rate_of_change"] = out.groupby("equipment_id")["pressure"].diff().fillna(0.0)
        out["vibration_trend"] = out.groupby("equipment_id")["vibration"].transform(lambda s: s.rolling(3, min_periods=1).mean() - s.mean()).fillna(0.0)
    else:
        out["vibration_rate"] = 0.0
        out["temp_rate_of_change"] = 0.0
        out["pressure_rate_of_change"] = 0.0
        out["vibration_trend"] = 0.0

    # 3. Efficiency & Load Ratios
    out["energy_efficiency"] = out["cooling_efficiency"] / out["energy_consumption"].clip(lower=0.1)
    out["load_factor"] = out["energy_consumption"] / 10.0

    # Ensure all required features are present and non-null
    for col in FEATURES:
        if col not in out.columns:
            out[col] = 0.0

    return out.fillna(0.0)
