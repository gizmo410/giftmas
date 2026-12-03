import { Meteor } from "meteor/meteor";
import { useFind, useSubscribe } from "meteor/react-meteor-data";
import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useParams } from "react-router-dom";
import { Participants } from "/imports/api/participants";
import { Parties } from "/imports/api/parties";
import { readAccess, readLast, writeAccess, writeLast } from "./claimStorage";
import { copyText } from "./copyText";
import { DrawCelebration } from "./DrawCelebration";
import { messageFor } from "./errors";

export const JoinPage = () => {
  const { t } = useTranslation();
  const { shareToken } = useParams();
  const isLoading = useSubscribe("party.byToken", shareToken);
  const parties = useFind(() => Parties.find({ shareToken }), [shareToken]);
  const party = parties?.[0];
  const participantCursor = useFind(
    () =>
      party ? Participants.find({ partyId: party._id }, { sort: { createdAt: 1, name: 1 } }) : null,
    [party?._id],
  );
  const participants = participantCursor || [];
  const loading = isLoading();

  useEffect(() => {
    if (!party?.name) return undefined;
    const previous = document.title;
    document.title = `${party.name} · ${t("app.title")}`;
    return () => {
      document.title = previous;
    };
  }, [party?.name, t]);

  if (loading) return <p className="status">{t("join.loading")}</p>;
  if (!party) {
    return (
      <section className="card empty-card">
        <p>{t("join.notFound")}</p>
      </section>
    );
  }

  return <DrawRoom party={party} participants={participants} shareToken={shareToken} />;
};

