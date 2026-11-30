import React, { useEffect, useState } from "react";
import { NavLink, Outlet, useNavigate } from "react-router-dom";
import {
  Activity, LayoutDashboard, Settings, LogOut, Wrench, BrainCircuit,
  TriangleAlert, BarChart3, Box, ShieldCheck, Cpu, Play, Pause,
  Layers, Menu, X
} from "lucide-react";
import NotificationCenter from "../components/NotificationCenter";
import api from "../services/api";

const links = [
  { to: "/", label: "Dashboard", icon: LayoutDashboard, allowedRoles: ["admin", "engineer", "viewer"] },
  { to: "/hvac", label: "HVAC Fleet", icon: Activity, allowedRoles: ["admin", "engineer", "viewer"] },
  { to: "/monitor", label: "Live Monitoring", icon: BarChart3, allowedRoles: ["admin", "engineer", "viewer"] },
  { to: "/faults", label: "Fault Detection", icon: TriangleAlert, allowedRoles: ["admin", "engineer"] },
  { to: "/rul", label: "RUL Prediction", icon: Wrench, allowedRoles: ["admin", "engineer"] },
  { to: "/explain", label: "Explainable AI", icon: BrainCircuit, allowedRoles: ["admin"] },
  { to: "/twin", label: "Digital Twin", icon: Box, allowedRoles: ["admin", "engineer", "viewer"] },
  { to: "/risk", label: "Risk & Priority", icon: ShieldCheck, allowedRoles: ["admin", "engineer"] },
  { to: "/maintenance", label: "Maintenance & CMMS", icon: Wrench, allowedRoles: ["admin", "engineer"] },
  { to: "/analytics", label: "Reliability Analytics", icon: BarChart3, allowedRoles: ["admin"] },
  { to: "/models", label: "Model Hub", icon: Layers, allowedRoles: ["admin"] },
  { to: "/settings", label: "Simulation Studio", icon: Settings, allowedRoles: ["admin"] }
];

