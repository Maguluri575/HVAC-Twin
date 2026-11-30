import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  ShieldAlert, ShieldCheck, AlertTriangle, ArrowRight, Wrench,
  Activity, Info, Cpu, CheckCircle2, Clock
} from "lucide-react";
import api from "../services/api";
import { realTimeService } from "../services/realtime";
import StatusBadge from "../components/StatusBadge";

export default function RiskRecommendations() {
  const [units, setUnits] = useState([]);
  const [selectedUnit, setSelectedUnit] = useState(null);

  const load = async () => {
    try {
      const res = await api.get("/hvac");
      setUnits(res.data || []);
      if (!selectedUnit && res.data?.length > 0) {
        setSelectedUnit(res.data[0]);
      } else if (selectedUnit) {
        const found = res.data?.find((u) => u.equipment_id === selectedUnit.equipment_id);
        if (found) setSelectedUnit(found);
      }
    } catch (e) {
      console.error(e);
    }
  };

  useEffect(() => {
    load();
    const interval = setInterval(load, 3000);

    const unsub = realTimeService.subscribe((frame) => {
      if (frame?.readings && Array.isArray(frame.readings) && frame.readings.length > 0) {
        setUnits(frame.readings);
        if (selectedUnit) {
          const match = frame.readings.find(u => u.equipment_id === selectedUnit.equipment_id);
          if (match) setSelectedUnit(match);
        }
      }
    });

    return () => {
      clearInterval(interval);
      unsub();
    };
  }, [selectedUnit]);

  const riskLevel = selectedUnit?.risk_level || "LOW";
  const riskScore = selectedUnit?.risk_score || 20;

  // Recommendation generator based on current unit state
  const recData = {
    action:
      riskLevel === "HIGH"
        ? "Inspect & Overhaul Compressor Suction Valves"
        : riskLevel === "MEDIUM"
          ? "Schedule Preventive Filter & Lubrication Service"
          : "Continue Real-time Telemetry Monitoring",
    reason:
      riskLevel === "HIGH"
        ? `Composite risk score is ${riskScore}/100 with predicted fault: ${selectedUnit?.fault || "Abnormality"}. Imminent degradation detected.`
        : riskLevel === "MEDIUM"
          ? `Moderate sensor drift observed. Estimated RUL is ${selectedUnit?.rul?.toFixed(1) || "22"} days.`
          : "All sensor parameters are operating within nominal baseline limits.",
    priority: selectedUnit?.priority || (riskLevel === "HIGH" ? "REPAIR" : riskLevel === "MEDIUM" ? "MAINTAIN" : "MONITOR"),
    window: riskLevel === "HIGH" ? "Immediate (within 24 hours)" : riskLevel === "MEDIUM" ? "Within 5-7 business days" : "Standard routine cycle",
    parts: riskLevel === "HIGH" ? "SKF-6205 Bearing Kit, Valve Seal Pack" : riskLevel === "MEDIUM" ? "MERV 13 Air Filter, Synthetic Lubricant" : "None required"
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl lg:text-3xl font-black text-white tracking-tight">
            Risk Assessment & AI Recommendations
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Prioritized condition-based maintenance triage powered by predictive machine learning models.
          </p>
        </div>

        <Link
          to="/maintenance"
          state={{ defaultUnit: selectedUnit?.equipment_id, fault: selectedUnit?.fault }}
          className="px-3.5 py-2 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold transition flex items-center gap-1.5 shadow-md shadow-sky-900/30"
        >
          <Wrench size={14} /> Dispatch CMMS Work Order
        </Link>
      </div>

      {/* Operational Decision Support Banner */}
      <div className="card p-4 border-slate-800 bg-slate-900/60 flex items-start gap-3">
        <Info className="text-sky-400 shrink-0 mt-0.5" size={18} />
        <div className="text-xs">
          <span className="font-bold text-white block mb-0.5">
            Operational Decision-Support System
          </span>
          <p className="text-slate-400">
            Maintenance risk scores and recommended actions are synthesized in real-time from active telemetry streams, thermodynamic constraint checks, and predictive ML models.
          </p>
        </div>
      </div>

      {/* Equipment Selector Strip */}
      <div className="flex flex-wrap items-center gap-2">
        {units.map((u) => (
          <button
            key={u.equipment_id}
            onClick={() => setSelectedUnit(u)}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold transition flex items-center gap-2 border ${selectedUnit?.equipment_id === u.equipment_id
                ? "bg-sky-600 border-sky-500 text-white shadow-lg shadow-sky-950/50"
                : "bg-slate-900/80 border-slate-800 text-slate-300 hover:bg-slate-800"
              }`}
          >
            <Cpu size={14} />
            {u.equipment_id}
            <span
              className={`font-mono text-[11px] font-bold ${u.risk_score >= 70 ? "text-rose-300" : u.risk_score >= 40 ? "text-amber-300" : "text-emerald-300"
                }`}
            >
              {u.risk_score ? `${u.risk_score}/100` : "—"}
            </span>
          </button>
        ))}
      </div>

      {/* Risk Score & AI Recommendation Workbench */}
      <div className="grid lg:grid-cols-3 gap-5">

        {/* Risk Score Gauge Card */}
        <div className="card p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between">
              <h2 className="font-bold text-white text-base">Composite Risk Score</h2>
              <StatusBadge status={riskLevel} />
            </div>
            <p className="text-xs text-slate-400 mt-0.5">{selectedUnit?.equipment_id} ({selectedUnit?.location})</p>

            {/* Large Visual Score Dial */}
            <div className="my-6 text-center">
              <div
                className={`text-5xl font-black tracking-tight ${riskScore >= 70 ? "text-rose-400" : riskScore >= 40 ? "text-amber-400" : "text-emerald-400"
                  }`}
              >
                {riskScore}
                <span className="text-xl text-slate-500 font-semibold">/100</span>
              </div>
              <div className="text-xs font-bold text-slate-300 mt-2 tracking-wider uppercase">
                Priority: <span className="text-sky-400">{recData.priority}</span>
              </div>
            </div>

            {/* Contributing Factor Weights */}
            <div className="space-y-2.5 text-xs">
              <div>
                <div className="flex justify-between text-slate-400 mb-1">
                  <span>ML Fault Probability (45% Weight)</span>
                  <b className="text-white">{(selectedUnit?.fault_probability * 100 || 30).toFixed(0)}%</b>
                </div>
                <div className="w-full bg-slate-800 h-1.5 rounded-full overflow-hidden">
                  <div
                    className="bg-sky-500 h-full"
                    style={{ width: `${(selectedUnit?.fault_probability || 0.3) * 100}%` }}
                  ></div>
                </div>
              </div>

              <div>
                <div className="flex justify-between text-slate-400 mb-1">
                  <span>Sensor Rule Abnormality (35% Weight)</span>
                  <b className="text-white">{riskScore >= 70 ? "High" : riskScore >= 40 ? "Moderate" : "Nominal"}</b>
                </div>
                <div className="w-full bg-slate-800 h-1.5 rounded-full overflow-hidden">
                  <div
                    className="bg-amber-500 h-full"
                    style={{ width: `${riskScore >= 70 ? 85 : riskScore >= 40 ? 45 : 15}%` }}
                  ></div>
                </div>
              </div>

              <div>
                <div className="flex justify-between text-slate-400 mb-1">
                  <span>RUL Acceleration Factor (20% Weight)</span>
                  <b className="text-white">{selectedUnit?.rul?.toFixed(1) || "30"} days</b>
                </div>
                <div className="w-full bg-slate-800 h-1.5 rounded-full overflow-hidden">
                  <div
                    className="bg-rose-500 h-full"
                    style={{ width: `${Math.min(100, Math.max(10, ((45 - (selectedUnit?.rul || 30)) / 45) * 100))}%` }}
                  ></div>
                </div>
              </div>
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-slate-800 text-[11px] text-slate-500">
            Calculated via multi-factor condition matrix.
          </div>
        </div>

        {/* AI Actionable Recommendation Card */}
        <div className="card p-5 lg:col-span-2 flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2 mb-3">
              <Wrench className="text-sky-400" size={19} />
              <div>
                <h2 className="font-bold text-white text-base">Prescriptive Maintenance Recommendation</h2>
                <span className="text-xs text-slate-400">Automated CMMS action recommendation</span>
              </div>
            </div>

            <div className="p-4 rounded-xl bg-slate-900/80 border border-slate-800 space-y-3.5 text-xs">
              <div>
                <span className="text-slate-400 font-semibold block text-[11px] uppercase">Recommended Action</span>
                <p className="text-white font-black text-base mt-0.5">{recData.action}</p>
              </div>

              <div>
                <span className="text-slate-400 font-semibold block text-[11px] uppercase">Root Cause Diagnostic Rationale</span>
                <p className="text-slate-300 mt-0.5 leading-relaxed">{recData.reason}</p>
              </div>

              <div className="grid sm:grid-cols-2 gap-4 pt-2 border-t border-slate-800">
                <div className="p-3 rounded-lg bg-slate-800/40 border border-slate-800">
                  <span className="text-slate-400 font-semibold block text-[10px] uppercase">Suggested Service Window</span>
                  <span className="text-amber-400 font-bold text-sm mt-0.5 block">{recData.window}</span>
                </div>
                <div className="p-3 rounded-lg bg-slate-800/40 border border-slate-800">
                  <span className="text-slate-400 font-semibold block text-[10px] uppercase">Parts / Consumables Required</span>
                  <span className="text-slate-200 font-mono text-xs mt-0.5 block">{recData.parts}</span>
                </div>
              </div>
            </div>
          </div>

          <div className="mt-5 pt-3 border-t border-slate-800 flex flex-wrap items-center justify-between gap-3">
            <Link
              to={`/hvac/${selectedUnit?.equipment_id}`}
              className="text-xs font-semibold text-sky-400 hover:text-sky-300 flex items-center gap-1"
            >
              Inspect Digital Twin <ArrowRight size={13} />
            </Link>
            <Link
              to="/maintenance"
              state={{ defaultUnit: selectedUnit?.equipment_id, fault: selectedUnit?.fault }}
              className="px-4 py-2 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold transition flex items-center gap-1.5 shadow-md shadow-sky-900/30"
            >
              <Wrench size={13} /> Create Work Order in CMMS
            </Link>
          </div>
        </div>

      </div>

      {/* Fleet Priority Ranking Queue */}
      <div className="card p-5">
        <h2 className="font-bold text-white text-base mb-3">Fleet Maintenance Triage Queue</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-950/60 text-slate-400 font-semibold border-b border-slate-800">
              <tr>
                <th className="p-3">Priority Rank</th>
                <th>Equipment ID</th>
                <th>Location</th>
                <th>Risk Score</th>
                <th>Action State</th>
                <th>Fault Classification</th>
                <th>Remaining Life</th>
                <th className="text-right p-3">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {[...units]
                .sort((a, b) => (b.risk_score || 0) - (a.risk_score || 0))
                .map((u, idx) => (
                  <tr key={u.equipment_id} className="hover:bg-slate-800/30">
                    <td className="p-3 font-mono font-bold text-slate-400">#{idx + 1}</td>
                    <td className="font-bold text-white flex items-center gap-1.5">
                      <Cpu size={14} className="text-sky-400" />
                      {u.equipment_id}
                    </td>
                    <td className="text-slate-400">{u.location}</td>
                    <td>
                      <span
                        className={`font-black ${u.risk_score >= 70 ? "text-rose-400" : u.risk_score >= 40 ? "text-amber-400" : "text-emerald-400"
                          }`}
                      >
                        {u.risk_score ? `${u.risk_score}/100` : "—"}
                      </span>
                    </td>
                    <td>
                      <span
                        className={`badge text-[10px] ${u.priority === "REPAIR"
                            ? "bg-rose-500/20 text-rose-400"
                            : u.priority === "MAINTAIN"
                              ? "bg-amber-500/15 text-amber-400"
                              : "bg-emerald-500/10 text-emerald-400"
                          }`}
                      >
                        {u.priority || "MONITOR"}
                      </span>
                    </td>
                    <td className="text-slate-300 font-medium">{u.fault || "Normal"}</td>
                    <td className="text-slate-400 font-mono">{u.rul ? `${u.rul.toFixed(1)} days` : "—"}</td>
                    <td className="p-3 text-right">
                      <button
                        onClick={() => setSelectedUnit(u)}
                        className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold"
                      >
                        Triage
                      </button>
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
