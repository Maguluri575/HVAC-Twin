from pathlib import Path
import json, joblib, numpy as np, pandas as pd
from datetime import datetime
from sklearn.ensemble import RandomForestClassifier, RandomForestRegressor, GradientBoostingRegressor
from sklearn.preprocessing import LabelEncoder
from sklearn.metrics import accuracy_score, precision_recall_fscore_support, mean_absolute_error, mean_squared_error
from sklearn.model_selection import train_test_split
from xgboost import XGBClassifier

from app.ml.features import engineer_features, FEATURES
from app.preprocessing.pipeline import preprocessing_pipeline

# Ensure MODEL_DIR exists
MODEL_DIR = Path("backend/models") if Path("backend").exists() else Path("models")
MODEL_DIR.mkdir(parents=True, exist_ok=True)

ACTIVE_MODEL_CONFIG = MODEL_DIR / "active_config.json"

FAULT_MAP = {
    "NORMAL": "Normal",
    "AIRFLOW_FAULT": "Airflow Fault",
    "PRESSURE_FAULT": "Pressure Fault",
    "TEMPERATURE_FAULT": "Temperature Fault",
    "COMPRESSOR_FAULT": "Compressor Fault",
    "FAN_FAULT": "Fan Fault",
    "EFFICIENCY_FAULT": "Efficiency Fault",
}

def get_active_model_name() -> str:
    if ACTIVE_MODEL_CONFIG.exists():
        try:
            cfg = json.loads(ACTIVE_MODEL_CONFIG.read_text())
            return cfg.get("active_fault_model", "Random Forest")
        except Exception:
            pass
    return "Random Forest"

def set_active_model_name(name: str):
    ACTIVE_MODEL_CONFIG.write_text(json.dumps({"active_fault_model": name}))

def train_fault_model(df: pd.DataFrame, algorithm: str = "random_forest") -> dict:
    """
    Train Fault Classification model using either Random Forest or XGBoost.
    Cleans via preprocessing pipeline and engineers HVAC domain features.
    """
    cleaned_df, _ = preprocessing_pipeline.process(df)
    x = engineer_features(cleaned_df)
    
    # Map target classes
    raw_y = x.get("fault_type", pd.Series(["NORMAL"] * len(x)))
    y_mapped = raw_y.fillna("NORMAL").astype(str).map(lambda v: FAULT_MAP.get(str(v).upper(), str(v)))
    
    X = x[FEATURES]
    
    # Stratified split if sufficient data per class
    y_counts = y_mapped.value_counts()
    min_count = y_counts.min() if len(y_counts) > 0 else 0
    strat = y_mapped if (y_mapped.nunique() > 1 and min_count >= 2) else None
    
    Xtr, Xte, ytr, yte = train_test_split(X, y_mapped, test_size=0.25, random_state=42, stratify=strat)
    
    if algorithm.lower() in ["xgboost", "xgb"]:
        le = LabelEncoder()
        ytr_enc = le.fit_transform(ytr)
        yte_enc = le.transform(yte)
        
        model = XGBClassifier(
            n_estimators=160,
            max_depth=5,
            learning_rate=0.08,
            random_state=42,
            eval_metric="mlogloss"
        )
        model.fit(Xtr, ytr_enc)
        pred_enc = model.predict(Xte)
        pred = le.inverse_transform(pred_enc)
        
        p, r, f, _ = precision_recall_fscore_support(yte, pred, average="weighted", zero_division=0)
        acc = accuracy_score(yte, pred)
        
        model_artifact = {
            "model": model,
            "encoder": le,
            "classes": le.classes_.tolist(),
            "features": FEATURES,
            "algorithm": "XGBoost"
        }
        joblib.dump(model_artifact, MODEL_DIR / "fault_xgb.joblib")
        
        return {
            "model_name": "XGBoost",
            "version": f"xgb-{datetime.utcnow().strftime('%m%d.%H%M')}",
            "dataset_size": len(cleaned_df),
            "accuracy": round(float(acc), 4),
            "precision": round(float(p), 4),
            "recall": round(float(r), 4),
            "f1": round(float(f), 4),
            "status": "READY"
        }
    else:
        # Random Forest Default
        model = RandomForestClassifier(n_estimators=180, random_state=42, class_weight="balanced")
        model.fit(Xtr, ytr)
        pred = model.predict(Xte)
        
        p, r, f, _ = precision_recall_fscore_support(yte, pred, average="weighted", zero_division=0)
        acc = accuracy_score(yte, pred)
        
        model_artifact = {
            "model": model,
            "classes": model.classes_.tolist(),
            "features": FEATURES,
            "algorithm": "Random Forest"
        }
        joblib.dump(model_artifact, MODEL_DIR / "fault_rf.joblib")
        
        return {
            "model_name": "Random Forest",
            "version": f"rf-{datetime.utcnow().strftime('%m%d.%H%M')}",
            "dataset_size": len(cleaned_df),
            "accuracy": round(float(acc), 4),
            "precision": round(float(p), 4),
            "recall": round(float(r), 4),
            "f1": round(float(f), 4),
            "status": "READY"
        }

