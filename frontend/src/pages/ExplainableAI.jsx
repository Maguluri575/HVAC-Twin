import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  BrainCircuit, Info, Cpu, ArrowRight, Layers, Sparkles, CheckCircle2,
  HelpCircle, Zap
} from "lucide-react";
import api from "../services/api";
import ShapChart from "../components/ShapChart";
import StatusBadge from "../components/StatusBadge";

export default function ExplainableAI() {
  const [units, setUnits] = useState([]);
  const [selectedUnit, setSelectedUnit] = useState("HVAC-003");
  const [detail, setDetail] = useState(null);
  const [loading, setLoading] = useState(true);

  const fetchUnits = async () => {
    try {
      const res = await api.get("/hvac");
      setUnits(res.data || []);
      if (!selectedUnit && res.data?.length > 0) {
        setSelectedUnit(res.data[0].equipment_id);
      }
    } catch (e) {
      console.error(e);
    }
  };

  const fetchDetail = async () => {
    if (!selectedUnit) return;
    try {
      const res = await api.get(`/hvac/${selectedUnit}`);
      setDetail(res.data);
      setLoading(false);
    } catch (e) {
      console.error(e);
    }
  };

  useEffect(() => {
    fetchUnits();
  }, []);

  useEffect(() => {
    fetchDetail();
    const interval = setInterval(fetchDetail, 5000);
    return () => clearInterval(interval);
  }, [selectedUnit]);

  const explanation = detail?.explanation;
  const fp = detail?.fault_prediction;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl lg:text-3xl font-black text-white tracking-tight">
              Explainable AI (SHAP Framework)
            </h1>
            <span className="badge bg-indigo-500/15 text-indigo-300 border border-indigo-500/30 text-xs">
              Game-Theoretic Interpretability
            </span>
          </div>
          <p className="text-xs text-slate-400 mt-1">
            Understanding why machine learning models predict specific HVAC anomalies using Shapley additive feature values.
          </p>
        </div>

        <Link
          to={`/hvac/${selectedUnit}`}
          className="px-3.5 py-2 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold transition flex items-center gap-1.5 shadow-md shadow-sky-900/30"
        >
          <Cpu size={14} /> Open Unit Digital Twin
        </Link>
      </div>

      {/* Equipment Selector Strip */}
      <div className="flex flex-wrap items-center gap-2">
        {units.map((u) => (
          <button
            key={u.equipment_id}
            onClick={() => setSelectedUnit(u.equipment_id)}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold transition flex items-center gap-2 border ${
              selectedUnit === u.equipment_id
                ? "bg-indigo-600 border-indigo-500 text-white shadow-lg shadow-indigo-950/50"
                : "bg-slate-900/80 border-slate-800 text-slate-300 hover:bg-slate-800"
            }`}
          >
            <Cpu size={14} />
            {u.equipment_id}
            <span className="text-[10px] text-indigo-200">({u.fault || "Normal"})</span>
          </button>
        ))}
      </div>

      {/* Overview Context Card */}
      <div className="grid md:grid-cols-3 gap-4">
        <div className="card p-4">
          <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider block">Inspected Equipment</span>
          <b className="text-xl font-black text-white mt-1 block">{selectedUnit}</b>
          <span className="text-xs text-slate-400">{detail?.location || "Facility Area"}</span>
        </div>

        <div className="card p-4">
          <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider block">Predicted Fault Class</span>
          <div className="flex items-center gap-2 mt-1">
            <b className="text-xl font-bold text-white">{fp?.predicted_fault || "Normal"}</b>
            <StatusBadge status={fp?.predicted_fault === "Normal" ? "Healthy" : "Warning"} />
          </div>
          <span className="text-xs text-slate-400">Confidence: {(fp?.confidence * 100 || 80).toFixed(0)}%</span>
        </div>

        <div className="card p-4">
          <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider block">SHAP Engine</span>
          <b className="text-sm font-mono text-indigo-300 mt-1 block truncate">
            {explanation?.method || "TreeExplainer"}
          </b>
          <span className="text-[10px] text-slate-500">Exact additive local attributions</span>
        </div>
      </div>

      {/* Interactive SHAP Waterfall / Bar Visualization */}
      <ShapChart explanation={explanation} predictedFault={fp?.predicted_fault} />

      {/* Feature Attribution Breakdown Table */}
      <div className="card p-5">
        <h2 className="font-bold text-white text-base mb-3">Feature Contribution Analysis Table</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-950/60 text-slate-400 font-semibold border-b border-slate-800">
              <tr>
                <th className="p-3">Rank</th>
                <th>Feature Name</th>
                <th>Measured Sensor Value</th>
                <th>SHAP Value (Φ)</th>
                <th>Directional Impact</th>
                <th>Engineering Explanation</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {(explanation?.contributions || []).map((c, idx) => {
                const isPositive = c.value > 0;
                return (
                  <tr key={idx} className="hover:bg-slate-800/30">
                    <td className="p-3 font-mono text-slate-500">#{idx + 1}</td>
                    <td className="font-bold text-white">{c.feature_name || c.feature}</td>
                    <td className="font-mono text-slate-300 font-bold">{c.sensor_value}</td>
                    <td className="font-mono">
                      <span className={isPositive ? "text-rose-400 font-bold" : "text-cyan-400 font-bold"}>
                        {isPositive ? `+${c.value.toFixed(4)}` : c.value.toFixed(4)}
                      </span>
                    </td>
                    <td>
                      <span
                        className={`badge text-[10px] ${
                          isPositive ? "bg-rose-500/20 text-rose-400" : "bg-cyan-500/15 text-cyan-400"
                        }`}
                      >
                        {isPositive ? "Increases Fault Risk" : "Normalizes Condition"}
                      </span>
                    </td>
                    <td className="text-slate-400">
                      {isPositive
                        ? `Sensor exceeds normal baseline, driving model toward ${fp?.predicted_fault || "Fault"}.`
                        : "Sensor remains in safe operating window, restraining false alarm."}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
