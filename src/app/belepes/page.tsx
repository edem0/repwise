"use client";

import { FormEvent, useState } from "react";
import { Activity, ArrowRight, Eye, EyeOff, LockKeyhole } from "lucide-react";

export default function LoginPage() {
  const [password, setPassword] = useState("");
  const [visible, setVisible] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!password.trim()) {
      setError("Add meg a hozzáférési jelszót.");
      return;
    }
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      const result = await response.json();
      if (!response.ok) {
        setError(result.error || "A belépés nem sikerült. Próbáld újra.");
        setLoading(false);
        return;
      }
      const requestedNext = new URLSearchParams(window.location.search).get("next");
      const next = requestedNext && requestedNext.startsWith("/") && !requestedNext.startsWith("//") && requestedNext !== "/belepes" ? requestedNext : "/";
      window.location.replace(next);
    } catch {
      setError("Nem sikerült kapcsolódni. Ellenőrizd az internetkapcsolatot.");
      setLoading(false);
    }
  }

  return (
    <main className="auth-screen">
      <form className="auth-card" onSubmit={handleSubmit}>
        <div className="auth-brand">
          <span className="auth-logo"><Activity size={25} strokeWidth={3} /></span>
          <span>Repwise</span>
        </div>
        <div className="eyebrow">SZEMÉLYES MUNKATERÜLET</div>
        <h1>Üdv újra!</h1>
        <p className="auth-subtitle">A folytatáshoz add meg a hozzáférési jelszavadat.</p>
        <label className="field-label" htmlFor="repwise-password">Hozzáférési jelszó</label>
        <div className="auth-password-wrap">
          <LockKeyhole size={18} aria-hidden="true" />
          <input
            id="repwise-password"
            className="text-field"
            type={visible ? "text" : "password"}
            value={password}
            onChange={(event) => { setPassword(event.target.value); setError(""); }}
            placeholder="Írd be a jelszavadat"
            autoComplete="current-password"
            autoFocus
            required
          />
          <button type="button" className="auth-visibility" onClick={() => setVisible((value) => !value)} aria-label={visible ? "Jelszó elrejtése" : "Jelszó megjelenítése"}>
            {visible ? <EyeOff size={18} /> : <Eye size={18} />}
          </button>
        </div>
        {error && <p className="auth-error" role="alert">{error}</p>}
        <button className="primary-button auth-submit" type="submit" disabled={loading}>
          {loading ? "Ellenőrzés..." : "Belépés"}
          {!loading && <ArrowRight size={17} />}
        </button>
        <p className="auth-switch">Védett személyes munkaterület</p>
      </form>
    </main>
  );
}
