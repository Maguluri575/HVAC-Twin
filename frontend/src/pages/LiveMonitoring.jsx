import React, { useEffect, useState } from "react";
import {
  Activity, Thermometer, Gauge, Wind, Zap, Droplets, ArrowUpRight,
  TrendingUp, TrendingDown, Clock, Cpu, RefreshCw
} from "lucide-react";
import {
  ResponsiveContainer, LineChart, Line, XAxis, YAxis, Tooltip, Legend
} from "recharts";
import api from "../services/api";
import { realTimeService } from "../services/realtime";

export default function LiveMonitoring() {
  const [selectedUnit, setSelectedUnit] = useState("HVAC-001");
  const [units, setUnits] = useState([]);
  const [timeRange, setTimeRange] = useState(5); // 5 mins default
  const [history, setHistory] = useState([]);
  const [latestReading, setLatestReading] = useState(null);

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

  const fetchTelemetry = async () => {
    try {
      const res = await api.get(`/hvac/${selectedUnit}/sensor-data?minutes=${timeRange}`);
      const data = res.data || [];
      setHistory(data);
      if (data.length > 0) {
        setLatestReading(data[data.length - 1]);
      }
    } catch (e) {
      console.error(e);
    }
  };

  useEffect(() => {
    // Fetch units and first telemetry concurrently so page is populated immediately
    Promise.all([fetchUnits(), fetchTelemetry()]).catch(() => {});
  }, []);

  useEffect(() => {
    fetchTelemetry();
    const interval = setInterval(fetchTelemetry, 2000);

    const unsub = realTimeService.subscribe((frame) => {
      if (frame?.readings) {
        const match = frame.readings.find(r => r.equipment_id === selectedUnit);
        if (match && match.data) {
          setLatestReading(match.data);
          setHistory(prev => {
            if (!prev.length) return [match.data];
            const last = prev[prev.length - 1];
            if (last.timestamp !== match.data.timestamp) {
              const updated = [...prev, match.data];
              return updated.length > 60 ? updated.slice(updated.length - 60) : updated;
            }
            return prev;
          });
        }
      }
    });

    return () => {
      clearInterval(interval);
      unsub();
    };
  }, [selectedUnit, timeRange]);

  // Compute telemetry statistics (Current, Min, Max, Avg, Trend)
  const calcStats = (key, fallback = 0) => {
    if (!history.length) return { current: fallback, min: fallback, max: fallback, avg: fallback, trend: "Stable" };
    const values = history.map((d) => Number(d[key] || 0));
    const current = values[values.length - 1];
    const min = Math.min(...values);
    const max = Math.max(...values);
    const avg = values.reduce((a, b) => a + b, 0) / values.length;
    
    let trend = "Stable";
    if (values.length > 5) {
      const firstHalf = values.slice(0, Math.floor(values.length / 2));
      const secondHalf = values.slice(Math.floor(values.length / 2));
      const avg1 = firstHalf.reduce((a, b) => a + b, 0) / firstHalf.length;
      const avg2 = secondHalf.reduce((a, b) => a + b, 0) / secondHalf.length;
      if (avg2 - avg1 > 0.05 * avg1) trend = "Rising";
      else if (avg1 - avg2 > 0.05 * avg1) trend = "Falling";
    }
    return { current, min, max, avg, trend };
  };

  const tempStats = calcStats("temperature", 24.5);
  const pressStats = calcStats("pressure", 4.0);
  const airStats = calcStats("airflow", 350.0);
  const vibStats = calcStats("vibration", 2.0);
  const energyStats = calcStats("energy_consumption", 10.0);
  const humStats = calcStats("humidity", 50.0);

  const sensors = [
    {
      title: "Temperature",
      unit: "°C",
      key: "temperature",
      stroke: "#f43f5e",
      stats: tempStats,
      icon: Thermometer,
      nominal: "21.0 - 27.0 °C"
    },
    {
      title: "Vibration Severity",
      unit: "mm/s",
      key: "vibration",
      stroke: "#10b981",
      stats: vibStats,
      icon: Activity,
      nominal: "< 3.8 mm/s"
    },
    {
      title: "Airflow Displacement",
      unit: "m³/h",
      key: "airflow",
      stroke: "#38bdf8",
      stats: airStats,
      icon: Wind,
      nominal: "320 - 400 m³/h"
    },
    {
      title: "Refrigerant Pressure",
      unit: "bar",
      key: "pressure",
      stroke: "#fb923c",
      stats: pressStats,
      icon: Gauge,
      nominal: "3.2 - 4.8 bar"
    },
    {
      title: "Power Consumption",
      unit: "kW",
      key: "energy_consumption",
      stroke: "#818cf8",
      stats: energyStats,
      icon: Zap,
      nominal: "8.0 - 13.0 kW"
    },
    {
      title: "Relative Humidity",
      unit: "%",
      key: "humidity",
      stroke: "#06b6d4",
      stats: humStats,
      icon: Droplets,
      nominal: "40.0 - 65.0 %"
    }
  ];

  return (
    <div className="space-y-6">
      {/* Top Header & Unit Selector */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl lg:text-3xl font-black text-white tracking-tight">
            Real-Time Multi-Sensor Monitoring Station
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            High-frequency telemetry stream with time horizon filtering and statistical analysis.
          </p>
        </div>

        {/* Time Horizon Selection */}
        <div className="flex items-center gap-2">
          <Clock size={15} className="text-slate-400" />
          <span className="text-xs text-slate-400">Horizon:</span>
          <div className="flex items-center gap-1 bg-slate-900 p-1 rounded-lg border border-slate-800 text-xs">
            {[
              { label: "1 min", val: 1 },
              { label: "5 min", val: 5 },
              { label: "1 hour", val: 60 },
              { label: "24 hours", val: 1440 }
            ].map((item) => (
              <button
                key={item.label}
                onClick={() => setTimeRange(item.val)}
                className={`px-2.5 py-1 rounded font-bold transition ${
                  timeRange === item.val ? "bg-sky-600 text-white" : "text-slate-400 hover:text-white"
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Equipment Selector Pills */}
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
            <span
              className={`w-2 h-2 rounded-full ${
                u.status === "Critical"
                  ? "bg-rose-400 animate-ping"
                  : u.status === "Warning"
                  ? "bg-amber-400"
                  : "bg-emerald-400"
              }`}
            ></span>
          </button>
        ))}
      </div>

      {/* 6 Sensor Telemetry Cards with Live Mini Charts and Min/Max/Avg */}
      <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
        {sensors.map((s) => {
          const Icon = s.icon;
          const { current, min, max, avg, trend } = s.stats;
          return (
            <div key={s.key} className="card p-5 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className="p-2 rounded-lg bg-slate-800 text-sky-400">
                      <Icon size={18} />
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-white">{s.title}</h3>
                      <span className="text-[10px] text-slate-500">Nominal: {s.nominal}</span>
                    </div>
                  </div>

                  <span
                    className={`badge text-[10px] ${
                      trend === "Rising"
                        ? "bg-amber-500/15 text-amber-400"
                        : trend === "Falling"
                        ? "bg-sky-500/15 text-sky-400"
                        : "bg-slate-800 text-slate-400"
                    }`}
                  >
                    {trend}
                  </span>
                </div>

                <div className="mt-4 flex items-baseline justify-between">
                  <div>
                    <span className="text-3xl font-black text-white tracking-tight">
                      {typeof current === "number" ? current.toFixed(s.key === "airflow" ? 0 : 2) : current}
                    </span>
                    <span className="text-xs font-semibold text-slate-400 ml-1">{s.unit}</span>
                  </div>
                  <div className="text-right text-[10px] text-slate-400 space-y-0.5">
                    <div>Avg: <b className="text-slate-200">{avg.toFixed(1)}</b></div>
                    <div>Min: <b className="text-slate-200">{min.toFixed(1)}</b> | Max: <b className="text-slate-200">{max.toFixed(1)}</b></div>
                  </div>
                </div>

                {/* Mini Line Chart */}
                <div className="h-28 w-full mt-3">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={history} margin={{ top: 5, right: 5, left: -25, bottom: 0 }}>
                      <YAxis stroke="#475569" domain={["auto", "auto"]} tick={{ fontSize: 10 }} />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: "#0f172a",
                          borderColor: "#334155",
                          borderRadius: "8px",
                          fontSize: "11px"
                        }}
                      />
                      <Line
                        type="monotone"
                        dataKey={s.key}
                        stroke={s.stroke}
                        dot={false}
                        strokeWidth={2}
                        isAnimationActive={false}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="mt-2 pt-2 border-t border-slate-800/80 text-[10px] text-slate-500 flex justify-between">
                <span>Equipment: {selectedUnit}</span>
                <span>Auto-refreshed live</span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Combined Multi-Sensor Fleet Comparison */}
      <div className="card p-5">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="font-bold text-white text-base">Combined Telemetry Spectrum ({selectedUnit})</h2>
            <p className="text-xs text-slate-400">Co-varying sensor dynamics across thermal, pneumatic and power vectors</p>
          </div>
          <span className="badge bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 text-xs">
            Synchronized
          </span>
        </div>

        <div className="h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={history} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
              <XAxis dataKey="timestamp" hide />
              <YAxis yAxisId="left" stroke="#64748b" tick={{ fontSize: 11 }} />
              <YAxis yAxisId="right" orientation="right" stroke="#64748b" tick={{ fontSize: 11 }} />
              <Tooltip
                contentStyle={{
                  backgroundColor: "#0f172a",
                  borderColor: "#334155",
                  borderRadius: "10px",
                  fontSize: "12px"
                }}
              />
              <Legend wrapperStyle={{ fontSize: "11px", paddingTop: "10px" }} />
              <Line yAxisId="left" type="monotone" dataKey="temperature" name="Temp (°C)" stroke="#f43f5e" dot={false} strokeWidth={2} />
              <Line yAxisId="left" type="monotone" dataKey="vibration" name="Vibration (mm/s)" stroke="#10b981" dot={false} strokeWidth={2} />
              <Line yAxisId="left" type="monotone" dataKey="pressure" name="Pressure (bar)" stroke="#fb923c" dot={false} strokeWidth={2} />
              <Line yAxisId="right" type="monotone" dataKey="airflow" name="Airflow (m³/h)" stroke="#38bdf8" dot={false} strokeWidth={1.5} />
              <Line yAxisId="left" type="monotone" dataKey="energy_consumption" name="Energy (kW)" stroke="#818cf8" dot={false} strokeWidth={2} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}
