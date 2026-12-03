import { Meteor } from "meteor/meteor";
import { useFind, useSubscribe } from "meteor/react-meteor-data";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useParams } from "react-router-dom";
import { Participants } from "/imports/api/participants";
import { Parties } from "/imports/api/parties";
import { readClaim, readLast, writeClaim, writeLast } from "./claimStorage";
import { copyText } from "./copyText";
import { messageFor } from "./errors";

export const JoinPage = () => {
  const { t } = useTranslation();
  const { shareToken } = useParams();
  const isLoading = useSubscribe("party.byToken", shareToken);
  const parties = useFind(() => Parties.find({ shareToken }), [shareToken]);
  const party = parties?.[0];
  const participantCursor = useFind(
    () =>
      party
        ? Participants.find({ partyId: party._id }, { sort: { createdAt: 1, name: 1 } })
        : null,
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
  const [claimToken, setClaimToken] = useState("");
  const [codeInput, setCodeInput] = useState("");
  const [name, setName] = useState("");
  const [error, setError] = useState(null);
  const [pending, setPending] = useState(false);
  const [copied, setCopied] = useState(false);
  const autoSelected = useRef(false);
  const selected = participants.find((person) => person._id === selectedId) || null;

  useEffect(() => {
    if (autoSelected.current || participants.length === 0) return;
    autoSelected.current = true;
    const last = readLast(shareToken);
    if (last && participants.some((person) => person._id === last)) {
      const stored = readClaim(last);
      setSelectedId(last);
      setClaimToken(stored);
    }
  }, [participants, shareToken]);

  useEffect(() => {
    if (!selected?.hasDrawn) return undefined;
    const stored = readClaim(selected._id);
    if (!stored) return undefined;
    let cancelled = false;
    Meteor.callAsync("participants.reveal", shareToken, selected._id, stored)
      .then((result) => {
        if (cancelled) return;
        setGifteeName(result.gifteeName);
        setClaimToken(stored);
        writeLast(shareToken, selected._id);
      })
      .catch((caught) => {
        if (cancelled) return;
        setClaimToken("");
        setGifteeName(null);
        setError(caught);
      });
    return () => {
      cancelled = true;
    };
  }, [selected?._id, selected?.hasDrawn, shareToken]);

  function choose(person) {
    setSelectedId(person._id);
    setError(null);
    setCodeInput("");
    setCopied(false);
    const stored = readClaim(person._id);
    setClaimToken(stored);
    setGifteeName(null);
  }

  async function addSelf(event) {
    event.preventDefault();
    setError(null);
    setPending(true);
    try {
      const participantId = await Meteor.callAsync("participants.join", shareToken, name);
      setName("");
      setSelectedId(participantId);
      setGifteeName(null);
      setClaimToken("");
      writeLast(shareToken, participantId);
    } catch (caught) {
      setError(caught);
    } finally {
      setPending(false);
    }
  }

  async function draw() {
    if (!selected) return;
    setError(null);
    setPending(true);
    try {
      const result = await Meteor.callAsync("participants.draw", shareToken, selected._id);
      writeClaim(selected._id, result.claimToken);
      writeLast(shareToken, selected._id);
      setClaimToken(result.claimToken);
      setGifteeName(result.gifteeName);
    } catch (caught) {
      setError(caught);
    } finally {
      setPending(false);
    }
  }

  async function reveal(event) {
    event.preventDefault();
    if (!selected) return;
    setError(null);
    setPending(true);
    try {
      const token = codeInput.trim();
      const result = await Meteor.callAsync(
        "participants.reveal",
        shareToken,
        selected._id,
        token,
      );
      writeClaim(selected._id, token);
      writeLast(shareToken, selected._id);
      setClaimToken(token);
      setGifteeName(result.gifteeName);
    } catch (caught) {
      setError(caught);
    } finally {
      setPending(false);
    }
  }

  async function onCopy() {
    if (!claimToken) return;
    const ok = await copyText(claimToken);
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
      {selected ? (
        <section className="card draw-panel stack">
          <h2>{t("join.youAre", { name: selected.name })}</h2>
          {gifteeName ? (
            <div className="result-card reveal" role="status">
              <p className="result-kicker">{t("join.resultTitle")}</p>
              <p>{t("join.resultText")}</p>
              <p className="giftee">{gifteeName}</p>
              <p>{t("join.keepSecret")}</p>
              {claimToken ? (
                <div className="code-block">
                  <p className="code-title">{t("join.codeTitle")}</p>
                  <p className="code-box">{claimToken}</p>
                  <p>{t("join.codeHelp")}</p>
                  <button className="button button-small" type="button" onClick={onCopy}>
                    {copied ? t("party.copied") : t("join.copyCode")}
                  </button>
                </div>
              ) : null}
            </div>
          ) : null}
          {!gifteeName && selected.hasDrawn && claimToken ? (
            <p className="status">{t("common.loading")}</p>
          ) : null}
          {!gifteeName && selected.hasDrawn && !claimToken ? (
            <form className="stack" onSubmit={reveal} noValidate>
              <p>{t("join.alreadyDrawn", { name: selected.name })}</p>
              <label className="field">
                <span>{t("join.enterCode")}</span>
                <input
                  value={codeInput}
                  onChange={(event) => setCodeInput(event.target.value)}
                  autoComplete="off"
                  spellCheck={false}
                  required
                />
              </label>
              <button className="button button-pine" type="submit" disabled={pending}>
                {pending ? t("common.loading") : t("join.showResult")}
              </button>
            </form>
          ) : null}
          {!gifteeName && !selected.hasDrawn ? (
            <button className="button button-draw" type="button" onClick={draw} disabled={pending}>
              {pending ? t("join.drawing") : t("join.draw")}
            </button>
          ) : null}
          <button
            type="button"
            className="text-button"
            onClick={() => {
              setSelectedId(null);
              setGifteeName(null);
              setClaimToken("");
              setError(null);
            }}
          >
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
      {error ? (
        <p className="form-error" role="alert">
          {messageFor(error, t)}
        </p>
      ) : null}
    </div>
  );
};
