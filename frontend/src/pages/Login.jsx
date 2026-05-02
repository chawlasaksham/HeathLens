import React, { useState } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import { motion } from "framer-motion";
import { Leaf, ArrowRight } from "@phosphor-icons/react";
import { useAuth } from "../contexts/AuthContext";
import { useLang } from "../contexts/LanguageContext";
import { formatApiError } from "../lib/api";

const BG_IMG =
  "https://images.unsplash.com/photo-1714119486465-9a8fd405106b?crop=entropy&cs=srgb&fm=jpg&ixid=M3w4NjA1NTN8MHwxfHNlYXJjaHwxfHxhYnN0cmFjdCUyMHdhcm0lMjBwYXN0ZWwlMjB0ZXh0dXJlfGVufDB8fHx8MTc3NzczNjM1Mnww&ixlib=rb-4.1.0&q=85";

export default function Login() {
  const { login } = useAuth();
  const { t } = useLang();
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  const onSubmit = async (e) => {
    e.preventDefault();
    setErr("");
    setBusy(true);
    try {
      await login(email, password);
      const to = location.state?.from?.pathname || "/app";
      navigate(to, { replace: true });
    } catch (e2) {
      setErr(formatApiError(e2?.response?.data?.detail) || e2.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen grid md:grid-cols-2">
      <div className="relative hidden md:block">
        <img src={BG_IMG} alt="" className="absolute inset-0 w-full h-full object-cover" />
        <div className="absolute inset-0 bg-gradient-to-br from-primary/30 via-transparent to-accent/30" />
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

      <div className="flex items-center justify-center p-6 md:p-10">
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
            {t.auth.login_title}
          </h1>
          <p className="mt-2 text-muted-foreground">{t.auth.login_sub}</p>

          <form onSubmit={onSubmit} className="mt-8 space-y-4" data-testid="login-form">
            <div>
              <label className="text-sm font-medium" htmlFor="email">{t.auth.email}</label>
              <input
                id="email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                data-testid="login-email-input"
                className="mt-1 w-full rounded-lg border border-border bg-card px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-ring"
              />
            </div>
            <div>
              <label className="text-sm font-medium" htmlFor="password">{t.auth.password}</label>
              <input
                id="password"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                data-testid="login-password-input"
                className="mt-1 w-full rounded-lg border border-border bg-card px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-ring"
              />
            </div>
            {err && (
              <div className="text-sm text-accent" data-testid="login-error">{err}</div>
            )}
            <button
              type="submit"
              disabled={busy}
              data-testid="login-submit-btn"
              className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-primary px-4 py-3 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-60 transition-colors"
            >
              {busy ? t.common.loading : t.auth.submit_login}
              {!busy && <ArrowRight size={14} />}
            </button>
          </form>

          <p className="mt-6 text-sm text-muted-foreground">
            {t.auth.switch_to_signup}{" "}
            <Link to="/signup" className="text-primary font-medium hover:underline" data-testid="go-to-signup">
              {t.auth.create_one}
            </Link>
          </p>
        </motion.div>
      </div>
    </div>
  );
}
