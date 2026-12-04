import { Meteor } from "meteor/meteor";
import { useTracker } from "meteor/react-meteor-data";
import { useTranslation } from "react-i18next";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { authModeFromSearch } from "./authMode";
import { GiftMark } from "./GiftMark";
import { LanguageSwitcher } from "./LanguageSwitcher";
import { mainNavLinks } from "./mainNav";

export const Header = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { pathname, search } = useLocation();
  const userId = useTracker(() => Meteor.userId());
  const loggingIn = useTracker(() => Meteor.loggingIn());
  const links = mainNavLinks({ loggedIn: Boolean(userId), pathname });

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
          <span className="brand-name">{t("app.title")}</span>
        </Link>
        {links.length ? (
          <nav className="nav-links" aria-label={t("nav.main")}>
            {links.map((link) => (
              <Link
                key={link.to}
                className="nav-link"
                to={link.to}
                aria-current={link.current ? "page" : undefined}
              >
                {t(link.labelKey)}
              </Link>
            ))}
          </nav>
        ) : null}
        <div className="nav-tools">
          <LanguageSwitcher />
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
