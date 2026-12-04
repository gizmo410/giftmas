import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { BrowserRouter, Route, Routes, useLocation } from "react-router-dom";
import { Header } from "./Header";
import { HomePage } from "./HomePage";
import { JoinPage } from "./JoinPage";
import { PartyBoy } from "./PartyBoy";
import { PartyPage } from "./PartyPage";
import { Snow } from "./Snow";
import { WishlistPage } from "./WishlistPage";

const LocaleSync = () => {
  const { t, i18n } = useTranslation();
  useEffect(() => {
    const language = (i18n.resolvedLanguage || "en").slice(0, 2);
    document.documentElement.lang = language;
    document.title = t("app.title");
  }, [i18n.resolvedLanguage, t]);
  return null;
};

const Shell = () => {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  const floatingBoy = pathname.startsWith("/party/") || pathname.startsWith("/p/");

  return (
    <div className="page">
      <Snow />
      <Header />
      <main className="main container">
        {floatingBoy ? (
          <div className="with-floating-boy">
            <Routes>
              <Route path="/" element={<HomePage />} />
              <Route path="/party/:partyId" element={<PartyPage />} />
              <Route path="/p/:shareToken" element={<JoinPage />} />
              <Route path="/wishlist" element={<WishlistPage />} />
            </Routes>
            <PartyBoy />
          </div>
        ) : (
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/party/:partyId" element={<PartyPage />} />
            <Route path="/p/:shareToken" element={<JoinPage />} />
            <Route path="/wishlist" element={<WishlistPage />} />
          </Routes>
        )}
      </main>
      <footer className="footer container">{t("footer.note")}</footer>
    </div>
  );
};

export const App = () => (
  <BrowserRouter>
    <LocaleSync />
    <Shell />
  </BrowserRouter>
);
