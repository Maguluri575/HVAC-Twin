import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Shield,
  Wrench,
  Eye,
  Cpu,
  Activity,
  Zap,
  ThermometerSun,
  Wind,
  ChevronRight,
  Server,
  BarChart3,
  Lock,
} from "lucide-react";

const PARTICLES = Array.from({ length: 18 }, (_, i) => ({
  id: i,
  x: Math.random() * 100,
  y: Math.random() * 100,
  size: Math.random() * 3 + 1,
  duration: Math.random() * 6 + 4,
  delay: Math.random() * 4,
}));

const ROLES = [
  {
    key: "admin",
    label: "Administrator",
    shortLabel: "Admin",
    icon: Shield,
    route: "/login/admin",
    glowColor: "rgba(56, 189, 248, 0.35)",
    borderColor: "rgba(56, 189, 248, 0.5)",
    hoverBorder: "rgba(56, 189, 248, 0.8)",
    accentColor: "#38bdf8",
    description: "Full system control & configuration",
    capabilities: ["User Management", "System Config", "All Analytics", "Role Assignment"],
    badge: "Full Access",
  },
  {
    key: "engineer",
    label: "Field Engineer",
    shortLabel: "Engineer",
    icon: Wrench,
    route: "/login/engineer",
    glowColor: "rgba(251, 191, 36, 0.35)",
    borderColor: "rgba(251, 191, 36, 0.5)",
    hoverBorder: "rgba(251, 191, 36, 0.8)",
    accentColor: "#fbbf24",
    description: "CMMS, Twins & Maintenance ops",
    capabilities: ["Fault Detection", "CMMS Tickets", "Digital Twins", "Maintenance Plans"],
    badge: "Operational",
  },
  {
    key: "viewer",
    label: "Viewer",
    shortLabel: "Viewer",
    icon: Eye,
    route: "/login/viewer",
    glowColor: "rgba(52, 211, 153, 0.35)",
    borderColor: "rgba(52, 211, 153, 0.5)",
    hoverBorder: "rgba(52, 211, 153, 0.8)",
    accentColor: "#34d399",
    description: "Dashboard & real-time monitoring",
    capabilities: ["Live Dashboard", "Analytics View", "Sensor Telemetry", "Reports"],
    badge: "Read Only",
  },
];

const STATS = [
  { icon: Server, label: "Active Units", value: "24" },
  { icon: Activity, label: "Uptime", value: "99.8%" },
  { icon: BarChart3, label: "Accuracy", value: "97.3%" },
  { icon: ThermometerSun, label: "Sensors", value: "192" },
];

