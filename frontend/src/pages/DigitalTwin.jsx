import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Cpu, Wind, Thermometer, Gauge, Zap, Activity, Info, ArrowRight } from "lucide-react";
import api from "../services/api";
import { realTimeService } from "../services/realtime";
import DigitalTwinDiagram from "../components/DigitalTwinDiagram";
import StatusBadge from "../components/StatusBadge";

export default function DigitalTwin() {
  const [units, setUnits] = useState([]);
  const [selectedUnit, setSelectedUnit] = useState("HVAC-003");
  const [detail, setDetail] = useState(null);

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
    } catch (e) {
      console.error(e);
    }
  };

  useEffect(() => {
    fetchUnits();
  }, []);

  useEffect(() => {
    fetchDetail();
    const interval = setInterval(fetchDetail, 2000);

    const unsub = realTimeService.subscribe((frame) => {
      if (frame?.readings) {
        const match = frame.readings.find(r => r.equipment_id === selectedUnit);
        if (match) {
          setDetail(prev => prev ? { ...prev, data: match.data, fault_prediction: { ...prev.fault_prediction, predicted_fault: match.fault, probability: match.fault_probability }, rul: { ...prev.rul, rul_days: match.rul }, risk: { ...prev.risk, risk_score: match.risk_score, risk_level: match.risk_level } } : prev);
        }
      }
    });

    return () => {
      clearInterval(interval);
      unsub();
    };
  }, [selectedUnit]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl lg:text-3xl font-black text-white tracking-tight">
              Operational Digital Twin Visualizer
            </h1>
            <span className="badge bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 text-xs">
              Live Digital Twin
            </span>
          </div>
          <p className="text-xs text-slate-400 mt-1">
            Real-time visual schematic of HVAC Air Handling Unit & Chiller thermodynamic components.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Link
            to="/settings"
            className="px-3.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold transition flex items-center gap-1.5 border border-slate-700"
          >
            <Activity size={14} /> Telemetry Controls
          </Link>
          <Link
            to={`/hvac/${selectedUnit}`}
            className="px-3.5 py-2 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold transition flex items-center gap-1.5 shadow-md shadow-sky-900/30"
          >
            Diagnostic Cockpit <ArrowRight size={14} />
          </Link>
        </div>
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

      {/* Full Digital Twin SVG Canvas */}
      <DigitalTwinDiagram
        data={detail?.data}
        equipmentId={selectedUnit}
        location={detail?.location}
      />

      {/* Subsystem Component Health Cards */}
      <div className="grid sm:grid-cols-2 md:grid-cols-4 gap-4">
        <div className="card p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-400 font-semibold">Compressor Assembly</span>
            <StatusBadge
              status={(detail?.data?.vibration || 0) > 3.8 ? "Warning" : "Healthy"}
            />
          </div>
          <div className="mt-2">
            <b className="text-lg text-white">
              {detail?.data ? `${detail.data.vibration.toFixed(2)} mm/s` : "—"}
            </b>
            <span className="text-[11px] text-slate-400 block mt-0.5">
              Power: {detail?.data ? `${detail.data.energy_consumption.toFixed(1)} kW` : "—"}
            </span>
          </div>
        </div>

        <div className="card p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-400 font-semibold">Blower Fan System</span>
            <StatusBadge
              status={(detail?.data?.airflow || 350) < 260 ? "Warning" : "Healthy"}
            />
          </div>
          <div className="mt-2">
            <b className="text-lg text-white">
              {detail?.data ? `${detail.data.airflow.toFixed(0)} m³/h` : "—"}
            </b>
            <span className="text-[11px] text-slate-400 block mt-0.5">
              Status: {detail?.data?.fan_status || "ON"}
            </span>
          </div>
        </div>

        <div className="card p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-400 font-semibold">Cooling Coils</span>
            <StatusBadge
              status={(detail?.data?.temperature || 24) > 30 ? "Warning" : "Healthy"}
            />
          </div>
          <div className="mt-2">
            <b className="text-lg text-white">
              {detail?.data ? `${detail.data.temperature.toFixed(1)} °C` : "—"}
            </b>
            <span className="text-[11px] text-slate-400 block mt-0.5">
              COP Eff: {detail?.data ? `${detail.data.cooling_efficiency.toFixed(2)}` : "—"}
            </span>
          </div>
        </div>

        <div className="card p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-400 font-semibold">Refrigerant Pressure</span>
            <StatusBadge
              status={(detail?.data?.pressure || 4.0) > 5.2 ? "Warning" : "Healthy"}
            />
          </div>
          <div className="mt-2">
            <b className="text-lg text-white">
              {detail?.data ? `${detail.data.pressure.toFixed(2)} bar` : "—"}
            </b>
            <span className="text-[11px] text-slate-400 block mt-0.5">Suction/Discharge Loop</span>
          </div>
        </div>
      </div>
    </div>
  );
}
