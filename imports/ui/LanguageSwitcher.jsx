import { useTranslation } from "react-i18next";

const LANGUAGES = ["en", "fr", "nl"];

export const LanguageSwitcher = () => {
  const { t, i18n } = useTranslation();
  const active = (i18n.resolvedLanguage || "en").slice(0, 2);

  return (
    <div className="languages" role="group" aria-label={t("language.label")}>
      {LANGUAGES.map((code) => (
        <button
          key={code}
          type="button"
          className="language"
          aria-pressed={active === code}
          aria-label={t(`language.${code}`)}
          onClick={() => {
            void i18n.changeLanguage(code);
          }}
        >
          {code.toUpperCase()}
        </button>
      ))}
    </div>
  );
};
