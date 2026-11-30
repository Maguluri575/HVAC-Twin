import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  Play, Pause, Square, RotateCcw, FastForward, Activity,
  AlertTriangle, ShieldAlert, CheckCircle2, Sparkles, Cpu, ArrowRight,
  Flame, Wind, Gauge, TrendingDown, RefreshCw
} from "lucide-react";
import api from "../services/api";
import StatusBadge from "../components/StatusBadge";

export default function Simulation() {
  const [simState, setSimState] = useState({ running: true, speed: 1, event: "NORMAL" });
  const [scenarioState, setScenarioState] = useState({ active: false, step: 0, description: "Idle" });
  const [selectedUnit, setSelectedUnit] = useState("HVAC-003");
  const [feedbackMsg, setFeedbackMsg] = useState("");

  const loadStatus = async () => {
    try {
      const res = await api.get("/simulation/status");
      setSimState(res.data.simulation || {});
      setScenarioState(res.data.demo_scenario || {});
    } catch (e) {
      console.error(e);
    }
  };

  useEffect(() => {
    loadStatus();
    const interval = setInterval(loadStatus, 4000);
    return () => clearInterval(interval);
  }, []);

  const handleStart = async () => {
    await api.post("/simulation/start");
    loadStatus();
    setFeedbackMsg("Simulation started: Real-time telemetry generator running.");
  };

  const handlePause = async () => {
    await api.post("/simulation/pause");
    loadStatus();
    setFeedbackMsg("Simulation paused.");
  };

  const handleStop = async () => {
    await api.post("/simulation/stop");
    loadStatus();
    setFeedbackMsg("Simulation halted.");
  };

  const handleReset = async () => {
    await api.post("/simulation/reset");
    loadStatus();
    setFeedbackMsg("Simulation telemetry and alerts reset to nominal baseline.");
  };

  const handleSpeed = async (spd) => {
    await api.post(`/simulation/speed/${spd}`);
    loadStatus();
    setFeedbackMsg(`Simulation speed adjusted to ${spd}x.`);
  };

  const handleInjectEvent = async (evt) => {
    await api.post(`/simulation/event/${evt}?unit_id=${selectedUnit}`);
    loadStatus();
    setFeedbackMsg(`Injected anomaly event [${evt}] onto ${selectedUnit}.`);
  };

  const handleTriggerDemo = async () => {
    const res = await api.post("/simulation/demo-scenario");
    loadStatus();
    setFeedbackMsg("Initiated 5-phase Automated Diagnostic Stress Scenario on HVAC-003!");
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl lg:text-3xl font-black text-white tracking-tight">
              Telemetry Stream & Data Control Center
            </h1>
            <span
              className={`badge text-xs ${
                simState.running
                  ? "bg-emerald-500/15 text-emerald-400 border border-emerald-500/30"
                  : "bg-slate-800 text-slate-400"
              }`}
            >
              {simState.running ? `Streaming (${simState.speed}x)` : "Paused"}
            </span>
          </div>
          <p className="text-xs text-slate-400 mt-1">
            Operational telemetry engine streaming real-time data from multi-unit industrial datasets with anomaly injection capabilities.
          </p>
        </div>

        <Link
          to={`/hvac/${selectedUnit}`}
          className="px-3.5 py-2 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold transition flex items-center gap-1.5 shadow-md shadow-sky-900/30"
        >
          <Cpu size={14} /> Open {selectedUnit} Twin
        </Link>
      </div>

      {feedbackMsg && (
        <div className="p-3.5 rounded-xl bg-sky-500/15 border border-sky-500/30 text-sky-300 text-xs font-semibold flex items-center gap-2">
          <CheckCircle2 size={16} />
          <span>{feedbackMsg}</span>
        </div>
      )}

      {/* 1-Click End-to-End Predictive Maintenance Workflow Scenario Banner */}
      <div className="card p-6 bg-gradient-to-br from-indigo-950/40 via-slate-900 to-sky-950/30 border-indigo-500/40 shadow-xl relative overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-4 relative z-10">
          <div className="max-w-xl">
            <div className="flex items-center gap-2 text-indigo-400 text-xs font-bold uppercase tracking-wider">
              <Sparkles size={16} />
              <span>Diagnostic Stress Test & Workflow Scenario</span>
            </div>
            <h2 className="text-xl font-black text-white mt-1">
              End-to-End Predictive Maintenance Workflow Scenario
            </h2>
            <p className="text-xs text-slate-300 mt-1 leading-relaxed">
              Sequentially steps <b>HVAC-003</b> from Nominal Baseline → Gradual Mechanical Degradation → 
              Rule & ML Fault Classification → RUL drop → SHAP Root Cause Attribution → Risk Elevation to REPAIR →
              Automated Work Order execution and Nominal recovery.
            </p>

            {scenarioState.active && (
              <div className="mt-3 p-3 rounded-lg bg-slate-900/80 border border-indigo-500/40">
                <div className="flex justify-between items-center text-xs mb-1">
                  <span className="font-bold text-indigo-300">{scenarioState.description}</span>
                  <span className="text-slate-400 font-mono">Step {scenarioState.step}/35</span>
                </div>
                <div className="w-full bg-slate-800 h-2 rounded-full overflow-hidden">
                  <div
                    className="bg-indigo-500 h-full transition-all duration-500"
                    style={{ width: `${Math.min(100, (scenarioState.step / 35) * 100)}%` }}
                  ></div>
                </div>
              </div>
            )}
          </div>

          <div>
            <button
              onClick={handleTriggerDemo}
              className="px-5 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs transition flex items-center gap-2 shadow-lg shadow-indigo-950/80 hover:scale-105 active:scale-95"
            >
              <Sparkles size={16} />
              {scenarioState.active ? "Restart Diagnostics Scenario" : "Run Diagnostics Scenario"}
            </button>
          </div>
        </div>
      </div>

      {/* Simulator Control Board */}
      <div className="grid md:grid-cols-2 gap-5">
        
        {/* Core Controls */}
        <div className="card p-5">
          <h2 className="font-bold text-white text-base mb-1">Telemetry Stream Controls</h2>
          <p className="text-xs text-slate-400 mb-4">Start, pause, or adjust operational sensor stream playback</p>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              onClick={handleStart}
              disabled={simState.running}
              className="px-4 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition flex items-center gap-1.5 shadow-md shadow-emerald-950/50 disabled:opacity-40"
            >
              <Play size={14} /> Start Simulation
            </button>

            <button
              onClick={handlePause}
              disabled={!simState.running}
              className="px-4 py-2.5 rounded-lg bg-amber-600 hover:bg-amber-500 text-white text-xs font-bold transition flex items-center gap-1.5 shadow-md shadow-amber-950/50 disabled:opacity-40"
            >
              <Pause size={14} /> Pause
            </button>

            <button
              onClick={handleStop}
              className="px-4 py-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold transition flex items-center gap-1.5 border border-slate-700"
            >
              <Square size={14} /> Stop
            </button>

            <button
              onClick={handleReset}
              className="px-4 py-2.5 rounded-lg bg-rose-950/40 hover:bg-rose-900/50 text-rose-300 text-xs font-bold transition flex items-center gap-1.5 border border-rose-800/40"
            >
              <RotateCcw size={14} /> Reset Telemetry
            </button>
          </div>

          {/* Speed Multiplier */}
          <div className="mt-5 pt-4 border-t border-slate-800">
            <span className="text-xs font-semibold text-slate-300 block mb-2">Streaming Speed Multiplier:</span>
            <div className="grid grid-cols-4 gap-2 text-xs font-bold">
              {[1, 2, 5, 10].map((spd) => (
                <button
                  key={spd}
                  onClick={() => handleSpeed(spd)}
                  className={`py-2 rounded-lg border transition ${
                    simState.speed === spd
                      ? "bg-sky-600 border-sky-500 text-white shadow-md shadow-sky-950/50"
                      : "bg-slate-900/80 border-slate-800 text-slate-400 hover:text-white"
                  }`}
                >
                  {spd}x Speed
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Section 27: Fault Injection Console */}
        <div className="card p-5">
          <div className="flex items-center justify-between mb-1">
            <h2 className="font-bold text-white text-base">Fault & Anomaly Injection</h2>
            <select
              value={selectedUnit}
              onChange={(e) => setSelectedUnit(e.target.value)}
              className="bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1 text-xs text-white font-bold"
            >
              {["HVAC-001", "HVAC-002", "HVAC-003", "HVAC-004", "HVAC-005"].map((eid) => (
                <option key={eid} value={eid}>
                  Target: {eid}
                </option>
              ))}
            </select>
          </div>
          <p className="text-xs text-slate-400 mb-4">
            Simulate operational disturbances to observe real-time ML detection, SHAP update, and Digital Twin reaction.
          </p>

          <div className="grid grid-cols-2 gap-2.5 text-xs font-bold">
            <button
              onClick={() => handleInjectEvent("HIGH_VIBRATION")}
              className="p-3 rounded-xl bg-slate-900/90 hover:bg-slate-800 border border-slate-800 text-left transition hover:border-amber-500/50 group"
            >
              <span className="text-amber-400 flex items-center gap-1.5 mb-1 group-hover:text-amber-300">
                <Activity size={14} /> High Vibration
              </span>
              <span className="text-[10px] text-slate-400 font-normal block">
                Motor bearing fatigue / mechanical imbalance
              </span>
            </button>

            <button
              onClick={() => handleInjectEvent("LOW_AIRFLOW")}
              className="p-3 rounded-xl bg-slate-900/90 hover:bg-slate-800 border border-slate-800 text-left transition hover:border-sky-500/50 group"
            >
              <span className="text-sky-400 flex items-center gap-1.5 mb-1 group-hover:text-sky-300">
                <Wind size={14} /> Low Airflow
              </span>
              <span className="text-[10px] text-slate-400 font-normal block">
                Clogged filter media / duct damper lock
              </span>
            </button>

            <button
              onClick={() => handleInjectEvent("HIGH_TEMPERATURE")}
              className="p-3 rounded-xl bg-slate-900/90 hover:bg-slate-800 border border-slate-800 text-left transition hover:border-rose-500/50 group"
            >
              <span className="text-rose-400 flex items-center gap-1.5 mb-1 group-hover:text-rose-300">
                <Flame size={14} /> High Temperature
              </span>
              <span className="text-[10px] text-slate-400 font-normal block">
                Thermal overload / insufficient cooling
              </span>
            </button>

            <button
              onClick={() => handleInjectEvent("PRESSURE_SPIKE")}
              className="p-3 rounded-xl bg-slate-900/90 hover:bg-slate-800 border border-slate-800 text-left transition hover:border-amber-500/50 group"
            >
              <span className="text-amber-400 flex items-center gap-1.5 mb-1 group-hover:text-amber-300">
                <Gauge size={14} /> Pressure Spike
              </span>
              <span className="text-[10px] text-slate-400 font-normal block">
                Refrigerant line pressure head surge
              </span>
            </button>

            <button
              onClick={() => handleInjectEvent("DEGRADATION")}
              className="p-3 rounded-xl bg-slate-900/90 hover:bg-slate-800 border border-slate-800 text-left transition hover:border-purple-500/50 group col-span-2"
            >
              <span className="text-purple-400 flex items-center gap-1.5 mb-1 group-hover:text-purple-300">
                <TrendingDown size={14} /> Gradual Degradation
              </span>
              <span className="text-[10px] text-slate-400 font-normal block">
                Slowly ramps vibration, pressure delta, and energy draw over time to simulate wear.
              </span>
            </button>
          </div>

          <div className="mt-3 pt-2 text-right">
            <button
              onClick={() => handleInjectEvent("NORMAL")}
              className="text-xs text-emerald-400 hover:text-emerald-300 font-bold"
            >
              Restore {selectedUnit} to Normal Steady-State
            </button>
          </div>
        </div>

      </div>
    </div>
  );
}
