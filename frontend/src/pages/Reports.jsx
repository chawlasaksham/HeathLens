import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { api } from "../lib/api";
import { useLang } from "../contexts/LanguageContext";
import { FileText, Trash, ArrowRight, UploadSimple } from "@phosphor-icons/react";

export default function Reports() {
  const { t } = useLang();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    try {
      const { data } = await api.get("/reports");
      setItems(data);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const remove = async (id) => {
    await api.delete(`/reports/${id}`);
    setItems((x) => x.filter((r) => r.id !== id));
  };

  return (
    <div className="space-y-8" data-testid="reports-page">
      <header className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <div className="overline mb-3">{t.sidebar.reports}</div>
          <h1 className="font-display text-3xl sm:text-4xl tracking-tight font-medium">{t.reports.title}</h1>
          <p className="mt-2 text-muted-foreground">{t.reports.subtitle}</p>
        </div>
        <Link
          to="/app/upload"
          data-testid="reports-upload-cta"
          className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm text-primary-foreground hover:bg-primary/90"
        >
          <UploadSimple size={16} weight="duotone" />
          {t.dashboard.upload_cta}
        </Link>
      </header>

      {loading ? (
        <div className="text-muted-foreground">{t.common.loading}</div>
      ) : items.length === 0 ? (
        <div className="text-center py-16 card-tactile">
          <FileText size={28} className="mx-auto text-muted-foreground" weight="duotone" />
          <p className="mt-3 text-muted-foreground">{t.reports.empty}</p>
        </div>
      ) : (
        <ul className="space-y-3">
          {items.map((r, i) => (
            <motion.li
              key={r.id}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.03 }}
              className="card-tactile p-5 flex items-center gap-4"
              data-testid={`report-row-${r.id}`}
            >
              <div className="h-10 w-10 rounded-lg bg-primary/10 text-primary grid place-items-center shrink-0">
                <FileText size={18} weight="duotone" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="font-medium truncate">{r.analysis?.report_type || r.filename}</div>
                <div className="text-xs text-muted-foreground truncate">
                  {new Date(r.created_at).toLocaleString()} • {r.filename}
                </div>
              </div>
              <Link
                to={`/app/reports/${r.id}`}
                data-testid={`view-report-${r.id}`}
                className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3 py-2 text-xs text-primary-foreground hover:bg-primary/90"
              >
                {t.reports.view} <ArrowRight size={12} />
              </Link>
              <button
                onClick={() => remove(r.id)}
                data-testid={`delete-report-${r.id}`}
                className="p-2 text-muted-foreground hover:text-accent rounded-lg hover:bg-muted"
                aria-label={t.reports.delete}
              >
                <Trash size={16} />
              </button>
            </motion.li>
          ))}
        </ul>
      )}
    </div>
  );
}
