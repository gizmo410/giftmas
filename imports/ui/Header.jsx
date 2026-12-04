import { Meteor } from "meteor/meteor";
import { useTracker } from "meteor/react-meteor-data";
import { useTranslation } from "react-i18next";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { authModeFromSearch } from "./authMode";
import { GiftMark } from "./GiftMark";
import { LanguageSwitcher } from "./LanguageSwitcher";

export const Header = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { pathname, search } = useLocation();
  const userId = useTracker(() => Meteor.userId());
  const loggingIn = useTracker(() => Meteor.loggingIn());

  function onLoginClick(event) {
    if (pathname === "/" && authModeFromSearch(search) === "login") {
      event.preventDefault();
      navigate("/?login", { replace: true, state: { loginRequest: Date.now() } });
    }
  }

  return (
    <header className="header">
      <div className="garland" aria-hidden="true" />
      <div className="nav container">
        <Link className="brand" to="/" aria-label={t("nav.home")}>
          <GiftMark className="brand-mark" />
          <span className="brand-name">Giftmas</span>
        </Link>
        <div className="nav-tools">
          <LanguageSwitcher />
          {userId ? (
            <Link className="nav-link" to="/wishlist">
              {t("nav.wishlist")}
            </Link>
          ) : null}
          {userId ? (
            <button
              type="button"
              className="button button-small"
              onClick={() => {
                void Meteor.logoutAsync();
              }}
            >
              {t("nav.logout")}
            </button>
          ) : loggingIn ? null : (
            <Link className="button button-small" to="/?login" onClick={onLoginClick}>
              {t("nav.login")}
            </Link>
          )}
        </div>
      </div>
    </header>
  );
};
