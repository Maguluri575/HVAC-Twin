import React, { useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import {
  Cpu, Thermometer, Gauge, Wind, Zap, Activity, ShieldAlert,
  Wrench, ArrowLeft, Clock, AlertTriangle, CheckCircle2, ChevronRight
} from "lucide-react";
import {
  ResponsiveContainer, LineChart, Line, XAxis, YAxis, Tooltip, Legend
} from "recharts";
import api from "../services/api";
import { realTimeService } from "../services/realtime";
import StatusBadge from "../components/StatusBadge";
import DigitalTwinDiagram from "../components/DigitalTwinDiagram";
import ShapChart from "../components/ShapChart";

export default function EquipmentDetail() {
  const { id } = useParams();
  const [data, setData] = useState(null);
  const [timeHorizon, setTimeHorizon] = useState(60); // minutes
  const [sensorHistory, setSensorHistory] = useState([]);

  const load = async () => {
    try {
      // Fire both requests concurrently — don't await sequentially
      const [res, histRes] = await Promise.all([
        api.get(`/hvac/${id}`),
        api.get(`/hvac/${id}/sensor-data?minutes=${timeHorizon}`)
      ]);
      setData(res.data);
      setSensorHistory(histRes.data || []);
    } catch (e) {
      console.error(e);
    }
  };

  useEffect(() => {
    load();
    const interval = setInterval(load, 2500);

    const unsub = realTimeService.subscribe((frame) => {
      if (frame?.readings) {
        const match = frame.readings.find(r => r.equipment_id === id);
        if (match && match.data) {
          setData(prev => prev ? {
            ...prev,
            data: match.data,
            fault_prediction: { ...prev.fault_prediction, predicted_fault: match.fault, probability: match.fault_probability },
            rul: { ...prev.rul, rul_days: match.rul, status: match.rul_status },
            risk: { ...prev.risk, risk_score: match.risk_score, risk_level: match.risk_level, priority: match.priority }
          } : prev);
        }
      }
    });

    return () => {
      clearInterval(interval);
      unsub();
    };
  }, [id, timeHorizon]);

  if (!data || !data.data) {
    return (
      <div className="card p-8 text-center max-w-lg mx-auto mt-12">
        <AlertTriangle className="text-amber-400 mx-auto mb-3" size={32} />
        <h2 className="text-lg font-bold text-white">No Telemetry Stream Detected</h2>
        <p className="text-xs text-slate-400 mt-2">
          Equipment {id} has no live sensor data. Ensure the simulator is started from Settings.
        </p>
        <Link
          to="/settings"
          className="mt-4 inline-block px-4 py-2 rounded-lg bg-sky-600 text-white font-bold text-xs"
        >
          Start Simulator
        </Link>
      </div>
    );
  }

  const { data: telemetry, fault_prediction: fp, rul: rr, risk: rk, explanation: ex, recommendation: rec, metadata, environment } = data;

  return (
    <div className="space-y-6">
      {/* Breadcrumb & Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs text-slate-400 mb-1">
            <Link to="/hvac" className="hover:text-white flex items-center gap-1">
              <ArrowLeft size={13} /> Fleet Registry
            </Link>
            <ChevronRight size={12} />
            <span className="text-white font-semibold">{id}</span>
          </div>

          <div className="flex items-center gap-3">
            <h1 className="text-2xl lg:text-3xl font-black text-white tracking-tight">{id}</h1>
            <StatusBadge status={rk?.risk_level === "HIGH" ? "Critical" : rk?.risk_level === "MEDIUM" ? "Warning" : "Healthy"} />
          </div>
          <p className="text-xs text-slate-400 mt-0.5">
            {data.location} · {metadata?.manufacturer || "Industrial Chiller"} ({metadata?.model || "VAV-DX"})
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <Link
            to="/maintenance"
            state={{ defaultUnit: id, fault: fp?.predicted_fault }}
            className="px-3.5 py-2 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold transition flex items-center gap-1.5 shadow-md shadow-sky-900/30"
          >
            <Wrench size={14} /> Create Work Order
          </Link>
        </div>
      </div>

      {/* 4 Summary Indicator Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3.5">
        <div className="card p-4">
          <div className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">Fault Condition</div>
          <div className="text-xl font-bold text-white mt-1.5">{fp?.predicted_fault || "Normal"}</div>
          <div className="text-xs text-slate-400 mt-0.5">
            Confidence: <b className="text-white">{(fp?.confidence * 100).toFixed(0)}%</b> ({fp?.model_name || "ML"})
          </div>
        </div>

        <div className="card p-4">
          <div className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">Remaining Useful Life</div>
          <div className="text-xl font-bold text-sky-400 mt-1.5">
            {rr?.rul_days ? `${rr.rul_days.toFixed(1)} days` : "—"}
          </div>
          <div className="text-[10px] text-slate-500 mt-0.5">ML Lifetime Degradation Estimate</div>
        </div>

        <div className="card p-4">
          <div className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">Composite Risk</div>
          <div className="text-xl font-bold mt-1.5 flex items-baseline gap-2">
            <span
              className={
                rk?.risk_score >= 70 ? "text-rose-400" : rk?.risk_score >= 40 ? "text-amber-400" : "text-emerald-400"
              }
            >
              {rk?.risk_score || 0}/100
            </span>
            <span className="text-xs font-semibold text-slate-400">({rk?.priority || "MONITOR"})</span>
          </div>
          <div className="text-[10px] text-slate-500 mt-0.5">Weighted physical & ML risk factor</div>
        </div>

        <div className="card p-4 border-indigo-900/40 bg-indigo-950/10">
          <div className="text-[11px] font-semibold text-indigo-300 uppercase tracking-wider">CMMS Action</div>
          <div className="text-sm font-bold text-white mt-1.5 truncate">
            {rec?.action || "Routine Monitoring"}
          </div>
          <div className="text-[10px] text-indigo-400 mt-0.5">{rec?.suggested_maintenance_window || "Nominal"}</div>
        </div>
      </div>

      {/* Main Digital Twin Schematic */}
      <DigitalTwinDiagram data={telemetry} equipmentId={id} location={data.location} />

      {/* Sensor Trends & SHAP Explainability Row */}
      <div className="grid lg:grid-cols-2 gap-5">
        
        {/* Historical Sensor Trends */}
        <div className="card p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <div>
              <h2 className="font-bold text-white text-base">Real-Time Sensor Telemetry</h2>
              <p className="text-xs text-slate-400">Dynamic trends for Temperature, Vibration & Power</p>
            </div>

            {/* Time Window Buttons */}
            <div className="flex items-center gap-1 bg-slate-900 p-1 rounded-lg border border-slate-800 text-xs">
              {[
                { label: "1m", value: 1 },
                { label: "5m", value: 5 },
                { label: "1h", value: 60 },
                { label: "24h", value: 1440 }
              ].map((t) => (
                <button
                  key={t.label}
                  onClick={() => setTimeHorizon(t.value)}
                  className={`px-2 py-1 rounded font-bold transition ${
                    timeHorizon === t.value ? "bg-sky-600 text-white" : "text-slate-400 hover:text-white"
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={sensorHistory} margin={{ top: 5, right: 10, left: -20, bottom: 5 }}>
                <XAxis dataKey="timestamp" stroke="#475569" tick={false} />
                <YAxis stroke="#64748b" tick={{ fontSize: 11 }} />
                <Tooltip
                  contentStyle={{ backgroundColor: "#0f172a", borderColor: "#334155", borderRadius: "10px", fontSize: "12px" }}
                />
                <Legend wrapperStyle={{ fontSize: "11px", paddingTop: "10px" }} />
                <Line type="monotone" dataKey="temperature" name="Temp (°C)" stroke="#f43f5e" dot={false} strokeWidth={2} />
                <Line type="monotone" dataKey="vibration" name="Vibration (mm/s)" stroke="#10b981" dot={false} strokeWidth={2} />
                <Line type="monotone" dataKey="energy_consumption" name="Energy (kW)" stroke="#38bdf8" dot={false} strokeWidth={2} />
                <Line type="monotone" dataKey="pressure" name="Pressure (bar)" stroke="#fb923c" dot={false} strokeWidth={1.5} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* SHAP Explanation */}
        <ShapChart explanation={ex} predictedFault={fp?.predicted_fault} />

      </div>

      {/* Environmental Context & AI Recommendation Row */}
      <div className="grid lg:grid-cols-3 gap-5">
        
        {/* Recommendation Card */}
        <div className="card p-5 lg:col-span-2">
          <div className="flex items-center gap-2 mb-3">
            <Wrench className="text-sky-400" size={18} />
            <h2 className="font-bold text-white text-base">AI-Assisted Maintenance Decision Support</h2>
          </div>

          <div className="p-4 rounded-xl bg-slate-900/80 border border-slate-800 space-y-3 text-xs">
            <div>
              <span className="text-slate-400 font-semibold block">Recommended Action:</span>
              <p className="text-white font-bold text-sm mt-0.5">{rec?.action}</p>
            </div>
            <div>
              <span className="text-slate-400 font-semibold block">Engineering Rationale:</span>
              <p className="text-slate-300 mt-0.5">{rec?.reason}</p>
            </div>
            <div className="grid sm:grid-cols-2 gap-3 pt-2 border-t border-slate-800/80">
              <div>
                <span className="text-slate-400 font-semibold block">Suggested Service Window:</span>
                <span className="text-amber-400 font-bold">{rec?.suggested_maintenance_window}</span>
              </div>
              <div>
                <span className="text-slate-400 font-semibold block">Required Replacement Parts:</span>
                <span className="text-slate-200 font-mono">{rec?.parts_required}</span>
              </div>
            </div>
          </div>
          <div className="mt-3 text-[11px] text-slate-500">
            * Recommendation is decision-support suggestion based on CMMS historical resolutions; does not replace certified on-site mechanical inspection.
          </div>
        </div>

        {/* Building Environmental Context */}
        <div className="card p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2 mb-3">
              <Thermometer className="text-indigo-400" size={18} />
              <h2 className="font-bold text-white text-base">Environmental Context</h2>
            </div>
            <div className="space-y-3 text-xs">
              <div className="flex justify-between items-center p-2.5 rounded bg-slate-900/60 border border-slate-800">
                <span className="text-slate-400">Outdoor Temperature</span>
                <b className="text-white text-sm">{environment?.outdoor_temperature_c?.toFixed(1)}°C</b>
              </div>
              <div className="flex justify-between items-center p-2.5 rounded bg-slate-900/60 border border-slate-800">
                <span className="text-slate-400">Occupancy Density</span>
                <b className="text-white text-sm">{environment?.occupancy_pct?.toFixed(0)}%</b>
              </div>
              <div className="flex justify-between items-center p-2.5 rounded bg-slate-900/60 border border-slate-800">
                <span className="text-slate-400">Indoor CO₂ Level</span>
                <b className="text-white text-sm">{Math.round(environment?.co2_ppm || 500)} ppm</b>
              </div>
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-slate-800 text-[11px] text-slate-400">
            High ambient outdoor temperature elevates compressor thermal load by ~18%.
          </div>
        </div>

      </div>

      {/* Past Maintenance History on this unit */}
      <div className="card p-5">
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-bold text-white text-base">Unit Maintenance Work Order History</h2>
          <span className="text-xs text-slate-400">{data.maintenance?.length || 0} Records</span>
        </div>

        {data.maintenance?.length === 0 ? (
          <div className="p-6 text-center text-slate-500 text-xs">
            No historical work orders recorded for {id}.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-950/60 text-slate-400 font-semibold border-b border-slate-800">
                <tr>
                  <th className="p-3">Date</th>
                  <th>Fault Diagnosed</th>
                  <th>Action Taken</th>
                  <th>Technician</th>
                  <th>Parts Replaced</th>
                  <th>Cost</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {data.maintenance.map((m, idx) => (
                  <tr key={idx} className="hover:bg-slate-800/30">
                    <td className="p-3 text-slate-400 font-mono">
                      {new Date(m.date).toLocaleDateString()}
                    </td>
                    <td className="font-semibold text-white">{m.fault}</td>
                    <td className="text-slate-300">{m.action_taken}</td>
                    <td className="text-slate-400">{m.technician}</td>
                    <td className="text-slate-400 font-mono">{m.parts_replaced || "—"}</td>
                    <td className="text-slate-300 font-bold">${m.maintenance_cost?.toFixed(0)}</td>
                    <td>
                      <StatusBadge status={m.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

    </div>
  );
}
