import React, { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
  ReferenceLine,
} from "recharts";
import {
  TrendUp,
  TrendDown,
  Minus,
  ChartLineUp,
  Info,
  FileText,
  UploadSimple,
  Sparkle,
} from "@phosphor-icons/react";
import { api } from "../lib/api";
import { useLang } from "../contexts/LanguageContext";
import { SeverityBadge } from "../components/SeverityBadge";

function TrendPill({ trend, t }) {
  const map = {
    rising:  { cls: "sev-warning",  Icon: TrendUp,   label: t.trends.trend_rising },
    falling: { cls: "sev-normal",   Icon: TrendDown, label: t.trends.trend_falling },
    stable:  { cls: "sev-normal",   Icon: Minus,     label: t.trends.trend_stable },
  };
  const { cls, Icon, label } = map[trend] || map.stable;
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium ${cls}`}>
      <Icon size={12} weight="bold" />
      {label}
    </span>
  );
}

function MetricForecastCard({ m, t }) {
  const series = useMemo(() => {
    const hist = (m.history || []).map((p) => ({
      date: new Date(p.date).getTime(),
      actual: p.value,
    }));
    const fc = (m.forecast || []).map((p) => ({
      date: new Date(p.date).getTime(),
      forecast: p.value,
    }));
    // Bridge: duplicate last actual as first forecast point for continuous line
    if (hist.length > 0 && fc.length > 0) {
      const last = hist[hist.length - 1];
      fc.unshift({ date: last.date, forecast: last.actual });
    }
    // Merge by date (both arrays may share the bridge point)
    const map = new Map();
    for (const p of hist) map.set(p.date, { ...(map.get(p.date) || { date: p.date }), actual: p.actual });
    for (const p of fc)   map.set(p.date, { ...(map.get(p.date) || { date: p.date }), forecast: p.forecast });
    return Array.from(map.values()).sort((a, b) => a.date - b.date);
  }, [m]);

  const lastActualTs = useMemo(() => {
    if (!m.history || m.history.length === 0) return null;
    return new Date(m.history[m.history.length - 1].date).getTime();
  }, [m]);

  const fmtDate = (ts) => {
    const d = new Date(ts);
    return d.toLocaleDateString(undefined, { month: "short", day: "numeric" });
  };

  const confidencePct = Math.round((m.confidence || 0) * 100);
  const isFlat = m.model === "flat (insufficient data)";

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className="card-tactile p-6 flex flex-col"
      data-testid={`forecast-card-${m.key}`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="text-sm text-muted-foreground truncate">{m.name}</div>
          <div className="mt-1 flex items-baseline gap-2">
            <div className="font-display text-2xl font-medium">{m.latest_value ?? "—"}</div>
            <div className="text-xs text-muted-foreground">{m.unit}</div>
          </div>
        </div>
        <SeverityBadge severity={m.latest_severity || "normal"} />
      </div>

      <div className="mt-4 flex items-center gap-2 flex-wrap text-xs">
        <TrendPill trend={m.trend} t={t} />
        <span className="text-muted-foreground">
          {m.data_points} {t.trends.data_points}
        </span>
        {!isFlat && (
          <span className="text-muted-foreground">· {t.trends.confidence}: {confidencePct}%</span>
        )}
      </div>

      <div className="mt-4 -mx-2" style={{ width: "calc(100% + 1rem)", height: 160, minHeight: 140 }}>
        <ResponsiveContainer>
          <LineChart data={series} margin={{ top: 10, right: 16, left: 0, bottom: 0 }}>
            <CartesianGrid stroke="hsl(var(--border))" strokeDasharray="3 3" />
            <XAxis
              dataKey="date"
              type="number"
              domain={["dataMin", "dataMax"]}
              tickFormatter={fmtDate}
              stroke="hsl(var(--muted-foreground))"
              fontSize={11}
            />
            <YAxis stroke="hsl(var(--muted-foreground))" fontSize={11} width={36} />
            <Tooltip
              contentStyle={{
                backgroundColor: "hsl(var(--card))",
                border: "1px solid hsl(var(--border))",
                borderRadius: 8,
                fontSize: 12,
              }}
              labelFormatter={(v) => new Date(v).toLocaleDateString()}
              formatter={(val, name) => {
                if (val == null) return [null, null];
                const label = name === "actual" ? t.trends.history : t.trends.forecast;
                return [`${Number(val).toFixed(2)} ${m.unit || ""}`, label];
              }}
            />
            {lastActualTs && (
              <ReferenceLine x={lastActualTs} stroke="hsl(var(--muted-foreground))" strokeDasharray="4 4" />
            )}
            <Line
              type="monotone"
              dataKey="actual"
              stroke="hsl(var(--primary))"
              strokeWidth={2.5}
              dot={{ r: 3, fill: "hsl(var(--primary))" }}
              connectNulls
              isAnimationActive
            />
            <Line
              type="monotone"
              dataKey="forecast"
              stroke="hsl(var(--accent))"
              strokeDasharray="6 4"
              strokeWidth={2.5}
              dot={{ r: 3, fill: "hsl(var(--accent))" }}
              connectNulls
              isAnimationActive
            />
          </LineChart>
        </ResponsiveContainer>
      </div>

      <div className="mt-4 pt-4 border-t border-border flex items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="text-xs text-muted-foreground">{t.trends.predicted_in_3m}</div>
          <div className="mt-1 flex items-baseline gap-2">
            <div className="font-display text-xl font-medium">
              {m.predicted_value != null ? m.predicted_value : "—"}
            </div>
            <div className="text-xs text-muted-foreground">{m.unit}</div>
          </div>
        </div>
        <SeverityBadge severity={m.predicted_severity || "normal"} />
      </div>

      <div className="mt-3 text-[11px] text-muted-foreground inline-flex items-center gap-1">
        <Sparkle size={12} weight="duotone" />
        {isFlat ? t.trends.model_flat : t.trends.model_linear}
      </div>
    </motion.div>
  );
}

export default function Trends() {
  const { t } = useLang();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let ignore = false;
    (async () => {
      try {
        const { data } = await api.get("/predictions");
        if (!ignore) setData(data);
      } finally {
        if (!ignore) setLoading(false);
      }
    })();
    return () => { ignore = true; };
  }, []);

  if (loading) {
    return <div className="text-muted-foreground" data-testid="trends-loading">{t.common.loading}</div>;
  }

  const empty = !data || !data.metrics || data.metrics.length === 0;

  return (
    <div className="space-y-8" data-testid="trends-page">
      <header className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <div className="overline mb-3">
            <span className="inline-flex items-center gap-1.5">
              <ChartLineUp size={12} weight="bold" />
              {t.trends.horizon_label}
            </span>
          </div>
          <h1 className="font-display text-3xl sm:text-4xl tracking-tight font-medium">
            {t.trends.title}
          </h1>
          <p className="mt-2 text-muted-foreground max-w-2xl">{t.trends.subtitle}</p>
        </div>
      </header>

      {empty ? (
        <div className="text-center py-16 card-tactile" data-testid="trends-empty">
          <div className="mx-auto h-14 w-14 rounded-2xl bg-primary/10 text-primary grid place-items-center">
            <FileText size={24} weight="duotone" />
          </div>
          <h2 className="mt-6 font-display text-2xl tracking-tight font-medium">{t.trends.empty_title}</h2>
          <p className="mt-2 text-muted-foreground max-w-md mx-auto">{t.trends.empty_sub}</p>
          <Link
            to="/app/upload"
            className="mt-6 inline-flex items-center gap-2 rounded-lg bg-primary px-5 py-3 text-sm font-medium text-primary-foreground hover:bg-primary/90"
            data-testid="trends-upload-cta"
          >
            <UploadSimple size={16} weight="duotone" />
            {t.dashboard.upload_cta}
          </Link>
        </div>
      ) : (
        <>
          <div className="grid gap-6 grid-cols-1 md:grid-cols-2 xl:grid-cols-3" data-testid="trends-grid">
            {data.metrics.map((m) => (
              <MetricForecastCard key={m.key} m={m} t={t} />
            ))}
          </div>

          <div className="card-tactile p-5 md:p-6 flex gap-4" data-testid="trends-howitworks">
            <div className="h-10 w-10 rounded-lg bg-primary/10 text-primary grid place-items-center shrink-0">
              <Info size={18} weight="duotone" />
            </div>
            <div className="min-w-0">
              <div className="font-display text-base font-medium">{t.trends.how_it_works}</div>
              <p className="mt-1 text-sm text-muted-foreground leading-relaxed">{t.trends.how_it_works_body}</p>
              <div className="mt-3 flex items-center gap-5 text-xs text-muted-foreground flex-wrap">
                <span className="inline-flex items-center gap-2">
                  <span className="inline-block w-5 h-[2px] bg-[hsl(var(--primary))]" />
                  {t.trends.history}
                </span>
                <span className="inline-flex items-center gap-2">
                  <span
                    className="inline-block w-5 h-[2px] bg-[hsl(var(--accent))]"
                    style={{ borderTop: "2px dashed hsl(var(--accent))", background: "transparent" }}
                  />
                  {t.trends.forecast}
                </span>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