const DrawRoom = ({ party, participants, shareToken }) => {
  const { t } = useTranslation();
  const [selectedId, setSelectedId] = useState(null);
  const [gifteeName, setGifteeName] = useState(null);
  const [accessToken, setAccessToken] = useState("");
  const [unlocked, setUnlocked] = useState(false);
  const [freshCode, setFreshCode] = useState("");
  const [codeInput, setCodeInput] = useState("");
  const [name, setName] = useState("");
  const [error, setError] = useState(null);
  const [pending, setPending] = useState(false);
  const [copied, setCopied] = useState(false);
  const [celebration, setCelebration] = useState(null);
  const autoSelected = useRef(false);
  const previousSelection = useRef({ id: null, drawn: false });
  const [drawReset, setDrawReset] = useState(false);
  const panelRef = useRef(null);
  const selected = participants.find((person) => person._id === selectedId) || null;
  const selectedIdNow = selected?._id ?? null;
  const selectedDrawn = Boolean(selected?.hasDrawn);
  const previous = previousSelection.current;
  if (previous.id !== selectedIdNow || previous.drawn !== selectedDrawn) {
    previousSelection.current = { id: selectedIdNow, drawn: selectedDrawn };
    if (previous.id === selectedIdNow && previous.drawn && !selectedDrawn) {
      setGifteeName(null);
      setCelebration(null);
      setDrawReset(true);
    } else if (previous.id !== selectedIdNow) {
      setDrawReset(false);
    }
  }

  const verify = useCallback(
    async (participantId, token) => {
      setPending(true);
      setError(null);
      try {
        const result = await Meteor.callAsync(
          "participants.unlock",
          shareToken,
          participantId,
          token,
        );
        writeAccess(participantId, token);
        writeLast(shareToken, participantId);
        setAccessToken(token);
        setUnlocked(true);
        if (!result.hasDrawn) return;
        const revealed = await Meteor.callAsync(
          "participants.reveal",
          shareToken,
          participantId,
          token,
        );
        setGifteeName(revealed.gifteeName);
      } catch (caught) {
        setUnlocked(false);
        setAccessToken("");
        setGifteeName(null);
        setCelebration(null);
        setError(caught);
      } finally {
        setPending(false);
      }
    },
    [shareToken],
  );

  useEffect(() => {
    if (autoSelected.current || participants.length === 0) return;
    autoSelected.current = true;
    const last = readLast(shareToken);
    if (!last || !participants.some((person) => person._id === last)) return;
    const stored = readAccess(last);
    setSelectedId(last);
    if (!stored) return;
    setAccessToken(stored);
    verify(last, stored);
  }, [participants, shareToken, verify]);

  function choose(person) {
    setSelectedId(person._id);
    setError(null);
    setCodeInput("");
    setCopied(false);
    setGifteeName(null);
    setCelebration(null);
    setFreshCode("");
    setUnlocked(false);
    setDrawReset(false);
    const stored = readAccess(person._id);
    setAccessToken(stored);
    if (stored) verify(person._id, stored);
  }

  function clearSelection() {
    setSelectedId(null);
    setGifteeName(null);
    setCelebration(null);
    setAccessToken("");
    setUnlocked(false);
    setFreshCode("");
    setDrawReset(false);
    setError(null);
  }

  async function addSelf(event) {
    event.preventDefault();
    setError(null);
    setPending(true);
    try {
      const result = await Meteor.callAsync("participants.join", shareToken, name);
      writeAccess(result.participantId, result.accessToken);
      writeLast(shareToken, result.participantId);
      setName("");
      setSelectedId(result.participantId);
      setGifteeName(null);
      setCelebration(null);
      setAccessToken(result.accessToken);
      setUnlocked(true);
      setFreshCode(result.accessToken);
    } catch (caught) {
      setError(caught);
    } finally {
      setPending(false);
    }
  }

  async function unlock(event) {
    event.preventDefault();
    if (!selected) return;
    await verify(selected._id, codeInput.trim());
  }

  async function draw() {
    if (!selected || !accessToken) return;
    setError(null);
    setPending(true);
    try {
      const result = await Meteor.callAsync(
        "participants.draw",
        shareToken,
        selected._id,
        accessToken,
      );
      setGifteeName(result.gifteeName);
      setDrawReset(false);
      setCelebration(result.gifteeName);
    } catch (caught) {
      setError(caught);
    } finally {
      setPending(false);
    }
  }

  async function onCopy() {
    if (!freshCode) return;
    const ok = await copyText(freshCode);
    if (!ok) return;
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div className="join-wrap stack">
      <p className="eyebrow">{t("app.tagline")}</p>
      <h1>{party.name}</h1>
      <p className="lede">{t("join.intro")}</p>
      <p className="hint">{t("join.pickPrompt")}</p>
      <ul className="name-list">
        {participants.map((person) => (
          <li key={person._id}>
            <button
              type="button"
              className="name-button"
              aria-pressed={person._id === selectedId}
              onClick={() => choose(person)}
            >
              <span>{person.name}</span>
              <span className={person.hasDrawn ? "badge badge-drawn" : "badge"}>
                {person.hasDrawn ? t("join.drawnBadge") : t("join.waitingBadge")}
              </span>
            </button>
          </li>
        ))}
      </ul>
      {freshCode ? (
        <section className="card form-card code-block">
          <p className="code-title">{t("join.codeTitle")}</p>
          <p className="code-box">{freshCode}</p>
          <p>{t("join.codeHelp")}</p>
          <button className="button button-small" type="button" onClick={onCopy}>
            {copied ? t("party.copied") : t("join.copyCode")}
          </button>
        </section>
      ) : null}
      {selected ? (
        <section ref={panelRef} className="card draw-panel stack" tabIndex={-1}>
          <h2>{t("join.youAre", { name: selected.name })}</h2>
          {drawReset && !gifteeName ? <p className="hint">{t("join.drawReset")}</p> : null}
          {gifteeName ? (
            <div className="result-card reveal" role="status">
              <p className="result-kicker">{t("join.resultTitle")}</p>
              <p>{t("join.resultText")}</p>
              <p className="giftee">{gifteeName}</p>
              <p>{t("join.keepSecret")}</p>
            </div>
          ) : null}
          {!gifteeName && ((pending && !unlocked) || (unlocked && selected.hasDrawn)) ? (
            <p className="status">{t("common.loading")}</p>
          ) : null}
          {!gifteeName && !pending && !unlocked ? (
            <form className="stack" onSubmit={unlock} noValidate>
              <p>
                {selected.hasDrawn
                  ? t("join.alreadyDrawn", { name: selected.name })
                  : t("join.needCode")}
              </p>
              <label className="field">
                <span>{t("join.enterCode")}</span>
                <input
                  value={codeInput}
                  onChange={(event) => setCodeInput(event.target.value)}
                  autoComplete="off"
                  autoCapitalize="characters"
                  autoCorrect="off"
                  spellCheck={false}
                  required
                />
              </label>
              <button className="button button-pine" type="submit" disabled={pending}>
                {pending
                  ? t("common.loading")
                  : selected.hasDrawn
                    ? t("join.showResult")
                    : t("join.continue")}
              </button>
            </form>
          ) : null}
          {!gifteeName && unlocked && !selected.hasDrawn ? (
            <button className="button button-draw" type="button" onClick={draw} disabled={pending}>
              {pending ? t("join.drawing") : t("join.draw")}
            </button>
          ) : null}
          <button type="button" className="text-button" onClick={clearSelection}>
            {t("join.change")}
          </button>
        </section>
      ) : selectedId ? (
        <p className="status">{t("common.loading")}</p>
      ) : (
        <form className="card form-card stack" onSubmit={addSelf} noValidate>
          <h2>{t("join.addSelf")}</h2>
          <label className="field">
            <span>{t("join.yourName")}</span>
            <input
              value={name}
              onChange={(event) => setName(event.target.value)}
              maxLength={40}
              autoComplete="name"
              required
            />
          </label>
          <button className="button button-pine" type="submit" disabled={pending}>
            {pending ? t("home.working") : t("join.join")}
          </button>
        </form>
      )}
      {celebration ? (
        <DrawCelebration
          name={celebration}
          onClose={() => setCelebration(null)}
          returnFocusRef={panelRef}
        />
      ) : null}
      {error ? (
        <p className="form-error" role="alert">
          {messageFor(error, t)}
        </p>
      ) : null}
    </div>
  );
};
