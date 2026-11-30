import React from "react";

export default function StatCard({
  label,
  value,
  subtext,
  icon: Icon,
  variant = "default", // default, healthy, warning, critical, highlight
  trend,
  className = ""
}) {
  const borderColors = {
    default: "border-slate-800/80 hover:border-slate-700",
    healthy: "border-emerald-900/40 hover:border-emerald-700/60 bg-emerald-950/10",
    warning: "border-amber-900/40 hover:border-amber-700/60 bg-amber-950/10",
    critical: "border-rose-900/50 hover:border-rose-700/70 bg-rose-950/15",
    highlight: "border-sky-800/50 hover:border-sky-600/60 bg-sky-950/15"
  };

  const iconColors = {
    default: "text-slate-400 bg-slate-800/50",
    healthy: "text-emerald-400 bg-emerald-500/10",
    warning: "text-amber-400 bg-amber-500/10",
    critical: "text-rose-400 bg-rose-500/10",
    highlight: "text-sky-400 bg-sky-500/10"
  };

  return (
    <div className={`card p-5 transition-all duration-200 ${borderColors[variant] || borderColors.default} ${className}`}>
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">{label}</span>
        {Icon && (
          <div className={`p-2 rounded-lg ${iconColors[variant] || iconColors.default}`}>
            <Icon size={18} />
          </div>
        )}
      </div>

      <div className="mt-3 flex items-baseline gap-2">
        <span className="text-2xl lg:text-3xl font-black text-white tracking-tight">
          {value !== undefined && value !== null ? value : "—"}
        </span>
        {trend && (
          <span className={`text-xs font-semibold ${trend.startsWith("+") ? "text-amber-400" : "text-emerald-400"}`}>
            {trend}
          </span>
        )}
      </div>

      {subtext && (
        <div className="mt-2 text-xs text-slate-400 flex items-center gap-1.5">
          {subtext}
        </div>
      )}
    </div>
  );
}