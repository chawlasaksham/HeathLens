import React from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import { useLang } from "../contexts/LanguageContext";
import {
  SquaresFour,
  UploadSimple,
  FileText,
  ChatCircleDots,
  SignOut,
  Leaf,
  Translate,
  ChartLineUp,
} from "@phosphor-icons/react";
import { LANGS } from "../lib/i18n";

export default function Layout({ children }) {
  const { user, logout } = useAuth();
  const { lang, setLang, t } = useLang();
  const navigate = useNavigate();

  const items = [
    { to: "/app", label: t.sidebar.dashboard, icon: SquaresFour, end: true, testid: "nav-dashboard" },
    { to: "/app/upload", label: t.sidebar.upload, icon: UploadSimple, testid: "nav-upload" },
    { to: "/app/reports", label: t.sidebar.reports, icon: FileText, testid: "nav-reports" },
    { to: "/app/trends", label: t.sidebar.trends, icon: ChartLineUp, testid: "nav-trends" },
    { to: "/app/chat", label: t.sidebar.chatbot, icon: ChatCircleDots, testid: "nav-chat" },
  ];

  const doLogout = async () => {
    await logout();
    navigate("/");
  };

  return (
    <div className="min-h-screen bg-background text-foreground">
      {/* Top bar (mobile) */}
      <div className="md:hidden sticky top-0 z-40 glass-nav px-4 py-3 flex items-center justify-between">
        <Link to="/app" className="flex items-center gap-2 font-display font-semibold text-lg" data-testid="brand-link">
          <span className="h-8 w-8 rounded-lg bg-primary text-primary-foreground grid place-items-center">
            <Leaf size={18} weight="duotone" />
          </span>
          {t.brand}
        </Link>
        <LangToggle lang={lang} setLang={setLang} />
      </div>

      <div className="md:grid md:grid-cols-[260px_1fr] min-h-screen">
        {/* Sidebar */}
        <aside className="hidden md:flex sticky top-0 h-screen flex-col border-r border-border bg-card">
          <div className="px-6 py-6 border-b border-border">
            <Link to="/app" className="flex items-center gap-2 font-display text-xl font-semibold tracking-tight" data-testid="brand-link">
              <span className="h-9 w-9 rounded-lg bg-primary text-primary-foreground grid place-items-center">
                <Leaf size={20} weight="duotone" />
              </span>
              {t.brand}
            </Link>
          </div>

          <nav className="flex-1 px-3 py-4 space-y-1">
            {items.map((it) => (
              <NavLink
                key={it.to}
                to={it.to}
                end={it.end}
                data-testid={it.testid}
                className={({ isActive }) =>
                  `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition-colors ${
                    isActive
                      ? "bg-secondary text-foreground"
                      : "text-muted-foreground hover:text-foreground hover:bg-muted"
                  }`
                }
              >
                <it.icon size={18} weight="duotone" />
                {it.label}
              </NavLink>
            ))}
          </nav>

          <div className="px-3 py-4 border-t border-border space-y-3">
            <LangToggle lang={lang} setLang={setLang} />
            <div className="px-3 py-2 rounded-lg bg-muted">
              <div className="text-xs text-muted-foreground">{user?.email}</div>
              <div className="text-sm font-medium truncate">{user?.name}</div>
            </div>
            <button
              onClick={doLogout}
              data-testid="logout-btn"
              className="w-full flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-muted-foreground hover:text-foreground hover:bg-muted"
            >
              <SignOut size={18} weight="duotone" />
              {t.sidebar.logout}
            </button>
          </div>
        </aside>

        <main className="min-h-screen">
          <div className="mx-auto max-w-6xl px-5 md:px-10 py-8 md:py-10">{children}</div>
        </main>
      </div>
    </div>
  );
}

function LangToggle({ lang, setLang }) {
  return (
    <div className="inline-flex items-center gap-1 rounded-full bg-muted p-1" data-testid="language-toggle">
      <Translate size={16} className="ml-2 text-muted-foreground" weight="duotone" />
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
  );
}
