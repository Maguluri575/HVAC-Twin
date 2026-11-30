import React, { useState } from "react";
import { Activity, Wind, Gauge, Zap, Thermometer, ShieldAlert, Cpu } from "lucide-react";
import StatusBadge from "./StatusBadge";

export default function DigitalTwinDiagram({ data, equipmentId, location, className = "" }) {
  const [selectedPart, setSelectedPart] = useState("compressor");

  const telemetry = data || {
    temperature: 24.5,
    pressure: 4.0,
    airflow: 350.0,
    vibration: 2.0,
    energy_consumption: 10.0,
    cooling_efficiency: 0.82,
    compressor_status: "ON",
    fan_status: "ON"
  };

  // Component Health Logic
  const compressorWarning = telemetry.vibration > 3.8 || telemetry.energy_consumption > 14.0;
  const compressorCritical = telemetry.vibration > 5.5 || telemetry.compressor_status === "TRIPPED";
  const compressorStatus = compressorCritical ? "Critical" : compressorWarning ? "Warning" : "Healthy";

  const fanWarning = telemetry.airflow < 260.0;
  const fanCritical = telemetry.airflow < 150.0 || telemetry.fan_status === "OFF";
  const fanStatus = fanCritical ? "Critical" : fanWarning ? "Warning" : "Healthy";

  const coilWarning = telemetry.temperature > 30.0 || telemetry.cooling_efficiency < 0.65;
  const coilCritical = telemetry.temperature > 34.0 || telemetry.cooling_efficiency < 0.50;
  const coilStatus = coilCritical ? "Critical" : coilWarning ? "Warning" : "Healthy";

  const pressureWarning = telemetry.pressure > 5.2 || telemetry.pressure < 2.8;
  const pressureCritical = telemetry.pressure > 6.2 || telemetry.pressure < 2.0;
  const pressureStatus = pressureCritical ? "Critical" : pressureWarning ? "Warning" : "Healthy";

  const filterWarning = telemetry.airflow < 280.0;
  const filterStatus = filterWarning ? "Warning" : "Healthy";

  // Detailed telemetry card for selected component
  const componentDetails = {
    compressor: {
      title: "Scroll / Centrifugal Compressor",
      status: compressorStatus,
      description: "Compresses low-pressure refrigerant vapor into high-pressure, high-temperature gas.",
      metrics: [
        { label: "Vibration Severity", value: `${telemetry.vibration.toFixed(2)} mm/s`, normal: "< 3.8 mm/s", alert: compressorWarning },
        { label: "Electrical Draw", value: `${telemetry.energy_consumption.toFixed(1)} kW`, normal: "8 - 12 kW", alert: telemetry.energy_consumption > 14.0 },
        { label: "Operating State", value: telemetry.compressor_status, normal: "ON", alert: telemetry.compressor_status !== "ON" }
      ],
      failureMode: compressorCritical ? "High-vibration bearing fatigue or mechanical lockup" : compressorWarning ? "Elevated mechanical stress / load surge" : "Nominal dynamic balance"
    },
    fan: {
      title: "Direct-Drive Supply Blower Fan",
      status: fanStatus,
      description: "Draws return and fresh air across the cooling coils and discharges conditioned air to distribution ducts.",
      metrics: [
        { label: "Static Airflow Rate", value: `${telemetry.airflow.toFixed(0)} m³/h`, normal: "320 - 400 m³/h", alert: fanWarning },
        { label: "Blower Motor State", value: telemetry.fan_status, normal: "ON", alert: telemetry.fan_status !== "ON" }
      ],
      failureMode: fanCritical ? "Impeller aerodynamic stalling or motor disconnection" : fanWarning ? "Restricted ductwork / reduced airflow" : "Nominal air displacement"
    },
    coil: {
      title: "Evaporator & Condenser Heat Exchanger Coils",
      status: coilStatus,
      description: "Transfers thermal energy from indoor air into the closed-loop thermodynamic refrigerant cycle.",
      metrics: [
        { label: "Thermal Output", value: `${telemetry.temperature.toFixed(1)} °C`, normal: "21 - 27 °C", alert: coilWarning },
        { label: "Cooling Efficiency (COP)", value: `${telemetry.cooling_efficiency.toFixed(2)}`, normal: "> 0.75", alert: telemetry.cooling_efficiency < 0.65 }
      ],
      failureMode: coilCritical ? "Severe thermal overload or coil frosting" : coilWarning ? "Thermal heat-transfer degradation / fouled fins" : "Optimal thermodynamic exchange"
    },
    refrigerant: {
      title: "Refrigerant Circuit & Expansion Valve (TXV)",
      status: pressureStatus,
      description: "Regulates refrigerant mass flow and maintains system suction and head pressure equilibrium.",
      metrics: [
        { label: "Refrigerant Line Pressure", value: `${telemetry.pressure.toFixed(2)} bar`, normal: "3.2 - 4.8 bar", alert: pressureWarning }
      ],
      failureMode: pressureCritical ? "Head pressure spike or acute refrigerant leakage" : pressureWarning ? "Pressure deviation outside normal equilibrium" : "Equilibrium pressure maintained"
    }
  };

  const currentPart = componentDetails[selectedPart] || componentDetails.compressor;

  return (
    <div className={`card p-5 ${className}`}>
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4 mb-4">
        <div>
          <div className="flex items-center gap-2">
            <Cpu className="text-sky-400" size={20} />
            <h2 className="text-lg font-black text-white tracking-tight">
              Software Digital Twin · {equipmentId || "HVAC Unit"}
            </h2>
          </div>
          <p className="text-xs text-slate-400 mt-0.5">
            {location || "Facility Location"} · Dynamic Telemetry State Visualizer
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-xs text-slate-400">System Status:</span>
          <StatusBadge
            status={
              compressorCritical || fanCritical || coilCritical
                ? "Critical"
                : compressorWarning || fanWarning || coilWarning
                ? "Warning"
                : "Healthy"
            }
          />
        </div>
      </div>

      {/* SVG Interactive Schematic */}
      <div className="relative bg-[#08101d] rounded-xl border border-slate-800/80 p-4 overflow-hidden">
        <div className="absolute top-3 left-3 text-[11px] font-mono text-slate-500 uppercase tracking-wider">
          Air Handling Unit (AHU) Schematic
        </div>

        <svg viewBox="0 0 900 420" className="w-full h-auto max-h-[380px] select-none">
          <defs>
            {/* Airflow gradient */}
            <linearGradient id="airGrad" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.1" />
              <stop offset="50%" stopColor="#38bdf8" stopOpacity="0.25" />
              <stop offset="100%" stopColor="#0284c7" stopOpacity="0.1" />
            </linearGradient>

            {/* Coil hot/cold gradient */}
            <linearGradient id="coilGrad" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#38bdf8" />
              <stop offset="100%" stopColor="#818cf8" />
            </linearGradient>
          </defs>

          {/* AHU Outer Duct Casing */}
          <rect x="60" y="80" width="780" height="230" rx="14" fill="#0c1626" stroke="#1e2d45" strokeWidth="2.5" />

          {/* Airflow Streamlines */}
          <g fill="none" stroke="#38bdf8" strokeWidth="2" strokeLinecap="round" className="twin-flow" opacity="0.6">
            <line x1="80" y1="140" x2="820" y2="140" />
            <line x1="80" y1="195" x2="820" y2="195" />
            <line x1="80" y1="250" x2="820" y2="250" />
          </g>

          {/* 1. AIR INTAKE & FILTER */}
          <g
            className="cursor-pointer transition-transform hover:opacity-90"
            onClick={() => setSelectedPart("fan")}
          >
            <rect x="110" y="95" width="40" height="200" rx="6" fill="#132338" stroke={filterStatus === "Warning" ? "#f59e0b" : "#334155"} strokeWidth="2" strokeDasharray="4 2" />
            <text x="130" y="200" fill="#94a3b8" fontSize="11" fontWeight="bold" textAnchor="middle" transform="rotate(-90 130 200)">
              AIR FILTER
            </text>
            <circle cx="130" cy="80" r="5" fill={filterStatus === "Warning" ? "#f59e0b" : "#10b981"} />
          </g>

          {/* 2. EVAPORATOR COOLING COIL */}
          <g
            className={`cursor-pointer transition-all ${coilStatus === "Critical" ? "twin-critical" : coilStatus === "Warning" ? "twin-warning" : ""}`}
            onClick={() => setSelectedPart("coil")}
          >
            <rect
              x="230"
              y="95"
              width="80"
              height="200"
              rx="8"
              fill={selectedPart === "coil" ? "#1e3a5f" : "#111f33"}
              stroke={coilStatus === "Critical" ? "#ef4444" : coilStatus === "Warning" ? "#f59e0b" : "#38bdf8"}
              strokeWidth={selectedPart === "coil" ? "3" : "2"}
            />
            {/* Coil fins */}
            {[...Array(9)].map((_, i) => (
              <line key={i} x1="245" y1={115 + i * 18} x2="295" y2={115 + i * 18} stroke="url(#coilGrad)" strokeWidth="3.5" strokeLinecap="round" />
            ))}
            <text x="270" y="280" fill="#94a3b8" fontSize="10" fontWeight="bold" textAnchor="middle">
              COOLING COIL
            </text>
            <text x="270" y="110" fill={coilStatus === "Critical" ? "#ef4444" : coilStatus === "Warning" ? "#f59e0b" : "#38bdf8"} fontSize="11" fontWeight="bold" textAnchor="middle">
              {telemetry.temperature.toFixed(1)}°C
            </text>
          </g>

          {/* 3. SUPPLY BLOWER FAN */}
          <g
            className={`cursor-pointer transition-all ${fanStatus === "Critical" ? "twin-critical" : fanStatus === "Warning" ? "twin-warning" : ""}`}
            onClick={() => setSelectedPart("fan")}
          >
            <rect
              x="420"
              y="110"
              width="140"
              height="170"
              rx="12"
              fill={selectedPart === "fan" ? "#1e3a5f" : "#111f33"}
              stroke={fanStatus === "Critical" ? "#ef4444" : fanStatus === "Warning" ? "#f59e0b" : "#0284c7"}
              strokeWidth={selectedPart === "fan" ? "3" : "2"}
            />
            {/* Rotating Fan Impeller */}
            <g transform="translate(490, 180)">
              <circle cx="0" cy="0" r="42" fill="#0f172a" stroke="#334155" strokeWidth="2" />
              <g className="twin-spin">
                <path d="M0 -34 Q16 -18 0 0 Q-16 -18 0 -34" fill="#38bdf8" />
                <path d="M34 0 Q18 16 0 0 Q18 -16 34 0" fill="#38bdf8" />
                <path d="M0 34 Q-16 18 0 0 Q16 18 0 34" fill="#38bdf8" />
                <path d="M-34 0 Q-18 -16 0 0 Q-18 16 -34 0" fill="#38bdf8" />
              </g>
              <circle cx="0" cy="0" r="10" fill="#e2e8f0" />
            </g>
            <text x="490" y="265" fill="#94a3b8" fontSize="10" fontWeight="bold" textAnchor="middle">
              BLOWER FAN ({telemetry.airflow.toFixed(0)} m³/h)
            </text>
          </g>

          {/* 4. SUPPLY AIR DISCHARGE */}
          <g>
            <path d="M660 140 L760 140 M660 195 L780 195 M660 250 L760 250" stroke="#38bdf8" strokeWidth="4" strokeLinecap="round" />
            <polygon points="790,195 765,185 765,205" fill="#38bdf8" />
            <text x="730" y="125" fill="#38bdf8" fontSize="11" fontWeight="bold" textAnchor="middle">
              AIR SUPPLY
            </text>
          </g>

          {/* 5. REFRIGERANT COMPRESSOR (Sub-chassis unit) */}
          <g
            className={`cursor-pointer transition-all ${compressorStatus === "Critical" ? "twin-critical" : compressorStatus === "Warning" ? "twin-warning" : ""}`}
            onClick={() => setSelectedPart("compressor")}
          >
            {/* Base mounting */}
            <rect x="230" y="325" width="220" height="75" rx="10" fill={selectedPart === "compressor" ? "#1e3a5f" : "#0d1a2d"} stroke={compressorStatus === "Critical" ? "#ef4444" : compressorStatus === "Warning" ? "#f59e0b" : "#475569"} strokeWidth={selectedPart === "compressor" ? "3" : "2"} />
            {/* Cylinder Dome */}
            <ellipse cx="280" cy="355" rx="28" ry="22" fill="#1e293b" stroke="#64748b" strokeWidth="1.5" />
            <ellipse cx="280" cy="355" rx="14" ry="11" fill="#38bdf8" opacity="0.8" />
            <text x="355" y="352" fill="#e2e8f0" fontSize="12" fontWeight="black">
              COMPRESSOR
            </text>
            <text x="355" y="370" fill="#94a3b8" fontSize="10">
              {telemetry.energy_consumption.toFixed(1)} kW · {telemetry.vibration.toFixed(2)} mm/s
            </text>

            {/* Status dot */}
            <circle cx="430" cy="342" r="6" fill={compressorStatus === "Critical" ? "#ef4444" : compressorStatus === "Warning" ? "#f59e0b" : "#10b981"} />
          </g>

          {/* 6. EXPANSION VALVE (TXV) & REFRIGERANT PIPING */}
          <g
            className="cursor-pointer"
            onClick={() => setSelectedPart("refrigerant")}
          >
            {/* Refrigerant loop lines connecting Compressor to Coil */}
            <path d="M280 325 L280 295" stroke="#38bdf8" strokeWidth="3" fill="none" strokeDasharray="3 3" />
            <path d="M400 325 L400 300 L300 300" stroke="#f43f5e" strokeWidth="3" fill="none" />
            <polygon points="340,300 350,293 350,307" fill="#f59e0b" />
            <text x="400" y="318" fill="#f59e0b" fontSize="9" fontWeight="bold">
              TXV {telemetry.pressure.toFixed(2)} bar
            </text>
          </g>
        </svg>

        {/* Component Selector Tabs */}
        <div className="flex flex-wrap items-center gap-2 mt-3 pt-3 border-t border-slate-800/80">
          <span className="text-xs text-slate-400 font-semibold mr-1">Inspect Component:</span>
          {[
            { id: "compressor", label: "Compressor", status: compressorStatus },
            { id: "fan", label: "Supply Fan", status: fanStatus },
            { id: "coil", label: "Cooling Coil", status: coilStatus },
            { id: "refrigerant", label: "TXV / Refrigerant", status: pressureStatus }
          ].map((item) => (
            <button
              key={item.id}
              onClick={() => setSelectedPart(item.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition ${
                selectedPart === item.id
                  ? "bg-sky-600 text-white shadow-md shadow-sky-900/50"
                  : "bg-slate-800 text-slate-300 hover:bg-slate-700"
              }`}
            >
              {item.label}
              <span
                className={`w-2 h-2 rounded-full ${
                  item.status === "Critical"
                    ? "bg-rose-400 animate-ping"
                    : item.status === "Warning"
                    ? "bg-amber-400"
                    : "bg-emerald-400"
                }`}
              ></span>
            </button>
          ))}
        </div>
      </div>

      {/* Selected Component Diagnostic Cockpit */}
      <div className="mt-4 p-4 rounded-xl bg-slate-900/60 border border-slate-800">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-base font-bold text-white">{currentPart.title}</h3>
              <StatusBadge status={currentPart.status} />
            </div>
            <p className="text-xs text-slate-400 mt-1">{currentPart.description}</p>
          </div>
          <div className="text-right">
            <span className="text-[11px] text-slate-500 uppercase tracking-wider block">Diagnostic State</span>
            <span
              className={`text-xs font-bold ${
                currentPart.status === "Critical"
                  ? "text-rose-400"
                  : currentPart.status === "Warning"
                  ? "text-amber-400"
                  : "text-emerald-400"
              }`}
            >
              {currentPart.failureMode}
            </span>
          </div>
        </div>

        {/* Sensor Metrics for Component */}
        <div className="grid sm:grid-cols-2 md:grid-cols-3 gap-3 mt-3.5">
          {currentPart.metrics.map((m, idx) => (
            <div
              key={idx}
              className={`p-3 rounded-lg border ${
                m.alert ? "bg-amber-950/20 border-amber-800/40" : "bg-slate-800/40 border-slate-800"
              }`}
            >
              <div className="text-[11px] text-slate-400">{m.label}</div>
              <div className={`text-lg font-black mt-0.5 ${m.alert ? "text-amber-400" : "text-white"}`}>
                {m.value}
              </div>
              <div className="text-[10px] text-slate-500 mt-0.5">Nominal: {m.normal}</div>
            </div>
          ))}
        </div>
      </div>

      <div className="mt-3 text-[11px] text-slate-500 flex items-center justify-between">
        <span>* Digital Twin synchronized with live BMS sensor stream.</span>
        <span className="text-slate-400 font-mono">AHU-REV-4.2</span>
      </div>
    </div>
  );
}
