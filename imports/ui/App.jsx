import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { Header } from "./Header";
import { HomePage } from "./HomePage";
import { JoinPage } from "./JoinPage";
import { PartyPage } from "./PartyPage";
import { Snow } from "./Snow";

const LocaleSync = () => {
  const { t, i18n } = useTranslation();
  useEffect(() => {
    const language = (i18n.resolvedLanguage || "en").slice(0, 2);
    document.documentElement.lang = language;
    document.title = t("app.title");
  }, [i18n.resolvedLanguage, t]);
  return null;
};

export const App = () => {
  const { t } = useTranslation();

  return (
    <BrowserRouter>
      <LocaleSync />
      <div className="page">
        <Snow />
        <Header />
        <main className="main container">
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/party/:partyId" element={<PartyPage />} />
            <Route path="/p/:shareToken" element={<JoinPage />} />
          </Routes>
        </main>
        <footer className="footer container">{t("footer.note")}</footer>
      </div>
    </BrowserRouter>
  );
};
