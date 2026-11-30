import React from "react";
import { Navigate, Outlet } from "react-router-dom";

export default function ProtectedRoute({ allowedRoles }) {
  const token = localStorage.getItem("token");
  const userStr = localStorage.getItem("user");
  const user = userStr ? JSON.parse(userStr) : null;

  if (!token || !user) {
    return <Navigate to="/portal" replace />;
  }

  const normalizeRole = (role) => {
    if (!role) return "";
    const r = String(role).toLowerCase();
    if (r.includes("admin")) return "admin";
    if (r.includes("engineer") || r.includes("maintenance")) return "engineer";
    if (r.includes("viewer")) return "viewer";
    return r;
  };

  const currentRole = normalizeRole(user.role);

  if (allowedRoles && !allowedRoles.includes(currentRole)) {
    return (
      <div className="card p-8 max-w-lg mx-auto text-center mt-12">
        <h2 className="text-xl font-bold text-rose-400">Access Restricted</h2>
        <p className="text-slate-400 text-sm mt-2">
          Your role ({user.role}) does not have permission to view or modify this resource.
        </p>
      </div>
    );
  }

  return <Outlet />;
}
