import React from "react";

export default function StatusBadge({ status, className = "" }) {
  const s = String(status || "").toUpperCase();
  
  if (s === "HEALTHY" || s === "NORMAL" || s === "READY" || s === "COMPLETED" || s === "LOW") {
    return (
      <span className={`badge bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 ${className}`}>
        <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse"></span>
        {status || "Healthy"}
      </span>
    );
  }
  
  if (s === "WARNING" || s === "MEDIUM" || s === "MAINTAIN" || s === "ESTIMATE") {
    return (
      <span className={`badge bg-amber-500/15 text-amber-400 border border-amber-500/30 ${className}`}>
        <span className="w-1.5 h-1.5 rounded-full bg-amber-400"></span>
        {status || "Warning"}
      </span>
    );
  }
  
  if (s === "CRITICAL" || s === "HIGH" || s === "REPAIR" || s === "FAILED" || s === "TRIPPED") {
    return (
      <span className={`badge bg-rose-500/20 text-rose-400 border border-rose-500/40 shadow-sm shadow-rose-900/50 ${className}`}>
        <span className="w-1.5 h-1.5 rounded-full bg-rose-400 animate-ping"></span>
        {status || "Critical"}
      </span>
    );
  }

  return (
    <span className={`badge bg-slate-800 text-slate-300 border border-slate-700 ${className}`}>
      <span className="w-1.5 h-1.5 rounded-full bg-slate-400"></span>
      {status || "Info"}
    </span>
  );
}