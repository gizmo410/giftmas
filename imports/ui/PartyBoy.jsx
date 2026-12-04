import { useTranslation } from "react-i18next";

export const PartyBoy = () => {
  const { t } = useTranslation();

  return (
    <div className="floating-boy-rail">
      <img
        className="floating-boy"
        src="/christmas-party-boy.png"
        alt={t("home.heroImageAlt")}
        width={864}
        height={1152}
      />
    </div>
  );
};
