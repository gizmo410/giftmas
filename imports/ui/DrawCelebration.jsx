import { useEffect, useId, useRef } from "react";
import { createPortal } from "react-dom";
import { useTranslation } from "react-i18next";

const COLORS = ["#8f2d2d", "#1f6b4a", "#c4a15a", "#fffaf3"];

const PIECES = Array.from({ length: 18 }, (_, index) => {
  const angle = (Math.PI * 2 * index) / 18 - Math.PI / 2;
  const distance = 250 + (index % 3) * 55;
  return {
    x: `${Math.round(Math.cos(angle) * distance)}px`,
    y: `${Math.round(Math.sin(angle) * distance)}px`,
    color: COLORS[index % COLORS.length],
    delay: `${index * 16}ms`,
    size: index % 3 === 0 ? "16px" : "11px",
    radius: index % 4 === 0 ? "2px" : "50%",
    spin: index % 2 === 0 ? "140deg" : "-110deg",
  };
});

export const DrawCelebration = ({ name, onClose, returnFocusRef }) => {
  const { t } = useTranslation();
  const nameId = useId();
  const closeRef = useRef(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    const panel = returnFocusRef?.current;
    closeRef.current?.focus();
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    function onKey(event) {
      if (event.key === "Escape") {
        event.preventDefault();
        onCloseRef.current();
        return;
      }
      if (event.key === "Tab") {
        event.preventDefault();
        closeRef.current?.focus();
      }
    }

    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = previousOverflow;
      panel?.focus();
    };
  }, [returnFocusRef]);

  return createPortal(
    <div className="celebration">
      <div className="celebration-backdrop" onClick={onClose} />
      <div className="celebration-burst" aria-hidden="true">
        {PIECES.map((piece, index) => (
          <span
            key={index}
            className="celebration-piece"
            style={{
              background: piece.color,
              width: piece.size,
              height: piece.size,
              borderRadius: piece.radius,
              animationDelay: piece.delay,
              "--x": piece.x,
              "--y": piece.y,
              "--spin": piece.spin,
            }}
          />
        ))}
      </div>
      <div className="celebration-card" role="dialog" aria-modal="true" aria-labelledby={nameId}>
        <p className="result-kicker">{t("join.resultTitle")}</p>
        <p>{t("join.resultText")}</p>
        <p id={nameId} className="celebration-name">
          {name}
        </p>
        <p>{t("join.keepSecret")}</p>
        <button ref={closeRef} className="button celebration-close" type="button" onClick={onClose}>
          {t("join.celebrateClose")}
        </button>
      </div>
    </div>,
    document.body,
  );
};
