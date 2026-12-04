import { useId, useState } from "react";
import { useTranslation } from "react-i18next";

export function RequiredMark() {
  const { t } = useTranslation();
  return (
    <abbr className="required-mark" title={t("common.required")}>
      *
    </abbr>
  );
}

export function Field({ label, required, issue, children }) {
  const { t } = useTranslation();
  const errorId = useId();
  const invalid = Boolean(issue);
  return (
    <label className={invalid ? "field field-invalid" : "field"}>
      <span>
        {label}
        {required ? <RequiredMark /> : null}
      </span>
      {children({
        invalid,
        describedBy: invalid ? errorId : undefined,
      })}
      {invalid ? (
        <p className="field-error" id={errorId} role="alert">
          {t(`errors.${issue}`)}
        </p>
      ) : null}
    </label>
  );
}

export function useShownIssue(value, issue) {
  const [touched, setTouched] = useState(false);
  const [rejected, setRejected] = useState(null);
  const serverIssue = rejected && Object.is(rejected.value, value) ? rejected.code : null;
  const active = issue || serverIssue;

  function touch() {
    setTouched(true);
  }

  function reject(code, rejectedValue = value) {
    setRejected({ value: rejectedValue, code });
    setTouched(true);
  }

  function clearRejection() {
    setRejected(null);
  }

  function reset() {
    setTouched(false);
    setRejected(null);
  }

  return {
    shown: touched && active ? active : null,
    blocking: Boolean(active),
    touch,
    reject,
    clearRejection,
    reset,
  };
}
