import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { Leaf, ArrowRight } from "@phosphor-icons/react";
import { useAuth } from "../contexts/AuthContext";
import { useLang } from "../contexts/LanguageContext";
import { formatApiError } from "../lib/api";

const BG_IMG =
  "https://images.unsplash.com/photo-1714119486465-9a8fd405106b?crop=entropy&cs=srgb&fm=jpg&ixid=M3w4NjA1NTN8MHwxfHNlYXJjaHwxfHxhYnN0cmFjdCUyMHdhcm0lMjBwYXN0ZWwlMjB0ZXh0dXJlfGVufDB8fHx8MTc3NzczNjM1Mnww&ixlib=rb-4.1.0&q=85";

export default function Signup() {
  const { register } = useAuth();
  const { t, lang } = useLang();
  const navigate = useNavigate();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  const onSubmit = async (e) => {
    e.preventDefault();
    setErr("");
    setBusy(true);
    try {
      await register(name, email, password, lang);
      navigate("/app", { replace: true });
    } catch (e2) {
      setErr(formatApiError(e2?.response?.data?.detail) || e2.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen grid md:grid-cols-2">
      <div className="flex items-center justify-center p-6 md:p-10 order-2 md:order-1">
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4 }}
          className="w-full max-w-md"
        >
          <div className="md:hidden mb-8 flex items-center gap-2 font-display text-xl font-semibold">
            <span className="h-9 w-9 rounded-lg bg-primary text-primary-foreground grid place-items-center">
              <Leaf size={20} weight="duotone" />
            </span>
            {t.brand}
          </div>

          <h1 className="font-display text-3xl md:text-4xl tracking-tight font-medium">
            {t.auth.signup_title}
          </h1>
          <p className="mt-2 text-muted-foreground">{t.auth.signup_sub}</p>

          <form onSubmit={onSubmit} className="mt-8 space-y-4" data-testid="signup-form">
            <div>
              <label className="text-sm font-medium" htmlFor="name">{t.auth.name}</label>
              <input
                id="name"
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                data-testid="signup-name-input"
                className="mt-1 w-full rounded-lg border border-border bg-card px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-ring"
              />
            </div>
            <div>
              <label className="text-sm font-medium" htmlFor="email">{t.auth.email}</label>
              <input
                id="email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                data-testid="signup-email-input"
                className="mt-1 w-full rounded-lg border border-border bg-card px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-ring"
              />
            </div>
            <div>
              <label className="text-sm font-medium" htmlFor="password">{t.auth.password}</label>
              <input
                id="password"
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                data-testid="signup-password-input"
                className="mt-1 w-full rounded-lg border border-border bg-card px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-ring"
              />
            </div>
            {err && (
              <div className="text-sm text-accent" data-testid="signup-error">{err}</div>
            )}
            <button
              type="submit"
              disabled={busy}
              data-testid="signup-submit-btn"
              className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-primary px-4 py-3 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-60 transition-colors"
            >
              {busy ? t.common.loading : t.auth.submit_signup}
              {!busy && <ArrowRight size={14} />}
            </button>
          </form>

          <p className="mt-6 text-sm text-muted-foreground">
            {t.auth.switch_to_login}{" "}
            <Link to="/login" className="text-primary font-medium hover:underline" data-testid="go-to-login">
              {t.auth.sign_in}
            </Link>
          </p>
        </motion.div>
      </div>

      <div className="relative hidden md:block order-1 md:order-2">
        <img src={BG_IMG} alt="" className="absolute inset-0 w-full h-full object-cover" />
        <div className="absolute inset-0 bg-gradient-to-br from-accent/30 via-transparent to-primary/30" />
        <div className="relative z-10 h-full flex flex-col justify-between p-10 text-white">
          <Link to="/" className="flex items-center gap-2 font-display text-xl font-semibold" data-testid="brand-link">
            <span className="h-9 w-9 rounded-lg bg-white/90 text-primary grid place-items-center">
              <Leaf size={20} weight="duotone" />
            </span>
            {t.brand}
          </Link>
          <div className="max-w-md">
            <h2 className="font-display text-3xl lg:text-4xl tracking-tight font-medium">
              {t.tagline}
            </h2>
          </div>
        </div>
      </div>
    </div>
  );
}
