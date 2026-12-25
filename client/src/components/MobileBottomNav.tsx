import React from "react";
import { Link, useLocation } from "react-router-dom";
import {
  Terminal,
  Activity,
  AlertTriangle,
  Sliders,
  BarChart3,
  Lock,
} from "lucide-react";
import { isOperatorAuthenticated } from "../lib/api";

export const MobileBottomNav: React.FC = () => {
  const location = useLocation();
  const isAuthenticated = isOperatorAuthenticated();

  // Public items for unauthenticated visitors (Status & Login only)
  const publicNavItems = [
    {
      label: "Status",
      path: "/",
      icon: Activity,
      match: ["/", "/status"],
    },
    {
      label: "Login",
      path: "/login",
      icon: Lock,
      match: ["/login"],
    },
  ];

  // Operator-only items when 2FA session is active
  const operatorNavItems = [
    {
      label: "Overview",
      path: "/dashboard",
      icon: Terminal,
      match: ["/dashboard"],
      exactDashboard: true,
    },
    {
      label: "Metrics",
      path: "/dashboard/analytics",
      icon: BarChart3,
      match: ["/dashboard/analytics"],
    },
    {
      label: "Incidents",
      path: "/incidents",
      icon: AlertTriangle,
      match: ["/incidents"],
    },
    {
      label: "Settings",
      path: "/dashboard/settings",
      icon: Sliders,
      match: ["/dashboard/settings", "/settings"],
    },
    {
      label: "Status",
      path: "/",
      icon: Activity,
      match: ["/", "/status"],
    },
  ];

  const items = isAuthenticated ? operatorNavItems : publicNavItems;

  return (
    <nav
      aria-label="Mobile Navigation"
      className="md:hidden fixed bottom-4 inset-x-4 z-40 flex justify-center pointer-events-none"
    >
      <div
        className="pointer-events-auto w-full max-w-md rounded-full border border-[var(--glass-border)] bg-[var(--glass-surface-elevated)] backdrop-blur-2xl shadow-[0_16px_40px_rgba(0,0,0,0.32),inset_0_1px_0_var(--glass-highlight)] p-1.5 flex items-center justify-around gap-1"
        style={{
          WebkitBackdropFilter: "blur(28px) saturate(180%)",
        }}
      >
        {items.map((item) => {
          const isActive = item.match.some((m) => {
            if (m === "/") return location.pathname === "/";
            if (m === "/dashboard") return location.pathname === "/dashboard";
            return location.pathname.startsWith(m);
          });
          const Icon = item.icon;

          return (
            <Link
              key={item.label}
              to={item.path}
              className={`relative flex flex-col items-center justify-center flex-1 py-2 px-1.5 rounded-full transition-all duration-200 ${
                isActive
                  ? "bg-cyan-500/15 text-[var(--accent-cyan)] shadow-[inset_0_1px_0_rgba(255,255,255,0.18),0_0_20px_rgba(6,182,212,0.18)]"
                  : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
              }`}
            >
              <Icon
                className={`w-4 h-4 mb-0.5 transition-transform ${
                  isActive ? "scale-110 text-[var(--accent-cyan)]" : ""
                }`}
              />
              <span className="text-[10px] font-medium tracking-tight leading-none">
                {item.label}
              </span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
};

export default MobileBottomNav;
