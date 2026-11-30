import React, { useEffect, useState } from "react";
import {
  BarChart3, PieChart as PieIcon, Activity, Zap, TrendingUp,
  Calendar, Download, CheckCircle2, ShieldAlert
} from "lucide-react";
import {
  ResponsiveContainer, BarChart, Bar, PieChart, Pie, Cell,
  XAxis, YAxis, Tooltip, Legend, LineChart, Line, CartesianGrid
} from "recharts";
import api from "../services/api";
import StatCard from "../components/StatCard";

const COLORS = ["#38bdf8", "#818cf8", "#f43f5e", "#fb923c", "#10b981", "#a855f7"];

export default function Analytics() {
  const [detailed, setDetailed] = useState(null);
  const [summary, setSummary] = useState(null);
  const [dateRange, setDateRange] = useState("30d");

  const loadData = async () => {
    try {
      const [sumRes, detRes] = await Promise.all([
        api.get("/analytics/summary"),
        api.get("/analytics/detailed")
      ]);
      setSummary(sumRes.data);
      setDetailed(detRes.data);
    } catch (e) {
      console.error(e);
    }
  };

  useEffect(() => {
    loadData();
  }, [dateRange]);

  // Synthetic trend for 30-day MTBF / MTTR
  const trendData = [
    { week: "Week 1", healthy: 5, faults: 1, energy: 48 },
    { week: "Week 2", healthy: 4, faults: 2, energy: 54 },
    { week: "Week 3", healthy: 3, faults: 3, energy: 61 },
    { week: "Week 4", healthy: 5, faults: 1, energy: 50 }
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl lg:text-3xl font-black text-white tracking-tight">
            Fleet Reliability Analytics & Reports
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Historical fault epidemiology, energy efficiency profiles, and operational reliability metrics.
          </p>
        </div>

        {/* Date Filter Buttons */}
        <div className="flex items-center gap-2">
          <Calendar size={15} className="text-slate-400" />
          <div className="flex items-center gap-1 bg-slate-900 p-1 rounded-lg border border-slate-800 text-xs">
            {["7d", "30d", "90d", "YTD"].map((d) => (
              <button
                key={d}
                onClick={() => setDateRange(d)}
                className={`px-2.5 py-1 rounded font-bold transition ${dateRange === d ? "bg-sky-600 text-white" : "text-slate-400 hover:text-white"
                  }`}
              >
                {d}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid sm:grid-cols-2 md:grid-cols-4 gap-4">
        <StatCard
          label="Mean Time Between Failures (MTBF)"
          value={`${detailed?.mtbf_hours || 720} hrs`}
          subtext="Fleet operational reliability"
          icon={Activity}
          variant="healthy"
        />
        <StatCard
          label="Mean Time To Repair (MTTR)"
          value={`${detailed?.mttr_hours || 4.2} hrs`}
          subtext="Average technician turnaround"
          icon={TrendingUp}
        />
        <StatCard
          label="Fleet Average RUL"
          value={`${summary?.average_rul || 28.5} days`}
          subtext="Predictive wear forecast"
          icon={BarChart3}
        />
        <StatCard
          label="Total Active Energy Draw"
          value={`${summary?.current_energy || 49.5} kW`}
          subtext="Aggregated power consumption"
          icon={Zap}
        />
      </div>

      {/* Charts Row: Fault Distribution & Risk Breakdown */}
      <div className="grid lg:grid-cols-2 gap-5">

        {/* Fault Distribution Donut */}
        <div className="card p-5">
          <h2 className="font-bold text-white text-base mb-1">Fault Distribution by Anomaly Type</h2>
          <p className="text-xs text-slate-400 mb-4">Classified fault frequencies across historical and current fleet records</p>

          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={
                    detailed?.fault_distribution?.length > 0
                      ? detailed.fault_distribution
                      : [
                        { name: "Normal", value: 12 },
                        { name: "High Vibration", value: 3 },
                        { name: "Low Airflow", value: 2 },
                        { name: "Thermal Overload", value: 2 }
                      ]
                  }
                  cx="50%"
                  cy="50%"
                  innerRadius={60}
                  outerRadius={85}
                  paddingAngle={5}
                  dataKey="value"
                >
                  {(detailed?.fault_distribution || []).map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{ backgroundColor: "#0f172a", borderColor: "#334155", borderRadius: "10px", fontSize: "12px" }}
                />
                <Legend wrapperStyle={{ fontSize: "11px", paddingTop: "10px" }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Energy Consumption Trend */}
        <div className="card p-5">
          <h2 className="font-bold text-white text-base mb-1">Weekly Energy vs Fault Incidents</h2>
          <p className="text-xs text-slate-400 mb-4">Correlation between power draw spikes and maintenance faults</p>

          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={trendData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <XAxis dataKey="week" stroke="#64748b" tick={{ fontSize: 11 }} />
                <YAxis stroke="#64748b" tick={{ fontSize: 11 }} />
                <Tooltip
                  contentStyle={{ backgroundColor: "#0f172a", borderColor: "#334155", borderRadius: "10px", fontSize: "12px" }}
                />
                <Legend wrapperStyle={{ fontSize: "11px", paddingTop: "10px" }} />
                <Line type="monotone" dataKey="energy" name="Energy Draw (kW)" stroke="#38bdf8" strokeWidth={2.5} />
                <Line type="monotone" dataKey="faults" name="Fault Events" stroke="#f43f5e" strokeWidth={2} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

      </div>

      {/* Equipment Efficiency Comparison */}
      <div className="card p-5">
        <h2 className="font-bold text-white text-base mb-1">Equipment Unit Thermodynamic Profiling</h2>
        <p className="text-xs text-slate-400 mb-4">Measured electrical draw against heat-transfer cooling efficiency</p>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-950/60 text-slate-400 font-semibold border-b border-slate-800">
              <tr>
                <th className="p-3">Unit ID</th>
                <th>Electrical Power Draw</th>
                <th>Cooling COP Efficiency</th>
                <th>Operating Temperature</th>
                <th>Efficiency Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {(detailed?.energy_data || []).map((d) => (
                <tr key={d.unit} className="hover:bg-slate-800/30">
                  <td className="p-3 font-bold text-white">{d.unit}</td>
                  <td className="text-slate-200 font-mono">{d.power_kw?.toFixed(1)} kW</td>
                  <td className="text-slate-200 font-mono">{d.efficiency?.toFixed(2)}</td>
                  <td className="text-slate-200 font-mono">{d.temperature?.toFixed(1)} °C</td>
                  <td>
                    <span
                      className={`badge text-[10px] ${d.efficiency >= 0.78
                          ? "bg-emerald-500/15 text-emerald-400"
                          : d.efficiency >= 0.65
                            ? "bg-amber-500/15 text-amber-400"
                            : "bg-rose-500/15 text-rose-400"
                        }`}
                    >
                      {d.efficiency >= 0.78 ? "Optimal" : d.efficiency >= 0.65 ? "Degraded" : "Suboptimal"}
                    </span>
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
