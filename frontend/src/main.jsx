import React from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import "./index.css";

import AppLayout from "./layouts/AppLayout";
import ProtectedRoute from "./components/ProtectedRoute";

import LandingPage from "./pages/LandingPage";
import AdminLogin from "./pages/AdminLogin";
import EngineerLogin from "./pages/EngineerLogin";
import ViewerLogin from "./pages/ViewerLogin";
import Dashboard from "./pages/Dashboard";
import HVAC from "./pages/HVAC";
import EquipmentDetail from "./pages/EquipmentDetail";
import LiveMonitoring from "./pages/LiveMonitoring";
import FaultDetection from "./pages/FaultDetection";
import RULPrediction from "./pages/RULPrediction";
import ExplainableAI from "./pages/ExplainableAI";
import DigitalTwin from "./pages/DigitalTwin";
import RiskRecommendations from "./pages/RiskRecommendations";
import Maintenance from "./pages/Maintenance";
import Analytics from "./pages/Analytics";
import Models from "./pages/Models";
import Simulation from "./pages/Simulation";

function App() {
  return (
    <Routes>
      {/* Public Landing Page — role selection hub */}
      <Route path="/portal" element={<LandingPage />} />
      <Route path="/login" element={<LandingPage />} />
      <Route path="/login/admin" element={<AdminLogin />} />
      <Route path="/login/engineer" element={<EngineerLogin />} />
      <Route path="/login/viewer" element={<ViewerLogin />} />

      {/* Protected Main Application Layout */}
      <Route element={<ProtectedRoute />}>
        <Route path="/" element={<AppLayout />}>
          
          {/* Accessible by Admin, Engineer, Viewer */}
          <Route element={<ProtectedRoute allowedRoles={["admin", "engineer", "viewer"]} />}>
            <Route index element={<Dashboard />} />
            <Route path="hvac" element={<HVAC />} />
            <Route path="hvac/:id" element={<EquipmentDetail />} />
            <Route path="monitor" element={<LiveMonitoring />} />
            <Route path="twin" element={<DigitalTwin />} />
          </Route>

          {/* Accessible by Admin and Engineer */}
          <Route element={<ProtectedRoute allowedRoles={["admin", "engineer"]} />}>
            <Route path="faults" element={<FaultDetection />} />
            <Route path="rul" element={<RULPrediction />} />
            <Route path="risk" element={<RiskRecommendations />} />
            <Route path="maintenance" element={<Maintenance />} />
          </Route>

          {/* Accessible by Admin only */}
          <Route element={<ProtectedRoute allowedRoles={["admin"]} />}>
            <Route path="explain" element={<ExplainableAI />} />
            <Route path="analytics" element={<Analytics />} />
            <Route path="models" element={<Models />} />
            <Route path="settings" element={<Simulation />} />
          </Route>

        </Route>
      </Route>

      <Route path="*" element={<Navigate to="/portal" replace />} />
    </Routes>
  );
}

createRoot(document.getElementById("root")).render(
  <BrowserRouter>
    <App />
  </BrowserRouter>
);
