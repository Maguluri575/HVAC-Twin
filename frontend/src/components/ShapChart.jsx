import React from "react";
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, Cell, ReferenceLine } from "recharts";
import { BrainCircuit, Info } from "lucide-react";

export default function ShapChart({ explanation, predictedFault, className = "" }) {
  const contributions = explanation?.contributions || [];
  const method = explanation?.method || "SHAP TreeExplainer";

  // Prepare data with absolute and signed values
  const data = contributions.map((item) => ({
    name: item.feature_name || item.feature,
    rawFeature: item.feature,
    value: Number(item.value || 0),
    sensorVal: item.sensor_value !== undefined ? item.sensor_value : "—",
    impact: item.value > 0 ? "Increases Risk" : "Decreases Risk"
  }));

  const CustomTooltip = ({ active, payload }) => {
    if (active && payload && payload.length) {
      const d = payload[0].payload;
      return (
        <div className="bg-slate-900 border border-slate-700 p-3 rounded-xl shadow-xl text-xs">
          <div className="font-bold text-white text-sm">{d.name}</div>
          <div className="mt-1 text-slate-300">
            Current Sensor Value: <b className="text-white">{d.sensorVal}</b>
          </div>
          <div className="mt-0.5 text-slate-300">
            SHAP Contribution:{" "}
            <b className={d.value > 0 ? "text-rose-400" : "text-emerald-400"}>
              {d.value > 0 ? `+${d.value.toFixed(4)}` : d.value.toFixed(4)}
            </b>
          </div>
          <div className="mt-1 text-[11px] text-slate-400">
            {d.value > 0
              ? `* High value pushes model probability toward ${predictedFault || "Fault"}.`
              : `* Value is within nominal band, reducing fault likelihood.`}
          </div>
        </div>
      );
    }
    return null;
  };

  return (
    <div className={`card p-5 ${className}`}>
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <div className="flex items-center gap-2">
          <BrainCircuit className="text-indigo-400" size={20} />
          <div>
            <h3 className="font-bold text-white text-base">Explainable AI (SHAP Feature Attribution)</h3>
            <span className="text-xs text-slate-400">
              Engine: <span className="text-indigo-300 font-mono">{method}</span>
            </span>
          </div>
        </div>
        {predictedFault && (
          <div className="text-right">
            <span className="text-[11px] text-slate-400 block">Target Predicted Class</span>
            <span className="badge bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 text-xs">
              {predictedFault}
            </span>
          </div>
        )}
      </div>

      <div className="text-xs text-slate-400 mb-4 flex items-center gap-1.5 bg-slate-900/60 p-2.5 rounded-lg border border-slate-800">
        <Info size={14} className="text-sky-400 shrink-0" />
        <span>
          Positive SHAP values (red/orange) elevate fault prediction probability; negative values (cyan) support nominal baseline.
        </span>
      </div>

      <div className="h-64 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} layout="vertical" margin={{ top: 5, right: 25, left: 45, bottom: 5 }}>
            <XAxis type="number" stroke="#64748b" tick={{ fontSize: 11 }} domain={["auto", "auto"]} />
            <YAxis
              type="category"
              dataKey="name"
              stroke="#94a3b8"
              tick={{ fontSize: 11, fontWeight: 500 }}
              width={110}
            />
            <Tooltip content={<CustomTooltip />} />
            <ReferenceLine x={0} stroke="#475569" strokeWidth={1.5} />
            <Bar dataKey="value" radius={[0, 4, 4, 0]}>
              {data.map((entry, index) => (
                <Cell
                  key={`cell-${index}`}
                  fill={
                    entry.value > 0.2
                      ? "#f43f5e" // rose
                      : entry.value > 0
                      ? "#fb923c" // orange
                      : "#06b6d4" // cyan
                  }
                />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>

      <div className="mt-3 pt-3 border-t border-slate-800/80 flex flex-wrap items-center justify-between text-[11px] text-slate-400">
        <div className="flex items-center gap-3">
          <span className="flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded bg-rose-500"></span> Primary Fault Driver (+SHAP)
          </span>
          <span className="flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded bg-cyan-500"></span> Normalizing Factor (-SHAP)
          </span>
        </div>
        <span className="text-slate-500">TreeExplainer Game-Theoretic Metric</span>
      </div>
    </div>
  );
}
