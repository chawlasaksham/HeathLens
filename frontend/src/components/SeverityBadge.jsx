import React from "react";
import { useLang } from "../contexts/LanguageContext";

export function SeverityBadge({ severity = "normal", showLabel = true, className = "" }) {
  const { t } = useLang();
  const label = t.severity[severity] || severity;
  const cls =
    severity === "critical" ? "sev-critical" : severity === "warning" ? "sev-warning" : "sev-normal";
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium ${cls} ${className}`}
      data-testid={`severity-badge-${severity}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full sev-dot-${severity}`} />
      {showLabel ? label : null}
    </span>
  );
}
