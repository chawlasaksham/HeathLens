import React, { useEffect, useState } from "react";
import { Link, useParams, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { api } from "../lib/api";
import { useLang } from "../contexts/LanguageContext";
import { SeverityBadge } from "../components/SeverityBadge";
import { ArrowLeft, ChatCircleDots, Leaf, Heartbeat, ShieldCheck } from "@phosphor-icons/react";

export default function ReportDetail() {
  const { id } = useParams();
  const { t } = useLang();
  const [rep, setRep] = useState(null);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    let ignore = false;
    (async () => {
      try {
        const { data } = await api.get(`/reports/${id}`);
        if (!ignore) setRep(data);
      } catch {
        if (!ignore) navigate("/app/reports");
      } finally {
        if (!ignore) setLoading(false);
      }
    })();
    return () => {
      ignore = true;
    };
  }, [id, navigate]);

  if (loading) return <div className="text-muted-foreground">{t.common.loading}</div>;
  if (!rep) return null;

  const a = rep.analysis || {};
  const recs = a.recommendations || {};

  return (
    <div className="space-y-8" data-testid="report-detail-page">
      <div>
        <Link
          to="/app/reports"
          className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
          data-testid="back-to-reports"
        >
          <ArrowLeft size={14} /> {t.report_detail.back}
        </Link>
      </div>

      <header>
        <div className="overline mb-3">{a.report_type || "Report"}</div>
        <h1 className="font-display text-3xl sm:text-4xl tracking-tight font-medium">
          {rep.filename}
        </h1>
        <div className="mt-2 text-muted-foreground text-sm">
          {new Date(rep.created_at).toLocaleString()}
          {a.report_date ? ` • ${a.report_date}` : ""}
          {a.patient_name ? ` • ${a.patient_name}` : ""}
        </div>
      </header>

      {/* Summary */}
      <motion.section
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        className="card-tactile p-6 md:p-8"
        data-testid="report-summary"
      >
        <h2 className="overline">{t.report_detail.summary}</h2>
        <p className="mt-3 text-lg leading-relaxed">{a.summary}</p>
        <div className="mt-6">
          <Link
            to="/app/chat"
            className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm text-primary-foreground hover:bg-primary/90"
            data-testid="ask-assistant-btn"
          >
            <ChatCircleDots size={14} weight="duotone" />
            {t.report_detail.ask}
          </Link>
        </div>
      </motion.section>

      {/* Metrics */}
      <section>
        <h2 className="font-display text-2xl tracking-tight font-medium mb-4">
          {t.report_detail.metrics}
        </h2>
        {a.metrics && a.metrics.length > 0 ? (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {a.metrics.map((m, i) => (
              <motion.div
                key={m.key || i}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.03 }}
                className="card-tactile p-6"
                data-testid={`metric-card-${m.key || i}`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="text-sm text-muted-foreground">{m.name}</div>
                  <SeverityBadge severity={m.severity || "normal"} />
                </div>
                <div className="mt-4 flex items-baseline gap-2">
                  <div className="font-display text-3xl font-medium">
                    {m.value ?? "—"}
                  </div>
                  <div className="text-xs text-muted-foreground">{m.unit}</div>
                </div>
                {m.reference_range && (
                  <div className="mt-2 text-xs text-muted-foreground">Ref: {m.reference_range}</div>
                )}
                {m.explanation && (
                  <p className="mt-3 text-sm text-muted-foreground leading-relaxed">{m.explanation}</p>
                )}
              </motion.div>
            ))}
          </div>
        ) : (
          <div className="text-sm text-muted-foreground">—</div>
        )}
      </section>

      {/* Recommendations */}
      <section>
        <h2 className="font-display text-2xl tracking-tight font-medium mb-4">
          {t.report_detail.recommendations}
        </h2>
        <div className="grid md:grid-cols-3 gap-4">
          <RecCard icon={Leaf} title={t.report_detail.diet} items={recs.diet} testid="rec-diet" />
          <RecCard icon={Heartbeat} title={t.report_detail.lifestyle} items={recs.lifestyle} testid="rec-lifestyle" />
          <RecCard icon={ShieldCheck} title={t.report_detail.preventive} items={recs.preventive} testid="rec-preventive" />
        </div>
      </section>

      {a.disclaimer && (
        <div className="rounded-xl border border-border bg-muted/40 p-5 text-xs text-muted-foreground" data-testid="disclaimer">
          <div className="overline mb-2">{t.report_detail.disclaimer}</div>
          {a.disclaimer}
        </div>
      )}
    </div>
  );
}

function RecCard({ icon: Icon, title, items = [], testid }) {
  return (
    <div className="card-tactile p-6 h-full" data-testid={testid}>
      <div className="flex items-center gap-2">
        <div className="h-9 w-9 rounded-lg bg-primary/10 text-primary grid place-items-center">
          <Icon size={18} weight="duotone" />
        </div>
        <h3 className="font-display text-lg font-medium">{title}</h3>
      </div>
      {items && items.length > 0 ? (
        <ul className="mt-4 space-y-2 list-disc list-inside text-sm leading-relaxed">
          {items.map((it, i) => (
            <li key={i}>{it}</li>
          ))}
        </ul>
      ) : (
        <div className="mt-3 text-sm text-muted-foreground">—</div>
      )}
    </div>
  );
}
