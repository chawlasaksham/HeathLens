import React, { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import { api } from "../lib/api";
import { useLang } from "../contexts/LanguageContext";
import { PaperPlaneTilt, ChatCircleDots, User } from "@phosphor-icons/react";

export default function Chatbot() {
  const { t } = useLang();
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [sessionId] = useState(() => `chat-${Date.now()}`);
  const listRef = useRef(null);

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, busy]);

  const send = async (e) => {
    e.preventDefault();
    const text = input.trim();
    if (!text || busy) return;
    setInput("");
    setMessages((m) => [...m, { role: "user", text }]);
    setBusy(true);
    try {
      const { data } = await api.post("/chat", { message: text, session_id: sessionId });
      setMessages((m) => [...m, { role: "assistant", text: data.reply }]);
    } catch (err) {
      setMessages((m) => [
        ...m,
        { role: "assistant", text: "Sorry — I couldn't respond just now. Please try again." },
      ]);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-col h-[calc(100vh-120px)] md:h-[calc(100vh-96px)]" data-testid="chat-page">
      <header className="mb-6">
        <div className="overline mb-3">{t.sidebar.chatbot}</div>
        <h1 className="font-display text-3xl sm:text-4xl tracking-tight font-medium">{t.chat.title}</h1>
        <p className="mt-2 text-muted-foreground">{t.chat.subtitle}</p>
      </header>

      <div ref={listRef} className="flex-1 overflow-y-auto card-tactile p-5 md:p-6 space-y-4" data-testid="chat-messages">
        {messages.length === 0 && (
          <div className="text-center py-12 text-muted-foreground text-sm">
            <ChatCircleDots size={28} weight="duotone" className="mx-auto mb-3 text-primary" />
            {t.chat.context}
          </div>
        )}

        {messages.map((m, i) => (
          <motion.div
            key={i}
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            className={`flex gap-3 ${m.role === "user" ? "justify-end" : "justify-start"}`}
            data-testid={`msg-${m.role}-${i}`}
          >
            {m.role === "assistant" && (
              <div className="h-8 w-8 rounded-lg bg-primary/10 text-primary grid place-items-center shrink-0">
                <ChatCircleDots size={16} weight="duotone" />
              </div>
            )}
            <div
              className={`max-w-[80%] rounded-2xl px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap ${
                m.role === "user"
                  ? "bg-primary text-primary-foreground rounded-br-md"
                  : "bg-muted text-foreground rounded-bl-md"
              }`}
            >
              {m.text}
            </div>
            {m.role === "user" && (
              <div className="h-8 w-8 rounded-lg bg-secondary text-foreground grid place-items-center shrink-0">
                <User size={16} weight="duotone" />
              </div>
            )}
          </motion.div>
        ))}
        {busy && (
          <div className="flex gap-3 justify-start" data-testid="chat-thinking">
            <div className="h-8 w-8 rounded-lg bg-primary/10 text-primary grid place-items-center">
              <ChatCircleDots size={16} weight="duotone" />
            </div>
            <div className="bg-muted rounded-2xl px-4 py-3 text-sm text-muted-foreground">
              {t.chat.thinking}
            </div>
          </div>
        )}
      </div>

      <form onSubmit={send} className="mt-4 flex items-end gap-3" data-testid="chat-form">
        <textarea
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              send(e);
            }
          }}
          rows={1}
          placeholder={t.chat.placeholder}
          data-testid="chat-input"
          className="flex-1 resize-none rounded-xl border border-border bg-card px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-ring max-h-40"
        />
        <button
          type="submit"
          disabled={busy || !input.trim()}
          data-testid="chat-send-btn"
          className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-3 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-60"
        >
          <PaperPlaneTilt size={16} weight="duotone" />
          {t.chat.send}
        </button>
      </form>
    </div>
  );
}
