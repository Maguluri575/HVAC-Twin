import React, { useEffect, useState } from "react";
import {
  Cpu, Zap, RefreshCw, Upload, CheckCircle2, AlertCircle,
  BarChart, Layers, FileText, Database, ShieldCheck
} from "lucide-react";
import api from "../services/api";
import StatusBadge from "../components/StatusBadge";
import StatCard from "../components/StatCard";

export default function Models() {
  const [modelData, setModelData] = useState({ models: [], active_fault_model: "Random Forest" });
  const [preprocessingStats, setPreprocessingStats] = useState(null);
  const [trainingStatus, setTrainingStatus] = useState("");
  const [selectedFile, setSelectedFile] = useState(null);
  const [uploadStats, setUploadStats] = useState(null);
  const [loading, setLoading] = useState(false);

  const loadData = async () => {
    try {
      const [mRes, pRes] = await Promise.all([
        api.get("/model/status"),
        api.get("/dataset/preprocessing-stats")
      ]);
      setModelData(mRes.data);
      setPreprocessingStats(pRes.data?.statistics);
    } catch (e) {
      console.error(e);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleTrain = async (algo = "all") => {
    setLoading(true);
    setTrainingStatus(`Training ${algo === "all" ? "Random Forest, XGBoost & RUL" : algo} models on multi-source datasets...`);
    try {
      const res = await api.post(`/model/train?algorithm=${algo}`);
      setTrainingStatus("Training completed successfully! Model artifacts and evaluation metrics updated.");
      loadData();
      setTimeout(() => setTrainingStatus(""), 8000);
    } catch (err) {
      setTrainingStatus("Training failed: " + (err.response?.data?.detail || err.message));
    } finally {
      setLoading(false);
    }
  };

  const handleSelectActive = async (name) => {
    try {
      await api.post(`/model/select-active?name=${encodeURIComponent(name)}`);
      loadData();
    } catch (e) {
      console.error(e);
    }
  };

  const handleFileUpload = async (e) => {
    e.preventDefault();
    if (!selectedFile) return;
    const formData = new FormData();
    formData.append("file", selectedFile);
    setLoading(true);

    try {
      const res = await api.post("/dataset/upload", formData, {
        headers: { "Content-Type": "multipart/form-data" }
      });
      setUploadStats(res.data);
      loadData();
    } catch (err) {
      alert("Upload error: " + (err.response?.data?.detail?.error || err.message));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl lg:text-3xl font-black text-white tracking-tight">
            Machine Learning Lifecycle & Preprocessing
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Train, evaluate, and benchmark Random Forest, XGBoost, and RUL models with automated data preprocessing.
          </p>
        </div>

        {/* Global Train Button */}
        <div className="flex items-center gap-2">
          <button
            onClick={() => handleTrain("random_forest")}
            disabled={loading}
            className="px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold transition flex items-center gap-1.5 border border-slate-700 disabled:opacity-50"
          >
            Train Random Forest
          </button>
          <button
            onClick={() => handleTrain("xgboost")}
            disabled={loading}
            className="px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold transition flex items-center gap-1.5 border border-slate-700 disabled:opacity-50"
          >
            Train XGBoost
          </button>
          <button
            onClick={() => handleTrain("all")}
            disabled={loading}
            className="px-4 py-2 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold transition flex items-center gap-1.5 shadow-md shadow-sky-900/30 disabled:opacity-50"
          >
            <RefreshCw size={14} className={loading ? "animate-spin" : ""} /> Train All Models
          </button>
        </div>
      </div>

      {trainingStatus && (
        <div className="p-4 rounded-xl bg-sky-500/15 border border-sky-500/30 text-sky-300 text-xs font-semibold flex items-center gap-2">
          <CheckCircle2 size={16} />
          <span>{trainingStatus}</span>
        </div>
      )}

      {/* Model Benchmark Table */}
      <div className="card overflow-hidden">
        <div className="p-4 bg-slate-900/60 border-b border-slate-800 flex items-center justify-between">
          <div>
            <h2 className="font-bold text-white text-base">Model Registry & Performance Metrics</h2>
            <p className="text-xs text-slate-400">Side-by-side comparison on 25% holdout validation dataset</p>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-xs text-slate-400">Active Inference Engine:</span>
            <span className="badge bg-sky-500/20 text-sky-300 border border-sky-500/30 font-mono text-xs">
              {modelData.active_fault_model}
            </span>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-950/60 text-slate-400 font-semibold border-b border-slate-800">
              <tr>
                <th className="p-3.5">Model Algorithm</th>
                <th>Version</th>
                <th>Trained Date</th>
                <th>Dataset Size</th>
                <th>Accuracy</th>
                <th>Precision</th>
                <th>Recall</th>
                <th>F1 Score</th>
                <th>MAE / RMSE</th>
                <th>Status</th>
                <th className="text-right p-3.5">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {modelData.models?.map((m) => (
                <tr key={m.id} className="hover:bg-slate-800/30">
                  <td className="p-3.5 font-bold text-white flex items-center gap-2">
                    <Cpu size={15} className="text-sky-400" />
                    {m.model_name}
                  </td>
                  <td className="font-mono text-slate-400">{m.version}</td>
                  <td className="text-slate-400 font-mono">
                    {new Date(m.training_date).toLocaleDateString()}
                  </td>
                  <td className="text-slate-300 font-mono">{m.dataset_size?.toLocaleString()} rows</td>
                  <td className="text-emerald-400 font-bold">
                    {m.accuracy ? `${(m.accuracy * 100).toFixed(2)}%` : "—"}
                  </td>
                  <td className="text-slate-300">
                    {m.precision ? `${(m.precision * 100).toFixed(2)}%` : "—"}
                  </td>
                  <td className="text-slate-300">
                    {m.recall ? `${(m.recall * 100).toFixed(2)}%` : "—"}
                  </td>
                  <td className="text-indigo-300 font-bold">
                    {m.f1 ? `${(m.f1 * 100).toFixed(2)}%` : "—"}
                  </td>
                  <td className="text-slate-300 font-mono">
                    {m.mae ? `MAE: ${m.mae} | RMSE: ${m.rmse}` : "—"}
                  </td>
                  <td>
                    <StatusBadge status={m.status} />
                  </td>
                  <td className="p-3.5 text-right">
                    {!m.model_name.includes("RUL") && (
                      <button
                        onClick={() => handleSelectActive(m.model_name)}
                        className={`px-2.5 py-1 rounded text-xs font-bold transition ${
                          m.is_active
                            ? "bg-emerald-500/20 text-emerald-400 border border-emerald-500/40 cursor-default"
                            : "bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white"
                        }`}
                      >
                        {m.is_active ? "Active" : "Activate"}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Section 11: Data Preprocessing Pipeline Audit Statistics */}
      <div className="card p-5">
        <div className="flex items-center gap-2 mb-4">
          <Database className="text-sky-400" size={19} />
          <div>
            <h2 className="font-bold text-white text-base">Data Preprocessing & Data Quality Pipeline</h2>
            <p className="text-xs text-slate-400">
              IQR outlier detection, conservative imputation, timestamp alignment, and scaling statistics
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-5 gap-3 mb-5">
          <div className="p-3.5 rounded-xl bg-slate-900/70 border border-slate-800">
            <span className="text-[10px] text-slate-400 uppercase font-semibold block">Records Received</span>
            <b className="text-2xl font-black text-white mt-1 block">
              {preprocessingStats?.records_received?.toLocaleString() || "9,000"}
            </b>
          </div>
          <div className="p-3.5 rounded-xl bg-slate-900/70 border border-slate-800">
            <span className="text-[10px] text-slate-400 uppercase font-semibold block">Records Cleaned</span>
            <b className="text-2xl font-black text-emerald-400 mt-1 block">
              {preprocessingStats?.records_cleaned?.toLocaleString() || "9,000"}
            </b>
          </div>
          <div className="p-3.5 rounded-xl bg-slate-900/70 border border-slate-800">
            <span className="text-[10px] text-slate-400 uppercase font-semibold block">Missing Handled</span>
            <b className="text-2xl font-black text-amber-400 mt-1 block">
              {preprocessingStats?.missing_values_handled || 0}
            </b>
          </div>
          <div className="p-3.5 rounded-xl bg-slate-900/70 border border-slate-800">
            <span className="text-[10px] text-slate-400 uppercase font-semibold block">Outliers Filtered</span>
            <b className="text-2xl font-black text-rose-400 mt-1 block">
              {preprocessingStats?.outliers_detected || 0}
            </b>
          </div>
          <div className="p-3.5 rounded-xl bg-slate-900/70 border border-slate-800">
            <span className="text-[10px] text-slate-400 uppercase font-semibold block">Duplicates Dropped</span>
            <b className="text-2xl font-black text-slate-300 mt-1 block">
              {preprocessingStats?.duplicates_removed || 0}
            </b>
          </div>
        </div>

        {/* Sensor Distribution Statistics Table */}
        {preprocessingStats?.sensor_stats && (
          <div className="overflow-x-auto pt-2 border-t border-slate-800">
            <span className="text-xs font-bold text-slate-300 block mb-2">Sensor Feature Distributions:</span>
            <table className="w-full text-left text-xs">
              <thead className="text-slate-400 font-semibold">
                <tr>
                  <th className="pb-2">Sensor Parameter</th>
                  <th className="pb-2">Mean</th>
                  <th className="pb-2">Std Dev</th>
                  <th className="pb-2">Observed Min</th>
                  <th className="pb-2">Observed Max</th>
                  <th className="pb-2">Outliers Managed</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/50">
                {Object.entries(preprocessingStats.sensor_stats).map(([k, v]) => (
                  <tr key={k}>
                    <td className="py-1.5 font-bold text-white capitalize">{k.replace("_", " ")}</td>
                    <td className="py-1.5 font-mono text-slate-300">{v.mean}</td>
                    <td className="py-1.5 font-mono text-slate-400">{v.std}</td>
                    <td className="py-1.5 font-mono text-slate-300">{v.min}</td>
                    <td className="py-1.5 font-mono text-slate-300">{v.max}</td>
                    <td className="py-1.5 font-mono text-amber-400">{v.outliers_found}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* CSV Dataset Upload & Validation */}
      <div className="card p-5">
        <div className="flex items-center gap-2 mb-3">
          <Upload className="text-sky-400" size={19} />
          <div>
            <h2 className="font-bold text-white text-base">Upload Custom HVAC Telemetry Dataset</h2>
            <p className="text-xs text-slate-400">
              Support CSV dataset upload with automatic schema verification and playback stream ingestion
            </p>
          </div>
        </div>

        <form onSubmit={handleFileUpload} className="flex flex-wrap items-center gap-3 mt-4">
          <input
            type="file"
            accept=".csv"
            onChange={(e) => setSelectedFile(e.target.files[0])}
            className="text-xs text-slate-400 file:mr-3 file:py-2 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-bold file:bg-slate-800 file:text-white hover:file:bg-slate-700 cursor-pointer"
          />
          <button
            type="submit"
            disabled={!selectedFile || loading}
            className="px-4 py-2 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold transition shadow-md shadow-sky-900/30 disabled:opacity-50"
          >
            {loading ? "Validating & Uploading..." : "Upload & Validate CSV"}
          </button>
        </form>

        {uploadStats && (
          <div className="mt-4 p-4 rounded-xl bg-slate-900/80 border border-slate-800 text-xs space-y-1.5">
            <span className="font-bold text-emerald-400 flex items-center gap-1.5">
              <CheckCircle2 size={14} /> Dataset Schema Validation Passed!
            </span>
            <div className="text-slate-300">
              Cleaned Records: <b>{uploadStats.preprocessing_stats?.records_cleaned}</b> | Missing Values Fixed:{" "}
              <b>{uploadStats.preprocessing_stats?.missing_values_handled}</b> | Outliers Detected:{" "}
              <b>{uploadStats.preprocessing_stats?.outliers_detected}</b>
            </div>
            <div className="text-slate-400 text-[11px]">
              Playback mode initiated. Telemetry is now streaming through the simulation pipeline.
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
