import React from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import {
  Leaf,
  ArrowRight,
  Scan,
  ChartLineUp,
  Shield,
  Translate,
  ChatCircleDots,
  Pulse,
} from "@phosphor-icons/react";
import { useLang } from "../contexts/LanguageContext";
import { LANGS } from "../lib/i18n";
import { SeverityBadge } from "../components/SeverityBadge";

const HERO_IMG =
  "https://images.unsplash.com/photo-1758691462814-485c3672e447?crop=entropy&cs=srgb&fm=jpg&ixid=M3w4NjAzMzN8MHwxfHNlYXJjaHwxfHxkb2N0b3IlMjByZXZpZXdpbmclMjBkb2N1bWVudHxlbnwwfHx8fDE3Nzc3MzYzNTJ8MA&ixlib=rb-4.1.0&q=85";
const CLINIC_IMG =
  "https://images.unsplash.com/photo-1777269749032-d8d458ae594d?crop=entropy&cs=srgb&fm=jpg&ixid=M3w4NjAzMzN8MHwxfHNlYXJjaHwxfHxtb2Rlcm4lMjBjbGVhbiUyMG1lZGljYWwlMjBjbGluaWN8ZW58MHx8fHwxNzc3NzM2MzUyfDA&ixlib=rb-4.1.0&q=85";