export default function AppLayout() {
  const navigate = useNavigate();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [simStatus, setSimStatus] = useState({ running: true, speed: 1 });

  const userStr = localStorage.getItem("user");
  const user = userStr ? JSON.parse(userStr) : { email: "admin@hvac.local", role: "admin" };
  const normalizeRole = (r) => {
    if (!r) return "admin";
    const str = String(r).toLowerCase();
    if (str.includes("admin")) return "admin";
    if (str.includes("engineer") || str.includes("maintenance")) return "engineer";
    if (str.includes("viewer")) return "viewer";
    return str;
  };
  const userRole = normalizeRole(user.role);

  const filteredLinks = links.filter(link => !link.allowedRoles || link.allowedRoles.includes(userRole));

  useEffect(() => {
    const checkSim = async () => {
      try {
        const res = await api.get("/simulation/status");
        setSimStatus(res.data.simulation || { running: true, speed: 1 });
      } catch (e) {}
    };
    checkSim();
    const i = setInterval(checkSim, 4000);
    return () => clearInterval(i);
  }, []);

  const handleLogout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    navigate("/portal");
  };

  return (
    <div className="min-h-screen flex bg-[#060b14] text-slate-100">
      {/* Sidebar Navigation (Desktop) */}
      <aside className="w-64 bg-[#091120] border-r border-slate-800/80 flex flex-col justify-between hidden md:flex shrink-0">
        <div className="p-4">
          {/* Logo & Title */}
          <div className="flex items-center gap-2.5 px-2 mb-1">
            <div className="p-2 rounded-xl bg-sky-600 text-white shadow-lg shadow-sky-950/60">
              <Cpu size={20} />
            </div>
            <div>
              <div className="text-base font-black text-white tracking-tight leading-none">
                HVAC Twin AI
              </div>
              <span className="text-[10px] text-sky-400 font-semibold tracking-wider uppercase">
                Predictive Maintenance
              </span>
            </div>
          </div>

          <nav className="space-y-1 mt-6">
            {filteredLinks.map(({ to, label, icon: Icon }) => (
              <NavLink
                key={to}
                to={to}
                end={to === "/"}
                className={({ isActive }) =>
                  `flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-semibold transition ${
                    isActive
                      ? "bg-sky-600 text-white shadow-md shadow-sky-950/50"
                      : "text-slate-400 hover:bg-slate-800/60 hover:text-white"
                  }`
                }
              >
                <Icon size={16} />
                <span>{label}</span>
              </NavLink>
            ))}
          </nav>
        </div>

        {/* Operational Telemetry Status in Sidebar */}
        <div className="p-4 m-3 card bg-[#0c1626] border-emerald-950/60 text-xs">
          <div className="flex items-center gap-1.5 font-bold text-emerald-400">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse shadow-sm shadow-emerald-400"></span>
            Live Operational Telemetry
          </div>
          <p className="mt-1 text-[11px] text-slate-400 leading-relaxed">
            Connected to live HVAC telemetry stream. Real-time ML diagnostic engine active.
          </p>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        
        {/* Top Header Bar */}
        <header className="h-16 border-b border-slate-800/80 flex items-center justify-between px-4 lg:px-6 sticky top-0 bg-[#070d18]/95 backdrop-blur-md z-30">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="p-2 rounded-lg text-slate-400 hover:text-white md:hidden"
            >
              {mobileMenuOpen ? <X size={20} /> : <Menu size={20} />}
            </button>
            <div className="hidden sm:block">
              <span className="text-xs font-bold text-slate-300">
                Explainable Digital Twin & Machine Learning Framework
              </span>
            </div>
          </div>

          {/* Right Controls: Sim status, Alert Bell, User Role & Logout */}
          <div className="flex items-center gap-3.5">
            {/* Simulation Status Pill */}
            <NavLink
              to="/settings"
              className={`hidden sm:flex items-center gap-2 px-2.5 py-1 rounded-full text-xs font-bold border transition ${
                simStatus.running
                  ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/30 hover:bg-emerald-500/20"
                  : "bg-amber-500/10 text-amber-400 border-amber-500/30 hover:bg-amber-500/20"
              }`}
            >
              <span
                className={`w-2 h-2 rounded-full ${
                  simStatus.running ? "bg-emerald-400 animate-pulse" : "bg-amber-400"
                }`}
              ></span>
              <span>{simStatus.running ? `Simulation: ${simStatus.speed}x` : "Paused"}</span>
            </NavLink>

            {/* Notification Drawer */}
            <NotificationCenter />

            {/* User Profile & Logout */}
            <div className="flex items-center gap-2.5 pl-2 border-l border-slate-800">
              <div className="hidden lg:block text-right">
                <span className="text-xs font-semibold text-white block leading-tight">{user.email}</span>
                <span className="text-[10px] text-sky-400 font-bold uppercase">{user.role}</span>
              </div>
              <span className="badge bg-slate-800 text-slate-300 border border-slate-700 text-[10px] lg:hidden">
                {user.role}
              </span>
              <button
                onClick={handleLogout}
                className="p-2 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-rose-950/30 transition"
                title="Sign Out"
              >
                <LogOut size={17} />
              </button>
            </div>
          </div>
        </header>

        {/* Mobile Slide-Out Drawer */}
        {mobileMenuOpen && (
          <div className="md:hidden bg-[#091120] border-b border-slate-800 p-4 space-y-1">
            {filteredLinks.map(({ to, label, icon: Icon }) => (
              <NavLink
                key={to}
                to={to}
                end={to === "/"}
                onClick={() => setMobileMenuOpen(false)}
                className={({ isActive }) =>
                  `flex items-center gap-3 px-3 py-2 rounded-lg text-xs font-semibold ${
                    isActive ? "bg-sky-600 text-white" : "text-slate-400 hover:bg-slate-800"
                  }`
                }
              >
                <Icon size={16} />
                <span>{label}</span>
              </NavLink>
            ))}
          </div>
        )}

        {/* Page Outlet */}
        <main className="flex-1 p-4 lg:p-6 max-w-7xl w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
