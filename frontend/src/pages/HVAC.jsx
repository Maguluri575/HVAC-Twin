import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Search, Filter, Cpu, ArrowRight, LayoutGrid, List, Wrench } from "lucide-react";
import api from "../services/api";
import { realTimeService } from "../services/realtime";
import StatusBadge from "../components/StatusBadge";

export default function HVAC() {
  const [units, setUnits] = useState([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [viewMode, setViewMode] = useState("table"); // 'table' or 'grid'

  const load = async () => {
    try {
      const res = await api.get("/hvac");
      setUnits(res.data || []);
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

  const filtered = units.filter((u) => {
    const matchesSearch =
      u.equipment_id.toLowerCase().includes(searchTerm.toLowerCase()) ||
      u.location.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesStatus =
      statusFilter === "ALL" || u.status?.toUpperCase() === statusFilter.toUpperCase();
    return matchesSearch && matchesStatus;
  });

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl lg:text-3xl font-black text-white tracking-tight">
            HVAC Equipment Fleet
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Real-time equipment registry, condition monitoring, and Digital Twin access.
          </p>
        </div>

        {/* View mode toggle */}
        <div className="flex items-center gap-1 bg-slate-900/80 p-1 rounded-lg border border-slate-800">
          <button
            onClick={() => setViewMode("table")}
            className={`p-1.5 rounded text-xs font-semibold flex items-center gap-1 ${
              viewMode === "table" ? "bg-sky-600 text-white" : "text-slate-400 hover:text-white"
            }`}
          >
            <List size={15} /> Table
          </button>
          <button
            onClick={() => setViewMode("grid")}
            className={`p-1.5 rounded text-xs font-semibold flex items-center gap-1 ${
              viewMode === "grid" ? "bg-sky-600 text-white" : "text-slate-400 hover:text-white"
            }`}
          >
            <LayoutGrid size={15} /> Grid
          </button>
        </div>
      </div>

      {/* Filters Bar */}
      <div className="card p-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="absolute left-3 top-2.5 text-slate-500" size={16} />
          <input
            type="text"
            placeholder="Search by Equipment ID or Building Location..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full bg-[#0c1626] border border-slate-700/80 rounded-lg pl-9 pr-3 py-1.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-sky-500"
          />
        </div>

        <div className="flex items-center gap-2">
          <Filter size={15} className="text-slate-400" />
          <span className="text-xs text-slate-400">Status:</span>
          {["ALL", "HEALTHY", "WARNING", "CRITICAL"].map((status) => (
            <button
              key={status}
              onClick={() => setStatusFilter(status)}
              className={`px-2.5 py-1 rounded-lg text-xs font-bold transition ${
                statusFilter === status
                  ? "bg-sky-600 text-white"
                  : "bg-slate-800/80 text-slate-400 hover:text-white"
              }`}
            >
              {status}
            </button>
          ))}
        </div>
      </div>

      {/* Table View */}
      {viewMode === "table" ? (
        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-950/60 text-slate-400 font-semibold border-b border-slate-800">
                <tr>
                  <th className="p-3.5">Equipment ID</th>
                  <th>Location</th>
                  <th>Health Status</th>
                  <th>Temperature</th>
                  <th>Pressure</th>
                  <th>Airflow</th>
                  <th>Vibration</th>
                  <th>Energy</th>
                  <th>Fault Classification</th>
                  <th>RUL</th>
                  <th>Risk Score</th>
                  <th>Last Maintenance</th>
                  <th className="text-right p-3.5">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {filtered.map((u) => {
                  const d = u.data;
                  return (
                    <tr key={u.equipment_id} className="hover:bg-slate-800/30 transition-colors">
                      <td className="p-3.5 font-bold text-white flex items-center gap-1.5">
                        <Cpu size={15} className="text-sky-400" />
                        {u.equipment_id}
                      </td>
                      <td className="text-slate-400">{u.location}</td>
                      <td>
                        <StatusBadge status={u.status} />
                      </td>
                      <td className="text-slate-300 font-mono">
                        {d ? `${d.temperature.toFixed(1)}°C` : "—"}
                      </td>
                      <td className="text-slate-300 font-mono">
                        {d ? `${d.pressure.toFixed(2)} bar` : "—"}
                      </td>
                      <td className="text-slate-300 font-mono">
                        {d ? `${d.airflow.toFixed(0)} m³/h` : "—"}
                      </td>
                      <td className="text-slate-300 font-mono">
                        {d ? `${d.vibration.toFixed(2)} mm/s` : "—"}
                      </td>
                      <td className="text-slate-300 font-mono">
                        {d ? `${d.energy_consumption.toFixed(1)} kW` : "—"}
                      </td>
                      <td>
                        <span className="font-semibold text-slate-200">{u.fault || "Normal"}</span>
                        {u.fault_probability > 0 && (
                          <span className="text-[10px] text-slate-400 block">
                            {(u.fault_probability * 100).toFixed(0)}% conf
                          </span>
                        )}
                      </td>
                      <td className="font-semibold text-slate-300">
                        {u.rul ? `${u.rul.toFixed(1)} d` : "—"}
                      </td>
                      <td>
                        <span
                          className={`font-black ${
                            u.risk_score >= 70
                              ? "text-rose-400"
                              : u.risk_score >= 40
                              ? "text-amber-400"
                              : "text-emerald-400"
                          }`}
                        >
                          {u.risk_score ? `${u.risk_score}/100` : "—"}
                        </span>
                      </td>
                      <td className="text-slate-400 text-[11px]">
                        {u.last_maintenance ? new Date(u.last_maintenance).toLocaleDateString() : "Never"}
                      </td>
                      <td className="p-3.5 text-right">
                        <Link
                          to={`/hvac/${u.equipment_id}`}
                          className="px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold transition inline-flex items-center gap-1 shadow-sm shadow-sky-900/40"
                        >
                          Twin <ArrowRight size={13} />
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        /* Grid View */
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((u) => {
            const d = u.data;
            return (
              <div key={u.equipment_id} className="card p-5 flex flex-col justify-between card-hover">
                <div>
                  <div className="flex items-start justify-between">
                    <div>
                      <div className="flex items-center gap-2">
                        <Cpu className="text-sky-400" size={18} />
                        <h3 className="text-lg font-black text-white">{u.equipment_id}</h3>
                      </div>
                      <p className="text-xs text-slate-400 mt-0.5">{u.location}</p>
                    </div>
                    <StatusBadge status={u.status} />
                  </div>

                  <div className="grid grid-cols-2 gap-2 mt-4 text-xs">
                    <div className="p-2.5 rounded bg-slate-900/60 border border-slate-800">
                      <span className="text-[10px] text-slate-500 uppercase block">Temperature</span>
                      <b className="text-sm text-white">{d ? `${d.temperature.toFixed(1)}°C` : "—"}</b>
                    </div>
                    <div className="p-2.5 rounded bg-slate-900/60 border border-slate-800">
                      <span className="text-[10px] text-slate-500 uppercase block">Vibration</span>
                      <b className="text-sm text-white">{d ? `${d.vibration.toFixed(2)} mm/s` : "—"}</b>
                    </div>
                    <div className="p-2.5 rounded bg-slate-900/60 border border-slate-800">
                      <span className="text-[10px] text-slate-500 uppercase block">Airflow</span>
                      <b className="text-sm text-white">{d ? `${d.airflow.toFixed(0)} m³/h` : "—"}</b>
                    </div>
                    <div className="p-2.5 rounded bg-slate-900/60 border border-slate-800">
                      <span className="text-[10px] text-slate-500 uppercase block">Power Draw</span>
                      <b className="text-sm text-white">{d ? `${d.energy_consumption.toFixed(1)} kW` : "—"}</b>
                    </div>
                  </div>

                  <div className="mt-3 pt-3 border-t border-slate-800/80 flex items-center justify-between text-xs">
                    <span className="text-slate-400">ML Fault:</span>
                    <span className="font-semibold text-slate-200">{u.fault || "Normal"}</span>
                  </div>
                  <div className="mt-1 flex items-center justify-between text-xs">
                    <span className="text-slate-400">Estimated RUL:</span>
                    <span className="font-bold text-sky-400">{u.rul ? `${u.rul.toFixed(1)} days` : "—"}</span>
                  </div>
                  <div className="mt-1 flex items-center justify-between text-xs">
                    <span className="text-slate-400">Risk Score:</span>
                    <span
                      className={`font-black ${
                        u.risk_score >= 70 ? "text-rose-400" : u.risk_score >= 40 ? "text-amber-400" : "text-emerald-400"
                      }`}
                    >
                      {u.risk_score ? `${u.risk_score}/100` : "—"}
                    </span>
                  </div>
                </div>

                <div className="mt-5 pt-3 border-t border-slate-800 flex items-center justify-end">
                  <Link
                    to={`/hvac/${u.equipment_id}`}
                    className="w-full text-center py-2 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold transition shadow-sm shadow-sky-900/40 flex items-center justify-center gap-1.5"
                  >
                    Open Digital Twin <ArrowRight size={14} />
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
