import React, { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import { Wrench, Plus, CheckCircle2, Clock, DollarSign, Cpu, AlertCircle, RefreshCw } from "lucide-react";
import api from "../services/api";
import StatusBadge from "../components/StatusBadge";
import StatCard from "../components/StatCard";

export default function Maintenance() {
  const location = useLocation();
  const [records, setRecords] = useState([]);
  const [summary, setSummary] = useState(null);
  const [showModal, setShowModal] = useState(false);
  const [successMsg, setSuccessMsg] = useState("");

  // New Record Form State
  const [equipmentId, setEquipmentId] = useState(location.state?.defaultUnit || "HVAC-003");
  const [fault, setFault] = useState(location.state?.fault || "High Vibration / Bearing Wear");
  const [actionTaken, setActionTaken] = useState("Replaced Motor Bearings & Calibrated Impeller");
  const [technician, setTechnician] = useState("Senior HVAC Field Specialist");
  const [partsReplaced, setPartsReplaced] = useState("SKF Deep-Groove Bearing, Rubber Isolator");
  const [cost, setCost] = useState(480);
  const [notes, setNotes] = useState("Re-greased assembly and validated dynamic balance. Returned to nominal tolerance.");

  const fetchRecords = async () => {
    try {
      const res = await api.get("/maintenance");
      setRecords(res.data.records || []);
      setSummary(res.data.summary);
    } catch (e) {
      console.error(e);
    }
  };

  useEffect(() => {
    fetchRecords();
    if (location.state?.defaultUnit) {
      setShowModal(true);
    }
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      await api.post("/maintenance", {
        equipment_id: equipmentId,
        fault,
        action_taken: actionTaken,
        technician,
        parts_replaced: partsReplaced,
        maintenance_cost: Number(cost),
        status: "COMPLETED",
        notes
      });
      setShowModal(false);
      setSuccessMsg(`Work Order logged successfully for ${equipmentId}! Status reset to Healthy and logged to CMMS feedback loop.`);
      fetchRecords();
      setTimeout(() => setSuccessMsg(""), 6000);
    } catch (err) {
      alert("Failed to save maintenance record: " + (err.response?.data?.detail || err.message));
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl lg:text-3xl font-black text-white tracking-tight">
            Computerized Maintenance Management (CMMS)
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Work order execution, service history, and closed-loop model feedback retraining records.
          </p>
        </div>

        <button
          onClick={() => setShowModal(true)}
          className="px-4 py-2 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold transition flex items-center gap-1.5 shadow-md shadow-sky-900/30"
        >
          <Plus size={15} /> Log Work Order
        </button>
      </div>

      {successMsg && (
        <div className="p-4 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-xs font-semibold flex items-center gap-2">
          <CheckCircle2 size={16} />
          <span>{successMsg}</span>
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid sm:grid-cols-3 gap-4">
        <StatCard
          label="Total Work Orders Logged"
          value={summary?.total_records || records.length}
          subtext="Historical maintenance actions"
          icon={Wrench}
        />
        <StatCard
          label="Completed Services"
          value={summary?.completed_count || records.length}
          subtext="Equipment restored to normal"
          icon={CheckCircle2}
          variant="healthy"
        />
        <StatCard
          label="Cumulative Maintenance Cost"
          value={summary?.total_cost ? `$${summary.total_cost.toLocaleString()}` : "$2,850"}
          subtext="Parts and certified technician labor"
          icon={DollarSign}
        />
      </div>

      {/* CMMS Feedback Loop Information Banner */}
      <div className="card p-4 bg-slate-900/60 border-slate-800 text-xs flex items-start gap-3">
        <RefreshCw className="text-indigo-400 shrink-0 mt-0.5" size={18} />
        <div>
          <span className="font-bold text-white block mb-0.5">
            CMMS Continuous Learning & Feedback Mechanism
          </span>
          <p className="text-slate-400">
            Whenever a technician executes a maintenance work order, the physical intervention ground truth is automatically fed back
            into the training repository to continuously calibrate future Random Forest and XGBoost predictions.
          </p>
        </div>
      </div>

      {/* Work Orders Log Table */}
      <div className="card overflow-hidden">
        <div className="p-4 bg-slate-900/60 border-b border-slate-800 flex items-center justify-between">
          <h2 className="font-bold text-white text-base">Historical Service Records</h2>
          <span className="text-xs text-slate-400">{records.length} Work Orders</span>
        </div>

        {records.length === 0 ? (
          <div className="p-8 text-center text-slate-500 text-xs">
            No maintenance records registered yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-950/60 text-slate-400 font-semibold border-b border-slate-800">
                <tr>
                  <th className="p-3.5">Equipment ID</th>
                  <th>Date</th>
                  <th>Diagnosed Fault</th>
                  <th>Corrective Action Taken</th>
                  <th>Technician</th>
                  <th>Parts Replaced</th>
                  <th>Total Cost</th>
                  <th>Status</th>
                  <th>Notes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {records.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-800/30">
                    <td className="p-3.5 font-bold text-white flex items-center gap-1.5">
                      <Cpu size={14} className="text-sky-400" />
                      {r.equipment_id}
                    </td>
                    <td className="text-slate-400 font-mono">
                      {new Date(r.date).toLocaleDateString()}
                    </td>
                    <td className="font-semibold text-slate-200">{r.fault}</td>
                    <td className="text-slate-300">{r.action_taken}</td>
                    <td className="text-slate-400">{r.technician}</td>
                    <td className="text-slate-400 font-mono">{r.parts_replaced || "—"}</td>
                    <td className="text-emerald-400 font-bold">${r.maintenance_cost?.toFixed(0)}</td>
                    <td>
                      <StatusBadge status={r.status} />
                    </td>
                    <td className="text-slate-400 max-w-xs truncate">{r.notes || "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal Dialog: Log Work Order */}
      {showModal && (
        <div className="fixed inset-0 bg-black/75 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="card bg-[#0e172a] border-slate-700 w-full max-w-lg p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3 mb-4">
              <div className="flex items-center gap-2">
                <Wrench className="text-sky-400" size={18} />
                <h3 className="font-bold text-white text-base">Record Completed Maintenance</h3>
              </div>
              <button onClick={() => setShowModal(false)} className="text-slate-400 hover:text-white">
                ✕
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-3.5 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-400 font-semibold mb-1">Equipment Unit</label>
                  <select
                    value={equipmentId}
                    onChange={(e) => setEquipmentId(e.target.value)}
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg p-2 text-white"
                  >
                    {["HVAC-001", "HVAC-002", "HVAC-003", "HVAC-004", "HVAC-005"].map((eid) => (
                      <option key={eid} value={eid}>
                        {eid}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-slate-400 font-semibold mb-1">Diagnosed Fault</label>
                  <input
                    type="text"
                    required
                    value={fault}
                    onChange={(e) => setFault(e.target.value)}
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg p-2 text-white"
                  />
                </div>
              </div>

              <div>
                <label className="block text-slate-400 font-semibold mb-1">Corrective Action Taken</label>
                <input
                  type="text"
                  required
                  value={actionTaken}
                  onChange={(e) => setActionTaken(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-700 rounded-lg p-2 text-white"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-400 font-semibold mb-1">Assigned Technician</label>
                  <input
                    type="text"
                    required
                    value={technician}
                    onChange={(e) => setTechnician(e.target.value)}
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg p-2 text-white"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 font-semibold mb-1">Cost (USD)</label>
                  <input
                    type="number"
                    required
                    value={cost}
                    onChange={(e) => setCost(e.target.value)}
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg p-2 text-white"
                  />
                </div>
              </div>

              <div>
                <label className="block text-slate-400 font-semibold mb-1">Parts Replaced</label>
                <input
                  type="text"
                  value={partsReplaced}
                  onChange={(e) => setPartsReplaced(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-700 rounded-lg p-2 text-white"
                />
              </div>

              <div>
                <label className="block text-slate-400 font-semibold mb-1">Technician Notes & Verification</label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-700 rounded-lg p-2 text-white"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-3 py-1.5 rounded-lg bg-slate-800 text-slate-300 font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white font-bold transition shadow-md shadow-sky-900/40"
                >
                  Complete & Restore Unit
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
