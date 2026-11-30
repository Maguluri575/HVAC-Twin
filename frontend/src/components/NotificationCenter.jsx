import React, { useState, useEffect, useRef } from "react";
import { Bell, Check, CheckCheck, AlertTriangle, AlertCircle, Info, X } from "lucide-react";
import api from "../services/api";

export default function NotificationCenter() {
  const [open, setOpen] = useState(false);
  const [alerts, setAlerts] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const panelRef = useRef(null);

  const userStr = localStorage.getItem("user");
  const user = userStr ? JSON.parse(userStr) : { role: "viewer" };
  const canAcknowledge = user.role.toLowerCase() !== "viewer";

  const fetchAlerts = async () => {
    try {
      const res = await api.get("/alerts");
      setAlerts(res.data.alerts || []);
      setUnreadCount(res.data.unread_count || 0);
    } catch (e) {
      // ignore when server starting
    }
  };

  useEffect(() => {
    fetchAlerts();
    const interval = setInterval(fetchAlerts, 4000);
    return () => clearInterval(interval);
  }, []);

  // Close on outside click
  useEffect(() => {
    function handleClickOutside(event) {
      if (panelRef.current && !panelRef.current.contains(event.target)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const acknowledgeAlert = async (id) => {
    try {
      await api.post(`/alerts/${id}/ack`);
      fetchAlerts();
    } catch (e) {
      console.error(e);
    }
  };

  const acknowledgeAll = async () => {
    try {
      await api.post("/alerts/ack-all");
      fetchAlerts();
    } catch (e) {
      console.error(e);
    }
  };

  return (
    <div className="relative" ref={panelRef}>
      <button
        onClick={() => setOpen(!open)}
        className="relative p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition"
        title="Active Alerts"
      >
        <Bell size={19} />
        {unreadCount > 0 && (
          <span className="absolute top-1 right-1 flex h-4 w-4">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-400 opacity-75"></span>
            <span className="relative inline-flex rounded-full h-4 w-4 bg-rose-600 text-[10px] font-bold text-white items-center justify-center">
              {unreadCount > 9 ? "9+" : unreadCount}
            </span>
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 mt-3 w-80 md:w-96 card bg-[#0e172a] shadow-2xl z-50 overflow-hidden border border-slate-700">
          <div className="p-3.5 bg-slate-900/80 border-b border-slate-800 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="font-bold text-sm text-white">System Alerts</span>
              {unreadCount > 0 && (
                <span className="badge bg-rose-500/20 text-rose-400 border border-rose-500/30 text-[10px]">
                  {unreadCount} Unread
                </span>
              )}
            </div>
            <div className="flex items-center gap-2">
              {unreadCount > 0 && canAcknowledge && (
                <button
                  onClick={acknowledgeAll}
                  className="text-xs text-sky-400 hover:text-sky-300 flex items-center gap-1 font-semibold"
                >
                  <CheckCheck size={14} /> Ack All
                </button>
              )}
              <button onClick={() => setOpen(false)} className="text-slate-400 hover:text-white">
                <X size={16} />
              </button>
            </div>
          </div>

          <div className="max-h-80 overflow-y-auto divide-y divide-slate-800/60 text-xs">
            {alerts.length === 0 ? (
              <div className="p-6 text-center text-slate-500">No active alerts detected.</div>
            ) : (
              alerts.map((a) => (
                <div
                  key={a.id}
                  className={`p-3 transition-colors ${
                    a.acknowledged ? "bg-slate-950/40 opacity-70" : "bg-slate-900/30 hover:bg-slate-800/40"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-start gap-2">
                      {a.severity === "CRITICAL" ? (
                        <AlertCircle className="text-rose-400 shrink-0 mt-0.5" size={15} />
                      ) : (
                        <AlertTriangle className="text-amber-400 shrink-0 mt-0.5" size={15} />
                      )}
                      <div>
                        <div className="flex items-center gap-1.5">
                          <span className="font-bold text-white">{a.equipment_id}</span>
                          <span className="text-[10px] text-slate-500">· {a.alert_type}</span>
                        </div>
                        <p className="text-slate-300 mt-1">{a.message}</p>
                        <span className="text-[10px] text-slate-500 mt-1 block">
                          {new Date(a.timestamp).toLocaleTimeString()}
                        </span>
                      </div>
                    </div>
                    {!a.acknowledged && canAcknowledge && (
                      <button
                        onClick={() => acknowledgeAlert(a.id)}
                        className="text-xs px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white shrink-0"
                        title="Acknowledge Alert"
                      >
                        <Check size={13} />
                      </button>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
