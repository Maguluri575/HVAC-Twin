import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  Activity, ShieldAlert, Cpu, Zap, Thermometer, Wrench, ArrowUpRight,
  TrendingDown, CheckCircle2, AlertTriangle, AlertCircle, Play, Sparkles
} from "lucide-react";
import {
  ResponsiveContainer, LineChart, Line, XAxis, YAxis, Tooltip,
  BarChart, Bar, PieChart, Pie, Cell, Legend
} from "recharts";
import api from "../services/api";
import { realTimeService } from "../services/realtime";
import StatCard from "../components/StatCard";
import StatusBadge from "../components/StatusBadge";

const HEALTH_COLORS = {
  Healthy: "#10b981",
  Warning: "#f59e0b",
  Critical: "#ef4444"
};

export default function Dashboard() {
  const [summary, setSummary] = useState({
    total_units: 0, healthy: 0, warning: 0, critical: 0,
    active_faults: 0, high_risk: 0, average_rul: null, current_energy: null
  });
  const [units, setUnits] = useState([]);
  const [detailed, setDetailed] = useState(null);
  const [refreshing, setRefreshing] = useState(false);

  const userStr = localStorage.getItem("user");
  const user = userStr ? JSON.parse(userStr) : { role: "viewer" };
  const userRole = user.role.toLowerCase();

  const loadData = async (isInitial = false) => {
    if (isInitial) setRefreshing(true);
    try {
      // Fire all three requests concurrently but update state as each resolves
      const sumProm = api.get("/analytics/summary").then(r => setSummary(r.data)).catch(() => { });
      const hvacProm = api.get("/hvac").then(r => setUnits(r.data)).catch(() => { });
      const detProm = api.get("/analytics/detailed").then(r => setDetailed(r.data)).catch(() => { });
      await Promise.allSettled([sumProm, hvacProm, detProm]);
    } finally {
      setRefreshing(false);
    }
  };

  useEffect(() => {
    loadData(true);
    const interval = setInterval(() => loadData(false), 3000);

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

  // Health Distribution Data for Donut Chart
  const healthData = [
    { name: "Healthy", value: summary?.healthy || 0, color: HEALTH_COLORS.Healthy },
    { name: "Warning", value: summary?.warning || 0, color: HEALTH_COLORS.Warning },
    { name: "Critical", value: summary?.critical || 0, color: HEALTH_COLORS.Critical }
  ].filter((d) => d.value > 0);

  // Energy & Efficiency chart data
  const energyData = detailed?.energy_data || units.map((u) => ({
    unit: u.equipment_id,
    power_kw: u.data?.energy_consumption || 10.0,
    temperature: u.data?.temperature || 24.0,
    efficiency: (u.data?.cooling_efficiency || 0.8) * 100
  }));

  return (
    <div className="space-y-6">
      {/* Top Banner & Quick Controls */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl lg:text-3xl font-black text-white tracking-tight">
              HVAC Fleet Operations Dashboard
            </h1>
            <span className="badge bg-sky-500/15 text-sky-400 border border-sky-500/30 text-[11px] flex items-center gap-1.5">
              {refreshing
                ? <span className="w-2 h-2 border border-sky-400 border-t-transparent rounded-full animate-spin"></span>
                : <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
              }
              {refreshing ? "Refreshing..." : "Live"}
            </span>
          </div>
          <p className="text-xs text-slate-400 mt-1">
            Real-time hybrid fault detection, RUL forecasting &amp; software digital twin telemetry.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          {userRole === "admin" && (
            <Link
              to="/settings"
              className="px-3.5 py-2 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold transition flex items-center gap-1.5 shadow-md shadow-sky-900/30"
            >
              <Play size={14} /> Simulation Studio
            </Link>
          )}
          {userRole !== "viewer" && (
            <Link
              to="/maintenance"
              className="px-3.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold transition flex items-center gap-1.5 border border-slate-700"
            >
              <Wrench size={14} /> Log Work Order
            </Link>
          )}
        </div>
      </div>

      {/* 8 Metric KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3.5 lg:gap-4">
        <StatCard
          label="Total HVAC Units"
          value={summary?.total_units || 5}
          subtext="Monitored via Digital Twins"
          icon={Cpu}
        />
        <StatCard
          label="Healthy Units"
          value={summary?.healthy || 0}
          subtext="Operating in nominal range"
          icon={CheckCircle2}
          variant="healthy"
        />
        <StatCard
          label="Warning State"
          value={summary?.warning || 0}
          subtext="Sensor threshold anomalies"
          icon={AlertTriangle}
          variant="warning"
        />
        <StatCard
          label="Critical Failures"
          value={summary?.critical || 0}
          subtext="Urgent maintenance required"
          icon={AlertCircle}
          variant="critical"
        />
        <StatCard
          label="Active Faults"
          value={summary?.active_faults || 0}
          subtext="ML & rule-detected conditions"
          icon={ShieldAlert}
          variant={summary?.active_faults > 0 ? "warning" : "default"}
        />
        <StatCard
          label="High Risk Equipment"
          value={summary?.high_risk || 0}
          subtext="Composite score ≥ 70/100"
          icon={Activity}
          variant={summary?.high_risk > 0 ? "critical" : "default"}
        />
        <StatCard
          label="Average Fleet RUL"
          value={summary?.average_rul ? `${summary.average_rul} days` : "—"}
          subtext="ML fleet lifetime estimate"
          icon={TrendingDown}
          variant="highlight"
        />
        <StatCard
          label="Current Energy Draw"
          value={summary?.current_energy ? `${summary.current_energy} kW` : "—"}
          subtext="Real-time power consumption"
          icon={Zap}
        />
      </div>

      {/* Main Visualizations Row */}
      <div className="grid lg:grid-cols-3 gap-5">

        {/* Fleet Energy Draw Bar Chart */}
        <div className="card p-5 lg:col-span-2">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="font-bold text-white text-base">Fleet Energy & Cooling Load</h2>
              <p className="text-xs text-slate-400">Power draw (kW) across active HVAC equipment</p>
            </div>
            <span className="text-xs font-mono text-sky-400 bg-sky-950/40 px-2 py-1 rounded border border-sky-800/50">
              Live BMS Feed
            </span>
          </div>

          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={energyData} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
                <XAxis dataKey="unit" stroke="#64748b" tick={{ fontSize: 11 }} />
                <YAxis stroke="#64748b" tick={{ fontSize: 11 }} />
                <Tooltip
                  contentStyle={{ backgroundColor: "#0f172a", borderColor: "#334155", borderRadius: "10px", fontSize: "12px" }}
                />
                <Bar dataKey="power_kw" name="Power (kW)" fill="#38bdf8" radius={[6, 6, 0, 0]} />
                <Bar dataKey="temperature" name="Discharge Temp (°C)" fill="#818cf8" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="flex items-center justify-center gap-6 mt-3 text-xs text-slate-400">
            <span className="flex items-center gap-1.5">
              <span className="w-3 h-3 rounded bg-sky-400"></span> Electrical Power (kW)
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-3 h-3 rounded bg-indigo-400"></span> Temperature (°C)
            </span>
          </div>
        </div>

        {/* Equipment Health Donut Chart */}
        <div className="card p-5 flex flex-col justify-between">
          <div>
            <h2 className="font-bold text-white text-base mb-1">Health Distribution</h2>
            <p className="text-xs text-slate-400">Real-time status of 5 monitored HVAC units</p>

            <div className="h-52 w-full mt-3">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={healthData.length > 0 ? healthData : [{ name: "Healthy", value: 5, color: "#10b981" }]}
                    cx="50%"
                    cy="50%"
                    innerRadius={55}
                    outerRadius={75}
                    paddingAngle={4}
                    dataKey="value"
                  >
                    {healthData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{ backgroundColor: "#0f172a", borderColor: "#334155", borderRadius: "10px", fontSize: "12px" }}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="space-y-2 pt-3 border-t border-slate-800 text-xs">
            <div className="flex justify-between items-center">
              <span className="flex items-center gap-2 text-slate-300">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-400"></span> Healthy (Nominal)
              </span>
              <b className="text-white">{summary?.healthy || 0}</b>
            </div>
            <div className="flex justify-between items-center">
              <span className="flex items-center gap-2 text-slate-300">
                <span className="w-2.5 h-2.5 rounded-full bg-amber-400"></span> Warning (Degrading)
              </span>
              <b className="text-white">{summary?.warning || 0}</b>
            </div>
            <div className="flex justify-between items-center">
              <span className="flex items-center gap-2 text-slate-300">
                <span className="w-2.5 h-2.5 rounded-full bg-rose-400"></span> Critical (Trip Risk)
              </span>
              <b className="text-white">{summary?.critical || 0}</b>
            </div>
          </div>
        </div>

      </div>

      {/* Fleet Overview Table */}
      <div className="card overflow-hidden">
        <div className="p-4 bg-slate-900/60 border-b border-slate-800 flex items-center justify-between">
          <div>
            <h2 className="font-bold text-white text-base">Fleet Health & ML Predictions</h2>
            <p className="text-xs text-slate-400">Current sensor telemetry, fault probability, and RUL</p>
          </div>
          <Link to="/hvac" className="text-xs font-semibold text-sky-400 hover:text-sky-300 flex items-center gap-1">
            View All Units <ArrowUpRight size={14} />
          </Link>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-950/60 text-slate-400 font-semibold border-b border-slate-800">
              <tr>
                <th className="p-3.5">Unit ID</th>
                <th>Location</th>
                <th>Status</th>
                <th>Temp</th>
                <th>Vibration</th>
                <th>Airflow</th>
                <th>Predicted Fault</th>
                <th>Confidence</th>
                <th>RUL</th>
                <th>Risk Score</th>
                <th className="text-right p-3.5">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {units.map((u) => {
                const row = u.data;
                return (
                  <tr key={u.equipment_id} className="hover:bg-slate-800/30 transition-colors">
                    <td className="p-3.5 font-bold text-white flex items-center gap-1.5">
                      <Cpu size={14} className="text-sky-400" />
                      {u.equipment_id}
                    </td>
                    <td className="text-slate-400">{u.location}</td>
                    <td>
                      <StatusBadge status={u.status} />
                    </td>
                    <td className="text-slate-300 font-mono">
                      {row ? `${row.temperature.toFixed(1)}°C` : "—"}
                    </td>
                    <td className="text-slate-300 font-mono">
                      {row ? `${row.vibration.toFixed(2)} mm/s` : "—"}
                    </td>
                    <td className="text-slate-300 font-mono">
                      {row ? `${row.airflow.toFixed(0)} m³/h` : "—"}
                    </td>
                    <td className="font-medium text-slate-200">
                      {u.fault || "Normal"}
                    </td>
                    <td className="text-slate-400">
                      {u.fault_probability ? `${(u.fault_probability * 100).toFixed(0)}%` : "—"}
                    </td>
                    <td className="text-slate-300 font-semibold">
                      {u.rul ? `${u.rul.toFixed(1)} d` : "—"}
                    </td>
                    <td>
                      <span className={`font-bold ${u.risk_score >= 70 ? "text-rose-400" : u.risk_score >= 40 ? "text-amber-400" : "text-emerald-400"}`}>
                        {u.risk_score ? `${u.risk_score}/100` : "—"}
                      </span>
                    </td>
                    <td className="p-3.5 text-right">
                      <Link
                        to={`/hvac/${u.equipment_id}`}
                        className="px-2.5 py-1 rounded bg-slate-800 hover:bg-sky-600 hover:text-white text-slate-300 text-xs font-semibold transition"
                      >
                        Digital Twin
                      </Link>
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
