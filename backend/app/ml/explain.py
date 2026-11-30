import numpy as np
import pandas as pd
from typing import Dict, Any, List
from app.ml.features import engineer_features, FEATURES
from app.ml.training import load_fault

_tree_explainer_cache = {}

def get_shap_explanation(row: Dict[str, Any], predicted_fault: str) -> Dict[str, Any]:
    """
    Computes genuine SHAP values via TreeExplainer for Random Forest or XGBoost models.
    Falls back gracefully and honestly to Domain Contribution Proxy if SHAP or models are unavailable.
    """
    model_data = load_fault()
    if not model_data:
        return _domain_proxy_explanation(row)

    try:
        import shap
        model = model_data["model"]
        algo = model_data.get("algorithm", "TreeModel")
        
        # Cache explainer for high inference speed
        model_id = id(model)
        if model_id not in _tree_explainer_cache:
            _tree_explainer_cache[model_id] = shap.TreeExplainer(model)
        explainer = _tree_explainer_cache[model_id]

        df = engineer_features(pd.DataFrame([row]))
        X = df[FEATURES]
        
        shap_vals = explainer.shap_values(X)
        shap_arr = np.asarray(shap_vals)
        
        # Handle multiclass dimensions:
        # XGBoost output shape: (1, n_features, n_classes) or (n_classes, 1, n_features) or list of classes
        classes = model_data.get("classes", [])
        target_idx = 0
        if predicted_fault in classes:
            target_idx = classes.index(predicted_fault)
            
        if isinstance(shap_vals, list):
            # scikit-learn RF returns list of length n_classes, each of shape (1, n_features)
            target_idx = min(target_idx, len(shap_vals) - 1)
            class_shap = shap_vals[target_idx][0]
        elif shap_arr.ndim == 3:
            if shap_arr.shape[0] == 1 and shap_arr.shape[2] == len(classes):
                class_shap = shap_arr[0, :, target_idx]
            elif shap_arr.shape[1] == 1:
                class_shap = shap_arr[target_idx, 0, :]
            else:
                class_shap = shap_arr[0, :, 0]
        elif shap_arr.ndim == 2:
            class_shap = shap_arr[0]
        else:
            class_shap = shap_arr.flatten()[:len(FEATURES)]
            
        contributions = []
        for feat, val, raw_val in zip(FEATURES, class_shap, X.iloc[0]):
            contributions.append({
                "feature": feat,
                "feature_name": feat.replace("_", " ").title(),
                "value": round(float(val), 4),
                "sensor_value": round(float(raw_val), 2),
                "impact": "increases_risk" if val > 0 else "decreases_risk"
            })
            
        # Sort by absolute SHAP impact
        contributions.sort(key=lambda item: abs(item["value"]), reverse=True)
        top_contributions = contributions[:8]

        return {
            "method": f"SHAP TreeExplainer ({algo})",
            "base_value": round(float(explainer.expected_value[target_idx]) if hasattr(explainer.expected_value, '__len__') else float(explainer.expected_value), 3) if hasattr(explainer, 'expected_value') else 0.0,
            "predicted_fault": predicted_fault,
            "contributions": top_contributions,
            "all_features": contributions
        }

    except Exception as ex:
        # Fallback to domain proxy if SHAP computation encounters an edge case
        proxy = _domain_proxy_explanation(row)
        proxy["fallback_reason"] = f"SHAP calculation fallback: {str(ex)[:80]}"
        return proxy

def _domain_proxy_explanation(row: Dict[str, Any]) -> Dict[str, Any]:
    """
    Honest domain-inspired feature attribution proxy when ML model or SHAP is unavailable.
    """
    temp = float(row.get("temperature", 24.0))
    vib = float(row.get("vibration", 2.0))
    press = float(row.get("pressure", 4.0))
    flow = float(row.get("airflow", 350.0))
    energy = float(row.get("energy_consumption", 10.0))
    eff = float(row.get("cooling_efficiency", 0.8))

    proxy = [
        {"feature": "vibration", "feature_name": "Vibration", "value": round(max(0.0, (vib - 2.5) / 2.5), 3), "sensor_value": vib},
        {"feature": "temperature", "feature_name": "Temperature", "value": round(max(0.0, (temp - 24.0) / 8.0), 3), "sensor_value": temp},
        {"feature": "pressure", "feature_name": "Pressure", "value": round(abs(press - 4.0) / 2.0, 3), "sensor_value": press},
        {"feature": "airflow", "feature_name": "Airflow", "value": round(max(0.0, (350.0 - flow) / 100.0), 3), "sensor_value": flow},
        {"feature": "energy_consumption", "feature_name": "Energy Consumption", "value": round(max(0.0, (energy - 10.0) / 6.0), 3), "sensor_value": energy},
        {"feature": "cooling_efficiency", "feature_name": "Cooling Efficiency", "value": round(max(0.0, (0.8 - eff) / 0.3), 3), "sensor_value": eff}
    ]
    proxy.sort(key=lambda x: abs(x["value"]), reverse=True)
    return {
        "method": "Domain contribution proxy (SHAP unavailable)",
        "base_value": 0.0,
        "predicted_fault": "Unknown",
        "contributions": proxy,
        "all_features": proxy
    }
