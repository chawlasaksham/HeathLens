import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { api } from "../lib/api";
import { useLang } from "../contexts/LanguageContext";
import { SeverityBadge } from "../components/SeverityBadge";
import { UploadSimple, FileText, ChartLineUp, ArrowRight } from "@phosphor-icons/react";

function StatCard({ label, value, tone = "default", testid }) {
  const toneCls =
    tone === "normal"
      ? "text-[hsl(var(--severity-normal))]"
      : tone === "warning"
      ? "text-[hsl(var(--severity-warning))]"
      : tone === "critical"
      ? "text-[hsl(var(--severity-critical))]"
      : "text-foreground";
  return (
    <div className="card-tactile p-6" data-testid={testid}>
      <div className="text-xs text-muted-foreground uppercase tracking-wider">{label}</div>
      <div className={`mt-3 font-display text-4xl font-medium ${toneCls}`}>{value}</div>
    </div>
  );
}

export default function Dashboard() {
  const { t } = useLang();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let ignore = false;
    (async () => {
      try {
        const { data } = await api.get("/dashboard/summary");
        if (!ignore) setData(data);
      } finally {
        if (!ignore) setLoading(false);
      }
    })();
    return () => { ignore = true; };
  }, []);

  if (loading) {
    return <div className="text-muted-foreground" data-testid="dashboard-loading">{t.common.loading}</div>;
  }

  const empty = !data || data.reports_count === 0;

  if (empty) {
    return (
      <div className="text-center py-20" data-testid="dashboard-empty">
        <div className="mx-auto h-14 w-14 rounded-2xl bg-primary/10 text-primary grid place-items-center">
          <FileText size={24} weight="duotone" />
        </div>
        <h2 className="mt-6 font-display text-3xl tracking-tight font-medium">{t.dashboard.empty_title}</h2>
        <p className="mt-3 text-muted-foreground max-w-md mx-auto">{t.dashboard.empty_sub}</p>
        <Link
          to="/app/upload"
          className="mt-8 inline-flex items-center gap-2 rounded-lg bg-primary px-5 py-3 text-sm font-medium text-primary-foreground hover:bg-primary/90 transition-colors"
          data-testid="dashboard-upload-cta"
        >
          <UploadSimple size={16} weight="duotone" />
          {t.dashboard.upload_cta}
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-8" data-testid="dashboard-page">
      <motion.header
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
      >
        <div className="overline mb-3">{t.dashboard.title}</div>
        <h1 className="font-display text-3xl sm:text-4xl tracking-tight font-medium">{t.dashboard.title}</h1>
        <p className="mt-2 text-muted-foreground">{t.dashboard.subtitle}</p>
      </motion.header>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <StatCard label={t.dashboard.reports} value={data.reports_count} testid="stat-reports" />
        <StatCard label={t.dashboard.normal} value={data.severity_counts.normal} tone="normal" testid="stat-normal" />
        <StatCard label={t.dashboard.warning} value={data.severity_counts.warning} tone="warning" testid="stat-warning" />
        <StatCard label={t.dashboard.critical} value={data.severity_counts.critical} tone="critical" testid="stat-critical" />
      </div>

      {/* Latest metrics */}
      <section>
        <div className="flex items-center justify-between mb-4 gap-4 flex-wrap">
          <h2 className="font-display text-2xl tracking-tight font-medium">{t.dashboard.latest_metrics}</h2>
          <Link
            to="/app/trends"
            className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm text-primary-foreground hover:bg-primary/90 transition-colors"
            data-testid="dashboard-go-trends"
          >
            <ChartLineUp size={14} weight="duotone" />
            {t.sidebar.trends}
            <ArrowRight size={12} />
          </Link>
        </div>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {data.latest_metrics.map((m) => (
            <motion.div
              key={m.key}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              className="card-tactile p-6"
              data-testid={`latest-metric-${m.key}`}
            >
              <div className="flex items-center justify-between">
                <div className="text-sm text-muted-foreground">{m.name}</div>
                <SeverityBadge severity={m.severity} />
              </div>
              <div className="mt-4 flex items-baseline gap-2">
                <div className="font-display text-3xl font-medium">{m.value}</div>
                <div className="text-xs text-muted-foreground">{m.unit}</div>
              </div>
              {m.reference_range && (
                <div className="mt-2 text-xs text-muted-foreground">Ref: {m.reference_range}</div>
              )}
            </motion.div>
          ))}
        </div>
      </section>
    </div>
  );
}