def train_rul_model(df: pd.DataFrame) -> dict:
    """
    Train Remaining Useful Life (RUL) regression model.
    Clearly labeled as Prototype/Estimated prediction.
    """
    cleaned_df, _ = preprocessing_pipeline.process(df)
    x = engineer_features(cleaned_df)
    if "remaining_useful_life" not in x:
        raise ValueError("Dataset requires 'remaining_useful_life' column for RUL model training.")
    
    X = x[FEATURES]
    y = pd.to_numeric(x["remaining_useful_life"], errors="coerce").fillna(0.0)
    
    Xtr, Xte, ytr, yte = train_test_split(X, y, test_size=0.25, random_state=42)
    
    # Train Gradient Boosted Regressor for smooth non-linear degradation tracking
    model = GradientBoostingRegressor(n_estimators=160, max_depth=4, learning_rate=0.08, random_state=42)
    model.fit(Xtr, ytr)
    pred = model.predict(Xte)
    
    mae = mean_absolute_error(yte, pred)
    rmse = mean_squared_error(yte, pred) ** 0.5
    
    model_artifact = {
        "model": model,
        "features": FEATURES,
        "prototype": True,
        "algorithm": "Gradient Boosting (RUL Prototype)"
    }
    joblib.dump(model_artifact, MODEL_DIR / "rul_model.joblib")
    # Also save as legacy rul_rf.joblib if needed
    joblib.dump(model_artifact, MODEL_DIR / "rul_rf.joblib")
    
    return {
        "model_name": "RUL Prototype (Gradient Boosting)",
        "version": f"rul-gb-{datetime.utcnow().strftime('%m%d.%H%M')}",
        "dataset_size": len(cleaned_df),
        "mae": round(float(mae), 2),
        "rmse": round(float(rmse), 2),
        "status": "PROTOTYPE_ESTIMATE"
    }

def load_fault(algorithm: str = None):
    if algorithm is None:
        algorithm = get_active_model_name()
        
    if "xgb" in str(algorithm).lower():
        p = MODEL_DIR / "fault_xgb.joblib"
        if p.exists():
            return joblib.load(p)
            
    # Default to RF if available
    p = MODEL_DIR / "fault_rf.joblib"
    if p.exists():
        return joblib.load(p)
        
    # Check if XGB exists as fallback
    p_xgb = MODEL_DIR / "fault_xgb.joblib"
    if p_xgb.exists():
        return joblib.load(p_xgb)
        
    return None

def load_rul():
    p = MODEL_DIR / "rul_model.joblib"
    if p.exists():
        return joblib.load(p)
    p_legacy = MODEL_DIR / "rul_rf.joblib"
    if p_legacy.exists():
        return joblib.load(p_legacy)
    return None
