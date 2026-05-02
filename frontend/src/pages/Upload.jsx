import React, { useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { UploadSimple, FileArrowUp, CheckCircle, X } from "@phosphor-icons/react";
import { api, formatApiError } from "../lib/api";
import { useLang } from "../contexts/LanguageContext";
import { LANGS } from "../lib/i18n";

export default function Upload() {
  const { t, lang } = useLang();
  const [file, setFile] = useState(null);
  const [targetLang, setTargetLang] = useState(lang);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [drag, setDrag] = useState(false);
  const inputRef = useRef(null);
  const navigate = useNavigate();

  const onPick = (f) => {
    setErr("");
    if (!f) return;
    if (f.size > 15 * 1024 * 1024) {
      setErr("File too large (max 15MB).");
      return;
    }
    setFile(f);
  };

  const onDrop = (e) => {
    e.preventDefault();
    setDrag(false);
    onPick(e.dataTransfer.files?.[0]);
  };

  const analyze = async () => {
    if (!file) return;
    setBusy(true);
    setErr("");
    try {
      const form = new FormData();
      form.append("file", file);
      form.append("language", targetLang);
      const { data } = await api.post("/reports/upload", form, {
        headers: { "Content-Type": "multipart/form-data" },
        timeout: 120000,
      });
      navigate(`/app/reports/${data.id}`);
    } catch (e2) {
      setErr(formatApiError(e2?.response?.data?.detail) || e2.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-8" data-testid="upload-page">
      <header>
        <div className="overline mb-3">{t.sidebar.upload}</div>
        <h1 className="font-display text-3xl sm:text-4xl tracking-tight font-medium">{t.upload.title}</h1>
        <p className="mt-2 text-muted-foreground">{t.upload.subtitle}</p>
      </header>

      <div className="grid md:grid-cols-3 gap-6">
        <div className="md:col-span-2">
          <motion.div
            onDragOver={(e) => {
              e.preventDefault();
              setDrag(true);
            }}
            onDragLeave={() => setDrag(false)}
            onDrop={onDrop}
            onClick={() => inputRef.current?.click()}
            whileHover={{ scale: 1.005 }}
            className={`cursor-pointer rounded-2xl border-2 border-dashed p-10 md:p-14 text-center transition-colors ${
              drag ? "border-primary bg-primary/5" : "border-border bg-muted/40 hover:bg-muted"
            }`}
            data-testid="upload-dropzone"
          >
            <input
              ref={inputRef}
              type="file"
              accept=".pdf,image/*"
              className="hidden"
              onChange={(e) => onPick(e.target.files?.[0])}
              data-testid="upload-file-input"
            />
            {!file ? (
              <>
                <div className="mx-auto h-14 w-14 rounded-2xl bg-primary/10 text-primary grid place-items-center">
                  <FileArrowUp size={24} weight="duotone" />
                </div>
                <div className="mt-5 font-display text-lg font-medium">{t.upload.drop}</div>
                <div className="mt-2 text-xs text-muted-foreground">{t.upload.formats}</div>
              </>
            ) : (
              <div className="flex items-center justify-between gap-4" data-testid="selected-file">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="h-10 w-10 rounded-lg bg-primary/10 text-primary grid place-items-center shrink-0">
                    <CheckCircle size={18} weight="duotone" />
                  </div>
                  <div className="text-left min-w-0">
                    <div className="font-medium truncate">{file.name}</div>
                    <div className="text-xs text-muted-foreground">
                      {(file.size / 1024).toFixed(1)} KB
                    </div>
                  </div>
                </div>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    setFile(null);
                  }}
                  className="p-2 rounded-lg hover:bg-muted"
                  data-testid="clear-file-btn"
                >
                  <X size={16} />
                </button>
              </div>
            )}
          </motion.div>

          {err && <div className="mt-4 text-sm text-accent" data-testid="upload-error">{err}</div>}
        </div>

        <div className="card-tactile p-6 h-fit">
          <div className="text-sm font-medium mb-3">{t.upload.language_label}</div>
          <div className="inline-flex items-center gap-1 rounded-full bg-muted p-1 mb-6" data-testid="upload-language-toggle">
            {LANGS.map((l) => (
              <button
                key={l.code}
                onClick={() => setTargetLang(l.code)}
                data-testid={`upload-lang-${l.code}`}
                className={`text-xs px-3 py-1.5 rounded-full transition-colors ${
                  targetLang === l.code
                    ? "bg-card text-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {l.label}
              </button>
            ))}
          </div>

          <button
            onClick={analyze}
            disabled={!file || busy}
            data-testid="analyze-btn"
            className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-primary px-4 py-3 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-60 transition-colors"
          >
            <UploadSimple size={16} weight="duotone" />
            {busy ? t.upload.analyzing : t.upload.analyze}
          </button>

          {busy && (
            <div className="mt-4 text-xs text-muted-foreground text-center" data-testid="analyzing-indicator">
              {t.upload.analyzing}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
