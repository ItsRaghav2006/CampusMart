import { useEffect, useState } from "react";
import api from "../api/axios";

export default function NoticePreferences() {
  const [prefs,setPrefs] = useState(null);
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState("");
  useEffect(() => {
    const controller = new AbortController();
    api.get("/orders/notification-preferences",{signal:controller.signal}).then(r => setPrefs(r.data)).catch(() => {
      if (!controller.signal.aborted) setError("Could not load preferences.");
    });
    return () => controller.abort();
  }, []);
  async function toggle(key) {
    const next = {...prefs,[key]:!prefs[key]};
    setPrefs(next);
    setBusy(true);
    try { const r = await api.put("/orders/notification-preferences",next); setPrefs(r.data); setError(""); }
    catch { setPrefs(prefs); setError("Could not save preferences."); } finally { setBusy(false); }
  }
  return <fieldset disabled={busy || !prefs}><legend>Notification preferences</legend>
    {prefs && [["offerEmails","Email me about offers"],["wishlistNotices","Show wishlist updates"]].map(([key,label]) =>
      <label key={key}><input type="checkbox" checked={prefs[key]} onChange={() => toggle(key)} /> {label}</label>)}
    <p>Account security and order updates are essential.</p>{error && <p role="alert">{error}</p>}
  </fieldset>;
}
