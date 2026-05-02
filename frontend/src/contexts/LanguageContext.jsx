import React, { createContext, useContext, useEffect, useState } from "react";
import { DICT } from "../lib/i18n";
import { api } from "../lib/api";
import { useAuth } from "./AuthContext";

const LanguageContext = createContext(null);

export function LanguageProvider({ children }) {
  const { user, updateUser } = useAuth() || {};
  const [lang, setLang] = useState(() => localStorage.getItem("hl_lang") || "en");

  useEffect(() => {
    if (user && typeof user === "object" && user.language && user.language !== lang) {
      setLang(user.language);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  useEffect(() => {
    localStorage.setItem("hl_lang", lang);
  }, [lang]);

  const changeLang = async (newLang) => {
    setLang(newLang);
    if (user && typeof user === "object") {
      try {
        await api.patch("/auth/language", { language: newLang });
        updateUser && updateUser({ language: newLang });
      } catch { /* ignore */ }
    }
  };

  const t = DICT[lang] || DICT.en;

  return (
    <LanguageContext.Provider value={{ lang, setLang: changeLang, t }}>
      {children}
    </LanguageContext.Provider>
  );
}

export const useLang = () => useContext(LanguageContext);
