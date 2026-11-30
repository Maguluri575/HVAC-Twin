import React, { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import {
  Shield,
  Wrench,
  Eye,
  Lock,
  Mail,
  User,
  ArrowRight,
  ArrowLeft,
  Zap,
  AlertCircle,
  CheckCircle2,
  EyeOff,
} from "lucide-react";
import api from "../services/api";

export const PORTAL_CONFIGS = {
  admin: {
    key: "admin",
    title: "Administrator Portal",
    shortLabel: "Admin",
    subtitle: "Full System Access & Telemetry Control",
    route: "/login/admin",
    icon: Shield,
    accent: "#38bdf8",
    gradient: "linear-gradient(135deg, #0284c7, #2563eb)",
    border: "rgba(56,189,248,0.32)",
    softBg: "rgba(56,189,248,0.14)",
    glow: "rgba(56,189,248,0.28)",
    defaultEmail: "admin@hvac.local",
    defaultPassword: "admin123",
    defaultName: "System Administrator",
    badge: "Full Access",
    showPortalSwitcher: false,
    showModules: false,
    showQuickLogin: false,
    allowRegister: false,
    showDemoHint: false,
    prefillCredentials: false,
    permissions: [
      "Dashboard, HVAC Fleet & Live Telemetry",
      "Fault Detection, RUL, Risk & CMMS",
      "Explainable AI (SHAP), Analytics & Model Hub",
      "Simulation Studio & System Configuration",
    ],
  },
  engineer: {
    key: "engineer",
    title: "Field Engineer Portal",
    shortLabel: "Engineer",
    subtitle: "CMMS Work Orders, Fault Diagnostics & RUL Analysis",
    route: "/login/engineer",
    icon: Wrench,
    accent: "#fbbf24",
    gradient: "linear-gradient(135deg, #d97706, #b45309)",
    border: "rgba(251,191,36,0.32)",
    softBg: "rgba(251,191,36,0.14)",
    glow: "rgba(251,191,36,0.28)",
    defaultEmail: "engineer@hvac.local",
    defaultPassword: "engineer123",
    defaultName: "Field Engineer",
    badge: "Operational",
    showPortalSwitcher: false,
    showModules: false,
    showQuickLogin: false,
    allowRegister: true,
    showDemoHint: false,
    prefillCredentials: false,
    permissions: [
      "Dashboard, HVAC Fleet & Live Telemetry",
      "Fault Detection & 2D Digital Twin",
      "RUL Prediction & Risk Prioritization",
      "Maintenance Scheduling & CMMS Logs",
    ],
  },
  viewer: {
    key: "viewer",
    title: "Viewer Portal",
    shortLabel: "Viewer",
    subtitle: "Read-Only Telemetry, Fleet Status & Digital Twin Monitoring",
    route: "/login/viewer",
    icon: Eye,
    accent: "#34d399",
    gradient: "linear-gradient(135deg, #059669, #047857)",
    border: "rgba(52,211,153,0.32)",
    softBg: "rgba(52,211,153,0.14)",
    glow: "rgba(52,211,153,0.28)",
    defaultEmail: "viewer@hvac.local",
    defaultPassword: "viewer123",
    defaultName: "Dashboard Viewer",
    badge: "Read Only",
    showPortalSwitcher: false,
    showModules: false,
    showQuickLogin: false,
    allowRegister: true,
    showDemoHint: false,
    prefillCredentials: false,
    permissions: [
      "Fleet Health Overview Dashboard",
      "HVAC Equipment Inventory",
      "Real-Time Sensor Monitoring",
      "Interactive 2D Digital Twin View",
    ],
  },
};

function normalizeRole(role) {
  const r = String(role || "").toLowerCase();
  if (r.includes("admin")) return "admin";
  if (r.includes("engineer") || r.includes("maintenance")) return "engineer";
  if (r.includes("viewer")) return "viewer";
  return r;
}

export default function PortalLoginLayout({ portalKey }) {
  const navigate = useNavigate();
  const config = PORTAL_CONFIGS[portalKey] || PORTAL_CONFIGS.viewer;
  const Icon = config.icon;

  const [mode, setMode] = useState("login"); // "login" | "register"
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState(config.prefillCredentials ? config.defaultEmail : "");
  const [password, setPassword] = useState(config.prefillCredentials ? config.defaultPassword : "");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  const completeSession = (data, portalRoleKey) => {
    const normalized = normalizeRole(data?.user?.role || portalRoleKey);
    localStorage.setItem("token", data.access_token);
    localStorage.setItem(
      "user",
      JSON.stringify({
        ...data.user,
        role: normalized,
      })
    );
    navigate("/");
  };

  const handleQuickLogin = async () => {
    setLoading(true);
    setError("");
    setSuccessMsg("");
    try {
      const res = await api.get(`/auth/quick-token/${config.key}`);
      completeSession(res.data, config.key);
    } catch (err) {
      setError(
        err?.response?.data?.detail ||
          "Unable to reach authentication server. Please verify the backend is running."
      );
    } finally {
      setLoading(false);
    }
  };

  const handleCredentialSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    setSuccessMsg("");

    try {
      if (config.allowRegister && mode === "register") {
        await api.post("/auth/register", {
          full_name: fullName.trim(),
          email: email.trim(),
          password,
          role: config.key,
        });
        setSuccessMsg(`Account created for ${config.shortLabel} Portal. Signing you in...`);
      }

      const formBody = new URLSearchParams();
      formBody.append("username", email.trim());
      formBody.append("password", password);

      const res = await api.post("/auth/login", formBody, {
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
      });

      const accountRole = normalizeRole(res.data?.user?.role);
      if (accountRole !== config.key) {
        const targetPortal = PORTAL_CONFIGS[accountRole];
        setError(
          `This account has the "${accountRole}" role, not "${config.key}". Please switch to the ${
            targetPortal ? targetPortal.title : accountRole
          } below.`
        );
        setLoading(false);
        return;
      }

      completeSession(res.data, config.key);
    } catch (err) {
      if (!err?.response) {
        const targetApi = api.defaults.baseURL || "http://localhost:8000";
        setError(
          `Cannot reach backend server (${targetApi}). Deploy your backend on Render/Railway and set VITE_API_URL in Vercel (or run locally).`
        );
      } else {
        setError(
          err.response?.data?.detail ||
            "Authentication failed. Check your email, password, and selected portal."
        );
      }
    } finally {
      setLoading(false);
    }
  };

  const switchMode = (nextMode) => {
    setMode(nextMode);
    setError("");
    setSuccessMsg("");
    if (nextMode === "register") {
      setFullName("");
      setEmail("");
      setPassword("");
    } else {
      setEmail(config.defaultEmail);
      setPassword(config.defaultPassword);
    }
  };

  const inputStyle = {
    width: "100%",
    padding: "11px 14px 11px 40px",
    borderRadius: "12px",
    background: "rgba(10,18,34,0.85)",
    border: `1px solid ${config.border}`,
    color: "#f1f5f9",
    fontSize: "13px",
    outline: "none",
    boxSizing: "border-box",
  };

  return (
    <div
      style={{
        minHeight: "100vh",
        background:
          "radial-gradient(ellipse 120% 80% at 50% -10%, #0b1a35 0%, #060b14 60%, #03050d 100%)",
        fontFamily: "'Inter', 'Segoe UI', system-ui, sans-serif",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "24px 16px",
        position: "relative",
      }}
    >
      <div
        style={{
          width: "100%",
          maxWidth: "480px",
          borderRadius: "24px",
          background: "rgba(14,23,40,0.88)",
          backdropFilter: "blur(20px)",
          border: `1px solid ${config.border}`,
          boxShadow: `0 0 50px ${config.glow}, 0 25px 50px -12px rgba(0,0,0,0.7)`,
          padding: "32px 28px",
          position: "relative",
          zIndex: 10,
        }}
      >
        {/* Top Navigation Row */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "12px",
            marginBottom: "20px",
            flexWrap: "wrap",
          }}
        >
          <Link
            to="/portal"
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "6px",
              color: "#94a3b8",
              fontSize: "12px",
              fontWeight: 600,
              textDecoration: "none",
            }}
          >
            <ArrowLeft size={14} /> All Portals
          </Link>

          {/* Portal Switcher Pills */}
          {config.showPortalSwitcher && (
            <div style={{ display: "flex", gap: "6px" }}>
              {Object.values(PORTAL_CONFIGS).map((p) => {
                const active = p.key === config.key;
                return (
                  <Link
                    key={p.key}
                    to={p.route}
                    style={{
                      padding: "4px 10px",
                      borderRadius: "999px",
                      fontSize: "11px",
                      fontWeight: 700,
                      textDecoration: "none",
                      border: `1px solid ${active ? p.accent : "rgba(51,65,85,0.7)"}`,
                      background: active ? p.softBg : "rgba(15,23,42,0.7)",
                      color: active ? p.accent : "#64748b",
                    }}
                  >
                    {p.shortLabel}
                  </Link>
                );
              })}
            </div>
          )}
        </div>

        {/* Portal Header */}
        <div style={{ display: "flex", alignItems: "center", gap: "14px", marginBottom: "18px" }}>
          <div
            style={{
              width: "54px",
              height: "54px",
              borderRadius: "16px",
              background: config.softBg,
              border: `1px solid ${config.border}`,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              boxShadow: `0 0 20px ${config.glow}`,
              flexShrink: 0,
            }}
          >
            <Icon size={26} color={config.accent} />
          </div>
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
              <h1 style={{ color: "#f1f5f9", fontSize: "20px", fontWeight: 800, margin: 0 }}>
                {config.title}
              </h1>
              <span
                style={{
                  fontSize: "10px",
                  fontWeight: 700,
                  padding: "2px 8px",
                  borderRadius: "999px",
                  background: config.softBg,
                  color: config.accent,
                  border: `1px solid ${config.border}`,
                }}
              >
                {config.badge}
              </span>
            </div>
            <p style={{ color: "#94a3b8", fontSize: "12px", margin: "4px 0 0", lineHeight: 1.4 }}>
              {config.subtitle}
            </p>
          </div>
        </div>

        {/* Portal Scope Summary */}
        {config.showModules && (
          <div
            style={{
              padding: "12px 14px",
              borderRadius: "14px",
              background: "rgba(9,17,32,0.7)",
              border: "1px solid rgba(30,48,77,0.7)",
              marginBottom: "18px",
            }}
          >
            <div
              style={{
                color: "#64748b",
                fontSize: "10px",
                fontWeight: 700,
                textTransform: "uppercase",
                letterSpacing: "0.7px",
                marginBottom: "8px",
              }}
            >
              Portal Modules Included
            </div>
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "1fr 1fr",
                gap: "6px 10px",
              }}
            >
              {config.permissions.map((item) => (
                <div
                  key={item}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "6px",
                    color: "#cbd5e1",
                    fontSize: "11px",
                    lineHeight: 1.3,
                  }}
                >
                  <CheckCircle2 size={12} color={config.accent} style={{ flexShrink: 0 }} />
                  <span>{item}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Instant Demo Sign In */}
        {config.showQuickLogin && (
          <button
            type="button"
            onClick={handleQuickLogin}
            disabled={loading}
            style={{
              width: "100%",
              padding: "13px 18px",
              borderRadius: "14px",
              border: `1px solid ${config.accent}`,
              background: config.gradient,
              color: "#ffffff",
              fontWeight: 800,
              fontSize: "13px",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: "8px",
              cursor: loading ? "not-allowed" : "pointer",
              opacity: loading ? 0.75 : 1,
              boxShadow: `0 0 24px ${config.glow}`,
            }}
          >
            <Zap size={16} />
            <span>
              {loading
                ? "Authenticating..."
                : `1-Click Demo Sign In (${config.shortLabel})`}
            </span>
            <ArrowRight size={16} />
          </button>
        )}

        {/* Sign In / Create Account Tabs */}
        {config.allowRegister && (
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "1fr 1fr",
              gap: "6px",
              marginTop: "18px",
              marginBottom: "16px",
              padding: "4px",
              borderRadius: "12px",
              background: "rgba(9,17,32,0.8)",
              border: "1px solid rgba(30,48,77,0.7)",
            }}
          >
            <button
              type="button"
              onClick={() => switchMode("login")}
              style={{
                padding: "8px",
                borderRadius: "9px",
                border: "none",
                cursor: "pointer",
                fontSize: "12px",
                fontWeight: 700,
                background: mode === "login" ? config.softBg : "transparent",
                color: mode === "login" ? config.accent : "#64748b",
              }}
            >
              Sign In with Email
            </button>
            <button
              type="button"
              onClick={() => switchMode("register")}
              style={{
                padding: "8px",
                borderRadius: "9px",
                border: "none",
                cursor: "pointer",
                fontSize: "12px",
                fontWeight: 700,
                background: mode === "register" ? config.softBg : "transparent",
                color: mode === "register" ? config.accent : "#64748b",
              }}
            >
              Register {config.shortLabel}
            </button>
          </div>
        )}

        {/* Status Alerts */}
        {error && (
          <div
            style={{
              display: "flex",
              alignItems: "flex-start",
              gap: "8px",
              padding: "10px 12px",
              borderRadius: "12px",
              background: "rgba(244,63,94,0.12)",
              border: "1px solid rgba(244,63,94,0.4)",
              color: "#fda4af",
              fontSize: "12px",
              marginBottom: "14px",
            }}
          >
            <AlertCircle size={15} style={{ flexShrink: 0, marginTop: "1px" }} />
            <span>{error}</span>
          </div>
        )}

        {successMsg && (
          <div
            style={{
              display: "flex",
              alignItems: "flex-start",
              gap: "8px",
              padding: "10px 12px",
              borderRadius: "12px",
              background: "rgba(52,211,153,0.12)",
              border: "1px solid rgba(52,211,153,0.4)",
              color: "#6ee7b7",
              fontSize: "12px",
              marginBottom: "14px",
            }}
          >
            <CheckCircle2 size={15} style={{ flexShrink: 0, marginTop: "1px" }} />
            <span>{successMsg}</span>
          </div>
        )}

        {/* Credentials Form */}
        <form
          onSubmit={handleCredentialSubmit}
          style={{ display: "flex", flexDirection: "column", gap: "14px" }}
        >
          {config.allowRegister && mode === "register" && (
            <div>
              <label
                style={{
                  color: "#94a3b8",
                  fontSize: "11px",
                  fontWeight: 700,
                  textTransform: "uppercase",
                  letterSpacing: "0.5px",
                  display: "block",
                  marginBottom: "6px",
                }}
              >
                Full Name
              </label>
              <div style={{ position: "relative" }}>
                <User
                  size={16}
                  color="#64748b"
                  style={{
                    position: "absolute",
                    left: "14px",
                    top: "50%",
                    transform: "translateY(-50%)",
                  }}
                />
                <input
                  type="text"
                  required
                  placeholder={`e.g. ${config.defaultName}`}
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  style={inputStyle}
                />
              </div>
            </div>
          )}

          <div>
            <label
              style={{
                color: "#94a3b8",
                fontSize: "11px",
                fontWeight: 700,
                textTransform: "uppercase",
                letterSpacing: "0.5px",
                display: "block",
                marginBottom: "6px",
              }}
            >
              {config.shortLabel} Email Address
            </label>
            <div style={{ position: "relative" }}>
              <Mail
                size={16}
                color="#64748b"
                style={{
                  position: "absolute",
                  left: "14px",
                  top: "50%",
                  transform: "translateY(-50%)",
                }}
              />
              <input
                type="email"
                required
                placeholder={`Enter ${config.shortLabel.toLowerCase()} email`}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                style={inputStyle}
              />
            </div>
          </div>

          <div>
            <label
              style={{
                color: "#94a3b8",
                fontSize: "11px",
                fontWeight: 700,
                textTransform: "uppercase",
                letterSpacing: "0.5px",
                display: "block",
                marginBottom: "6px",
              }}
            >
              Password
            </label>
            <div style={{ position: "relative" }}>
              <Lock
                size={16}
                color="#64748b"
                style={{
                  position: "absolute",
                  left: "14px",
                  top: "50%",
                  transform: "translateY(-50%)",
                }}
              />
              <input
                type={showPassword ? "text" : "password"}
                required
                minLength={mode === "register" ? 6 : 1}
                placeholder="Enter password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                style={{ ...inputStyle, paddingRight: "40px" }}
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label="Toggle password visibility"
                style={{
                  position: "absolute",
                  right: "12px",
                  top: "50%",
                  transform: "translateY(-50%)",
                  background: "transparent",
                  border: "none",
                  color: "#64748b",
                  cursor: "pointer",
                  padding: 0,
                  display: "flex",
                }}
              >
                {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            style={{
              padding: "12px",
              borderRadius: "12px",
              border: `1px solid ${config.border}`,
              background: config.softBg,
              color: config.accent,
              fontWeight: 700,
              fontSize: "13px",
              cursor: loading ? "not-allowed" : "pointer",
              marginTop: "2px",
            }}
          >
            {config.allowRegister && mode === "register"
              ? `Create ${config.shortLabel} Account & Enter`
              : `Sign In to ${config.title}`}
          </button>
        </form>

        {config.showDemoHint && (
          <div
            style={{
              marginTop: "14px",
              textAlign: "center",
              color: "#64748b",
              fontSize: "11px",
            }}
          >
            Demo account: <code style={{ color: "#94a3b8" }}>{config.defaultEmail}</code> /{" "}
            <code style={{ color: "#94a3b8" }}>{config.defaultPassword}</code>
          </div>
        )}
      </div>
    </div>
  );
}