export default function LandingPage() {
  const navigate = useNavigate();
  const [hovered, setHovered] = useState(null);

  const handlePortalOpen = (role) => {
    navigate(role.route);
  };

  return (
    <div
      style={{
        minHeight: "100vh",
        background: "radial-gradient(ellipse 120% 80% at 50% -10%, #0b1a35 0%, #060b14 60%, #03050d 100%)",
        fontFamily: "'Inter', 'Segoe UI', system-ui, sans-serif",
        overflowX: "hidden",
        position: "relative",
      }}
    >
      {/* Animated Grid Background */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          backgroundImage:
            "linear-gradient(rgba(56,189,248,0.04) 1px, transparent 1px), linear-gradient(90deg, rgba(56,189,248,0.04) 1px, transparent 1px)",
          backgroundSize: "60px 60px",
          pointerEvents: "none",
        }}
      />

      {/* Floating Particles */}
      <div style={{ position: "absolute", inset: 0, pointerEvents: "none", overflow: "hidden" }}>
        {PARTICLES.map((p) => (
          <div
            key={p.id}
            style={{
              position: "absolute",
              left: `${p.x}%`,
              top: `${p.y}%`,
              width: `${p.size}px`,
              height: `${p.size}px`,
              borderRadius: "50%",
              background: "rgba(56,189,248,0.25)",
              animation: `float-particle ${p.duration}s ease-in-out ${p.delay}s infinite`,
            }}
          />
        ))}
      </div>

      {/* Glowing Orbs */}
      <div
        style={{
          position: "absolute",
          top: "-200px",
          left: "-200px",
          width: "600px",
          height: "600px",
          borderRadius: "50%",
          background: "radial-gradient(circle, rgba(56,189,248,0.08) 0%, transparent 70%)",
          pointerEvents: "none",
        }}
      />
      <div
        style={{
          position: "absolute",
          bottom: "-200px",
          right: "-200px",
          width: "700px",
          height: "700px",
          borderRadius: "50%",
          background: "radial-gradient(circle, rgba(139,92,246,0.07) 0%, transparent 70%)",
          pointerEvents: "none",
        }}
      />

      <div style={{ position: "relative", zIndex: 10 }}>
        {/* HEADER */}
        <header
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            padding: "20px 40px",
            borderBottom: "1px solid rgba(56,189,248,0.08)",
            backdropFilter: "blur(12px)",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
            <div
              style={{
                width: "40px",
                height: "40px",
                borderRadius: "10px",
                background: "linear-gradient(135deg, #0ea5e9, #6366f1)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                boxShadow: "0 0 20px rgba(56,189,248,0.3)",
              }}
            >
              <Cpu size={20} color="#fff" />
            </div>
            <div>
              <div style={{ color: "#f1f5f9", fontWeight: 800, fontSize: "15px", letterSpacing: "0.5px" }}>
                HVAC Predictive AI
              </div>
              <div style={{ color: "#64748b", fontSize: "11px", fontWeight: 500 }}>
                Intelligent Maintenance Platform
              </div>
            </div>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
            <div
              style={{
                width: "8px",
                height: "8px",
                borderRadius: "50%",
                background: "#34d399",
                boxShadow: "0 0 8px rgba(52,211,153,0.8)",
                animation: "pulse-dot 2s ease-in-out infinite",
              }}
            />
            <span style={{ color: "#64748b", fontSize: "12px", fontWeight: 600 }}>System Online</span>
          </div>
        </header>

        {/* HERO SECTION */}
        <section style={{ textAlign: "center", padding: "70px 20px 50px" }}>
          <div
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "8px",
              padding: "6px 16px",
              borderRadius: "100px",
              background: "rgba(56,189,248,0.08)",
              border: "1px solid rgba(56,189,248,0.2)",
              marginBottom: "28px",
            }}
          >
            <Zap size={13} color="#38bdf8" />
            <span style={{ color: "#38bdf8", fontSize: "12px", fontWeight: 700, letterSpacing: "0.8px" }}>
              FINAL YEAR B.TECH CAPSTONE PROJECT
            </span>
          </div>

          <h1
            style={{
              fontSize: "clamp(36px, 6vw, 72px)",
              fontWeight: 900,
              lineHeight: 1.1,
              letterSpacing: "-2px",
              margin: "0 auto 20px",
              maxWidth: "900px",
              background: "linear-gradient(135deg, #f1f5f9 20%, #38bdf8 60%, #818cf8 100%)",
              WebkitBackgroundClip: "text",
              WebkitTextFillColor: "transparent",
              backgroundClip: "text",
            }}
          >
            Explainable Digital Twin
            <br />
            &amp; ML Framework
          </h1>

          <p
            style={{
              color: "#94a3b8",
              fontSize: "clamp(14px, 2vw, 18px)",
              maxWidth: "620px",
              margin: "0 auto 16px",
              lineHeight: 1.7,
              fontWeight: 400,
            }}
          >
            Production-grade HVAC predictive maintenance powered by XGBoost, SHAP explainability,
            and real-time operational telemetry streams.
          </p>

          <p style={{ color: "#475569", fontSize: "13px", fontWeight: 500 }}>
            Select your role below to access your dedicated portal
          </p>
        </section>

        {/* STATS BAR */}
        <div
          style={{
            display: "flex",
            justifyContent: "center",
            flexWrap: "wrap",
            gap: "12px",
            padding: "0 20px 60px",
          }}
        >
          {STATS.map((stat) => (
            <div
              key={stat.label}
              style={{
                display: "flex",
                alignItems: "center",
                gap: "10px",
                padding: "10px 22px",
                borderRadius: "12px",
                background: "rgba(14,23,40,0.7)",
                border: "1px solid rgba(30,48,77,0.6)",
                backdropFilter: "blur(8px)",
              }}
            >
              <stat.icon size={16} color="#38bdf8" />
              <div>
                <div style={{ color: "#f1f5f9", fontWeight: 800, fontSize: "16px" }}>{stat.value}</div>
                <div style={{ color: "#64748b", fontSize: "11px", fontWeight: 500 }}>{stat.label}</div>
              </div>
            </div>
          ))}
        </div>

        {/* ROLE SELECTION CARDS */}
        <section style={{ padding: "0 20px 80px" }}>
          <div style={{ textAlign: "center", marginBottom: "40px" }}>
            <h2
              style={{
                color: "#e2e8f0",
                fontSize: "clamp(18px, 3vw, 24px)",
                fontWeight: 800,
                margin: 0,
                letterSpacing: "-0.5px",
              }}
            >
              Choose Your Access Portal
            </h2>
            <p style={{ color: "#475569", fontSize: "13px", marginTop: "8px" }}>
              Each role has dedicated capabilities and access levels
            </p>
          </div>

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))",
              gap: "24px",
              maxWidth: "1050px",
              margin: "0 auto",
            }}
          >
            {ROLES.map((role) => {
              const Icon = role.icon;
              const isHovered = hovered === role.key;
              return (
                <div
                  key={role.key}
                  onClick={() => handlePortalOpen(role)}
                  onMouseEnter={() => setHovered(role.key)}
                  onMouseLeave={() => setHovered(null)}
                  style={{
                    position: "relative",
                    borderRadius: "20px",
                    cursor: "pointer",
                    transform: isHovered ? "translateY(-8px) scale(1.02)" : "translateY(0) scale(1)",
                    transition: "transform 0.35s cubic-bezier(0.34, 1.56, 0.64, 1)",
                  }}
                >
                  {/* Glow border */}
                  {isHovered && (
                    <div
                      style={{
                        position: "absolute",
                        inset: "-1px",
                        borderRadius: "21px",
                        border: `1px solid ${role.hoverBorder}`,
                        boxShadow: `0 0 30px ${role.glowColor}, 0 20px 60px -10px ${role.glowColor}`,
                        pointerEvents: "none",
                        zIndex: 1,
                      }}
                    />
                  )}

                  <div
                    style={{
                      borderRadius: "18px",
                      padding: "32px 28px",
                      background: "rgba(14,23,40,0.9)",
                      backdropFilter: "blur(16px)",
                      border: `1px solid ${isHovered ? role.borderColor : "rgba(30,48,77,0.6)"}`,
                      transition: "border-color 0.3s ease",
                      position: "relative",
                      zIndex: 2,
                    }}
                  >
                    {/* Role Icon */}
                    <div
                      style={{
                        width: "64px",
                        height: "64px",
                        borderRadius: "16px",
                        background: isHovered
                          ? `${role.accentColor}22`
                          : "rgba(30,48,77,0.5)",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        marginBottom: "20px",
                        border: `1px solid ${isHovered ? role.borderColor : "rgba(30,48,77,0.4)"}`,
                        transition: "all 0.3s ease",
                        boxShadow: isHovered ? `0 0 20px ${role.glowColor}` : "none",
                      }}
                    >
                      <Icon size={28} color={isHovered ? role.accentColor : "#94a3b8"} strokeWidth={2} />
                    </div>

                    {/* Badge */}
                    <div
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: "5px",
                        padding: "3px 10px",
                        borderRadius: "100px",
                        background: isHovered ? `${role.accentColor}18` : "rgba(30,48,77,0.5)",
                        border: `1px solid ${isHovered ? role.borderColor : "rgba(30,48,77,0.5)"}`,
                        marginBottom: "14px",
                        transition: "all 0.3s ease",
                      }}
                    >
                      <Lock size={9} color={isHovered ? role.accentColor : "#64748b"} />
                      <span
                        style={{
                          fontSize: "10px",
                          fontWeight: 700,
                          letterSpacing: "0.8px",
                          color: isHovered ? role.accentColor : "#64748b",
                          transition: "color 0.3s ease",
                        }}
                      >
                        {role.badge}
                      </span>
                    </div>

                    {/* Title */}
                    <h3
                      style={{
                        color: isHovered ? "#f1f5f9" : "#cbd5e1",
                        fontSize: "22px",
                        fontWeight: 800,
                        margin: "0 0 6px",
                        letterSpacing: "-0.5px",
                        transition: "color 0.3s ease",
                      }}
                    >
                      {role.label}
                    </h3>

                    {/* Description */}
                    <p
                      style={{
                        color: "#64748b",
                        fontSize: "13px",
                        margin: "0 0 22px",
                        lineHeight: 1.6,
                      }}
                    >
                      {role.description}
                    </p>

                    {/* Capabilities */}
                    <ul style={{ listStyle: "none", margin: "0 0 28px", padding: 0 }}>
                      {role.capabilities.map((cap) => (
                        <li
                          key={cap}
                          style={{
                            display: "flex",
                            alignItems: "center",
                            gap: "8px",
                            color: "#94a3b8",
                            fontSize: "12px",
                            fontWeight: 500,
                            marginBottom: "8px",
                          }}
                        >
                          <span
                            style={{
                              width: "5px",
                              height: "5px",
                              borderRadius: "50%",
                              background: isHovered ? role.accentColor : "#475569",
                              flexShrink: 0,
                              transition: "background 0.3s ease",
                              boxShadow: isHovered ? `0 0 6px ${role.accentColor}` : "none",
                            }}
                          />
                          {cap}
                        </li>
                      ))}
                    </ul>

                    {/* CTA Button */}
                    <button
                      style={{
                        width: "100%",
                        padding: "12px 20px",
                        borderRadius: "12px",
                        border: `1px solid ${isHovered ? role.accentColor : "rgba(30,48,77,0.7)"}`,
                        background: isHovered
                          ? `${role.accentColor}25`
                          : "rgba(30,48,77,0.4)",
                        color: isHovered ? role.accentColor : "#64748b",
                        fontWeight: 700,
                        fontSize: "14px",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        gap: "8px",
                        cursor: "pointer",
                        transition: "all 0.3s ease",
                        letterSpacing: "0.2px",
                        boxShadow: isHovered ? `0 0 20px ${role.glowColor}` : "none",
                      }}
                    >
                      <span>Sign In to {role.shortLabel} Portal</span>
                      <ChevronRight
                        size={16}
                        style={{
                          transform: isHovered ? "translateX(4px)" : "translateX(0)",
                          transition: "transform 0.3s ease",
                        }}
                      />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* FOOTER */}
        <footer
          style={{
            borderTop: "1px solid rgba(30,48,77,0.5)",
            padding: "24px 40px",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            flexWrap: "wrap",
            gap: "12px",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
            <Wind size={14} color="#34d399" />
            <span style={{ color: "#94a3b8", fontSize: "12px", fontWeight: 500 }}>
              Live Multi-Unit Operational Telemetry Stream Active
            </span>
          </div>
          <span style={{ color: "#334155", fontSize: "12px", fontWeight: 500 }}>
            Final Year B.Tech · Intelligent HVAC Predictive Maintenance © 2026
          </span>
        </footer>
      </div>

      <style>{`
        @keyframes float-particle {
          0%, 100% { transform: translateY(0px) scale(1); opacity: 0.4; }
          50% { transform: translateY(-20px) scale(1.2); opacity: 0.9; }
        }
        @keyframes pulse-dot {
          0%, 100% { opacity: 1; transform: scale(1); }
          50% { opacity: 0.6; transform: scale(1.3); }
        }
      `}</style>
    </div>
  );
}
