"use client";

import { useVoiceCall } from "@/components/voice/useVoiceCall";

const PHOTO = "/noel/carte/video/pere-noel.jpg";

const SAYS: Record<string, string> = {
  idle: "Le Père Noël t’attend au téléphone.",
  connecting: "Le Père Noël décroche…",
  listening: "Le Père Noël t’écoute.",
  thinking: "Le Père Noël réfléchit…",
  speaking: "Le Père Noël te parle.",
  reconnecting: "La ligne grésille… on se reconnecte.",
  ended: "Ho ho ho ! À bientôt, et joyeuses fêtes !",
  unreachable: "Le Père Noël n’a pas pu décrocher.",
};

const button = (bg: string): React.CSSProperties => ({ background: bg, color: "#fff", border: 0, borderRadius: 999, padding: "16px 28px", fontSize: 18, fontWeight: 700, cursor: "pointer" });

/** L'appel lui-même : un geste pour décrocher (micro et son du navigateur), puis raccrocher ou couper le micro. */
export function SantaCall() {
  const call = useVoiceCall("/api/noel/appel");
  const live = call.phase !== "idle" && call.phase !== "ended" && call.phase !== "unreachable";
  const start = () => call.start({ expert: "pere-noel", language: "fr", voice: null });
  const m = Math.floor(call.elapsed / 60);
  const s = String(call.elapsed % 60).padStart(2, "0");
  return (
    <main style={{ minHeight: "100dvh", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 24, padding: 24, background: "radial-gradient(circle at top, #b3122e, #5a0716)", color: "#fff", fontFamily: "system-ui, sans-serif", textAlign: "center" }}>
      <img src={PHOTO} alt="Le Père Noël" width={200} height={200} style={{ borderRadius: "50%", objectFit: "cover", border: `6px solid ${call.phase === "speaking" ? "#ffd54a" : "#fff"}`, transition: "border-color .2s" }} />
      <h1 style={{ margin: 0, fontSize: 28 }}>Père Noël</h1>
      <p style={{ margin: 0, fontSize: 18, minHeight: 27 }} aria-live="polite">
        {SAYS[call.phase] ?? ""}
        {live && call.elapsed > 0 ? ` ${m}:${s}` : ""}
      </p>
      {call.phase === "unreachable" && call.reason ? <p style={{ margin: 0, opacity: 0.85 }}>{call.reason}</p> : null}
      {live ? (
        <div style={{ display: "flex", gap: 16 }}>
          <button type="button" onClick={() => call.setMuted(!call.muted)} style={button("rgba(255,255,255,.2)")}>
            {call.muted ? "Réactiver le micro" : "Couper le micro"}
          </button>
          <button type="button" onClick={call.hangUp} style={button("#d32f2f")}>
            Raccrocher
          </button>
        </div>
      ) : (
        <button type="button" onClick={start} style={button("#2e7d32")}>
          {call.phase === "idle" ? "Décrocher" : "Rappeler le Père Noël"}
        </button>
      )}
      {!live && call.phase !== "idle" ? (
        <a href="/" style={{ color: "#fff", opacity: 0.85 }}>
          Revenir à la page
        </a>
      ) : null}
      <p style={{ margin: 0, fontSize: 13, opacity: 0.7, maxWidth: 360 }}>Le Père Noël ne garde rien de vos échanges. Autorise le micro pour lui parler.</p>
    </main>
  );
}