export default function Landing() {
  const { t, lang, setLang } = useLang();

  const icons = [Scan, Pulse, ChartLineUp, Translate, Shield, ChatCircleDots];

  return (
    <div className="min-h-screen">
      {/* Nav */}
      <header className="sticky top-0 z-40 glass-nav">
        <div className="mx-auto max-w-6xl px-5 md:px-8 py-4 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2 font-display font-semibold text-xl tracking-tight" data-testid="brand-link">
            <span className="h-9 w-9 rounded-lg bg-primary text-primary-foreground grid place-items-center">
              <Leaf size={20} weight="duotone" />
            </span>
            {t.brand}
          </Link>

          <nav className="hidden md:flex items-center gap-8 text-sm text-muted-foreground">
            <a href="#features" className="hover:text-foreground transition-colors">{t.nav.features}</a>
            <a href="#how" className="hover:text-foreground transition-colors">{t.nav.how}</a>
          </nav>

          <div className="flex items-center gap-3">
            <div className="hidden sm:inline-flex items-center gap-1 rounded-full bg-muted p-1" data-testid="language-toggle">
              {LANGS.map((l) => (
                <button
                  key={l.code}
                  onClick={() => setLang(l.code)}
                  data-testid={`lang-${l.code}`}
                  className={`text-xs px-3 py-1.5 rounded-full transition-colors ${
                    lang === l.code ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {l.label}
                </button>
              ))}
            </div>
            <Link
              to="/login"
              className="text-sm text-muted-foreground hover:text-foreground"
              data-testid="nav-login-link"
            >
              {t.nav.login}
            </Link>
            <Link
              to="/signup"
              className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm text-primary-foreground hover:bg-primary/90 transition-colors"
              data-testid="nav-signup-link"
            >
              {t.nav.signup}
              <ArrowRight size={14} />
            </Link>
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="relative overflow-hidden">
        <div className="mx-auto max-w-6xl px-5 md:px-8 pt-16 md:pt-24 pb-12 md:pb-20 grid md:grid-cols-12 gap-10 items-center">
          <motion.div
            className="md:col-span-7"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
          >
            <div className="overline mb-6">{t.hero.kicker}</div>
            <h1 className="font-display text-4xl sm:text-5xl lg:text-6xl tracking-tight font-medium leading-[1.02]">
              {t.hero.title1}
              <br />
              <span className="text-primary">{t.hero.title2}</span>
            </h1>
            <p className="mt-6 text-base md:text-lg text-muted-foreground leading-relaxed max-w-xl">
              {t.hero.subtitle}
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-4">
              <Link
                to="/signup"
                className="inline-flex items-center gap-2 rounded-lg bg-primary px-5 py-3 text-sm font-medium text-primary-foreground hover:bg-primary/90 transition-colors"
                data-testid="hero-cta-primary"
              >
                {t.hero.cta_primary}
                <ArrowRight size={16} />
              </Link>
              <a
                href="#how"
                className="inline-flex items-center gap-2 rounded-lg border border-border bg-card px-5 py-3 text-sm font-medium hover:bg-muted transition-colors"
                data-testid="hero-cta-secondary"
              >
                {t.hero.cta_secondary}
              </a>
            </div>
          </motion.div>

          <motion.div
            className="md:col-span-5"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.1 }}
          >
            <div className="relative">
              <div className="absolute -inset-4 rounded-[2rem] bg-gradient-to-br from-accent/20 via-transparent to-primary/20 blur-2xl" />
              <div className="relative rounded-3xl overflow-hidden border border-border bg-card">
                <img src={HERO_IMG} alt="Doctor reviewing report" className="w-full h-80 object-cover" />
              </div>
              <div className="absolute -bottom-6 -left-6 card-tactile p-4 w-[260px] hidden sm:block">
                <div className="text-xs text-muted-foreground mb-2">Fasting Glucose</div>
                <div className="flex items-baseline justify-between">
                  <div>
                    <div className="font-display text-3xl font-medium">118</div>
                    <div className="text-xs text-muted-foreground">mg/dL</div>
                  </div>
                  <SeverityBadge severity="warning" />
                </div>
              </div>
              <div className="absolute -top-4 -right-4 card-tactile p-3 w-[200px] hidden sm:block">
                <div className="text-xs text-muted-foreground">LDL Cholesterol</div>
                <div className="flex items-baseline justify-between mt-1">
                  <div className="font-display text-2xl font-medium">92</div>
                  <SeverityBadge severity="normal" />
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Features */}
      <section id="features" className="mx-auto max-w-6xl px-5 md:px-8 py-16 md:py-24">
        <div className="mb-12 md:mb-16 max-w-2xl">
          <div className="overline mb-4">{t.nav.features}</div>
          <h2 className="font-display text-3xl sm:text-4xl lg:text-5xl tracking-tight font-medium">
            {t.features.title}
          </h2>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
          {t.features.items.map((f, i) => {
            const Icon = icons[i % icons.length];
            const span = i === 0 ? "md:col-span-7" : i === 1 ? "md:col-span-5" : i === 2 ? "md:col-span-5" : i === 3 ? "md:col-span-7" : "md:col-span-6";
            return (
              <motion.div
                key={i}
                initial={{ opacity: 0, y: 10 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: "-60px" }}
                transition={{ duration: 0.5, delay: i * 0.05 }}
                className={`card-tactile p-8 ${span}`}
              >
                <div className="h-10 w-10 rounded-lg bg-primary/10 text-primary grid place-items-center mb-5">
                  <Icon size={20} weight="duotone" />
                </div>
                <h3 className="font-display text-xl font-medium tracking-tight">{f.t}</h3>
                <p className="mt-2 text-muted-foreground">{f.d}</p>
              </motion.div>
            );
          })}
        </div>
      </section>

      {/* How it works */}
      <section id="how" className="mx-auto max-w-6xl px-5 md:px-8 py-16 md:py-24">
        <div className="grid md:grid-cols-12 gap-10 items-center">
          <div className="md:col-span-5">
            <div className="overline mb-4">{t.nav.how}</div>
            <h2 className="font-display text-3xl sm:text-4xl tracking-tight font-medium">
              From scan to clarity — in seconds.
            </h2>
            <ol className="mt-8 space-y-5">
              {[
                { n: "01", t: "Upload a PDF or photo of your report." },
                { n: "02", t: "We extract every metric with OCR + AI." },
                { n: "03", t: "See severity, trends, and plain-language insights." },
                { n: "04", t: "Chat with an assistant that knows your report." },
              ].map((s) => (
                <li key={s.n} className="flex gap-4">
                  <span className="overline pt-1">{s.n}</span>
                  <p className="text-foreground">{s.t}</p>
                </li>
              ))}
            </ol>
          </div>
          <div className="md:col-span-7">
            <div className="rounded-3xl overflow-hidden border border-border">
              <img src={CLINIC_IMG} alt="Clinic" className="w-full h-[420px] object-cover" />
            </div>
          </div>
        </div>
      </section>

      <footer className="border-t border-border">
        <div className="mx-auto max-w-6xl px-5 md:px-8 py-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-sm text-muted-foreground">
          <div className="flex items-center gap-2">
            <span className="h-6 w-6 rounded bg-primary text-primary-foreground grid place-items-center">
              <Leaf size={14} weight="duotone" />
            </span>
            © {new Date().getFullYear()} {t.brand}. For informational purposes only.
          </div>
          <div className="flex items-center gap-4">
            <Link to="/login" className="hover:text-foreground">{t.nav.login}</Link>
            <Link to="/signup" className="hover:text-foreground">{t.nav.signup}</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
