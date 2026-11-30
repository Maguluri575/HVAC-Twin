import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  Clock, TrendingDown, AlertTriangle, ShieldCheck, Cpu, ArrowRight,
  Sparkles, Calendar, Info
} from "lucide-react";
import {
  ResponsiveContainer, LineChart, Line, XAxis, YAxis, Tooltip, Legend,
  ReferenceLine, AreaChart, Area
} from "recharts";
import api from "../services/api";
import { realTimeService } from "../services/realtime";
import StatusBadge from "../components/StatusBadge";

export default function RULPrediction() {
  const [units, setUnits] = useState([]);
  const [selectedUnit, setSelectedUnit] = useState("HVAC-001");
  const [trajectoryData, setTrajectoryData] = useState([]);

  const load = async () => {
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

  useEffect(() => {
    load();
    const interval = setInterval(load, 3000);

    const unsub = realTimeService.subscribe((frame) => {
      if (frame?.readings && Array.isArray(frame.readings) && frame.readings.length > 0) {
        setUnits(frame.readings);
      }
    });

    return () => {
      clearInterval(interval);
      unsub();
    };
  }, []);

  useEffect(() => {
    if (!selectedUnit) return;
    api.get(`/hvac/${selectedUnit}/rul-trajectory`)
      .then((res) => {
        const raw = res.data || [];
        const mapped = raw.slice(0, 16).map((pt) => ({
          hours: `${pt.operating_hours}h`,
          rul: pt.rul_days,
          vibration: pt.vibration,
          temperature: pt.temperature,
          airflow: pt.airflow,
        }));
        setTrajectoryData(mapped);
      })
      .catch(() => {});
  }, [selectedUnit]);

  const activeUnitObj = units.find((u) => u.equipment_id === selectedUnit) || units[0];
  const baseDays = activeUnitObj?.rul || 30.0;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl lg:text-3xl font-black text-white tracking-tight">
              Remaining Useful Life (RUL) Prediction
            </h1>
            <span className="badge bg-sky-500/15 text-sky-400 border border-sky-500/30 text-xs">
              Predictive Life Expectancy
            </span>
          </div>
          <p className="text-xs text-slate-400 mt-1">
            Time-to-failure regression modeling based on continuous telemetry degradation markers.
          </p>
        </div>

        <Link
          to="/maintenance"
          className="px-3.5 py-2 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold transition flex items-center gap-1.5 shadow-md shadow-sky-900/30"
        >
          <Calendar size={14} /> Schedule Predictive PM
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
                ? "bg-sky-600 border-sky-500 text-white shadow-lg shadow-sky-950/50"
                : "bg-slate-900/80 border-slate-800 text-slate-300 hover:bg-slate-800"
            }`}
          >
            <Cpu size={14} />
            {u.equipment_id}
            <span className="font-mono text-[11px] text-sky-200">
              {u.rul ? `${u.rul.toFixed(0)}d` : "—"}
            </span>
          </button>
        ))}
      </div>

      {/* Selected Unit Degradation Trajectory Chart */}
      <div className="card p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="font-bold text-white text-base">
                RUL Degradation Trajectory & Forecast ({activeUnitObj?.equipment_id})
              </h2>
              <StatusBadge status={activeUnitObj?.rul_status || (baseDays < 7 ? "Critical" : baseDays < 21 ? "Warning" : "Healthy")} />
            </div>
            <p className="text-xs text-slate-400">Past degradation trend + 12-day forward ML projection</p>
          </div>

          <div className="flex items-center gap-4 text-xs">
            <div>
              <span className="text-slate-400 block text-[10px] uppercase">Current Estimated RUL</span>
              <b className="text-xl font-black text-sky-400">{baseDays.toFixed(1)} Days</b>
            </div>
            <div>
              <span className="text-slate-400 block text-[10px] uppercase">Threshold Alert</span>
              <b className={baseDays < 7 ? "text-rose-400 font-bold" : baseDays < 21 ? "text-amber-400 font-bold" : "text-emerald-400 font-bold"}>
                {baseDays < 7 ? "Critical (<7d)" : baseDays < 21 ? "Warning (<21d)" : "Normal"}
              </b>
            </div>
          </div>
        </div>

        <div className="h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={trajectoryData.length > 0 ? trajectoryData : [{ hours: "0h", rul: baseDays, vibration: 1.8, temperature: 22.0 }]} margin={{ top: 10, right: 20, left: -10, bottom: 5 }}>
              <XAxis dataKey="hours" stroke="#64748b" tick={{ fontSize: 11 }} />
              <YAxis stroke="#64748b" tick={{ fontSize: 11 }} label={{ value: "Life / Sensor Value", angle: -90, position: "insideLeft", fill: "#64748b", fontSize: 11 }} />
              <Tooltip
                contentStyle={{ backgroundColor: "#0f172a", borderColor: "#334155", borderRadius: "10px", fontSize: "12px" }}
              />
              <Legend wrapperStyle={{ fontSize: "11px", paddingTop: "10px" }} />
              <ReferenceLine y={7} stroke="#f43f5e" strokeDasharray="3 3" label={{ value: "Critical Action Limit (7 Days)", fill: "#f43f5e", fontSize: 10 }} />
              <ReferenceLine y={21} stroke="#f59e0b" strokeDasharray="3 3" label={{ value: "Preventive Window (21 Days)", fill: "#f59e0b", fontSize: 10 }} />
              <Line type="monotone" dataKey="rul" name="Remaining Useful Life (Days)" stroke="#38bdf8" strokeWidth={2.5} dot={{ r: 4 }} />
              <Line type="monotone" dataKey="vibration" name="Bearing Vibration (mm/s)" stroke="#f59e0b" strokeWidth={2} dot={{ r: 3 }} />
              <Line type="monotone" dataKey="temperature" name="Discharge Temp (°C)" stroke="#a855f7" strokeWidth={1.5} dot={{ r: 3 }} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Fleet RUL Comparative Cards */}
      <div>
        <h2 className="font-bold text-white text-base mb-3">Fleet-Wide RUL Status Matrix</h2>
        <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
          {units.map((u) => {
            const days = u.rul || 30.0;
            const isCrit = days < 7;
            const isWarn = days < 21;
            return (
              <div
                key={u.equipment_id}
                onClick={() => setSelectedUnit(u.equipment_id)}
                className={`card p-4 cursor-pointer transition card-hover ${
                  selectedUnit === u.equipment_id ? "border-sky-500 bg-sky-950/20" : ""
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-bold text-white text-sm">{u.equipment_id}</span>
                  <StatusBadge status={isCrit ? "Critical" : isWarn ? "Warning" : "Healthy"} />
                </div>
                <div className="mt-3">
                  <span className="text-[10px] text-slate-400 block uppercase">Operating Life Left</span>
                  <span className={`text-2xl font-black ${isCrit ? "text-rose-400" : isWarn ? "text-amber-400" : "text-white"}`}>
                    {days.toFixed(1)} <span className="text-xs font-semibold text-slate-400">days</span>
                  </span>
                </div>
                <div className="mt-2 text-[10px] text-slate-500 truncate">
                  {u.location}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
