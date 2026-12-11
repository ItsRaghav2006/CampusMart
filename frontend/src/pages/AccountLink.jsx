import {PasswordInput} from "../components/Workspace";
import { useContext, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { toast } from "react-toastify";
import api from "../api/axios";
import { AuthContext } from "../context/auth";

export default function AccountLink({ mode }) {
  const { hash } = useLocation();
  const navigate = useNavigate();
  const { user, updateUser, logout } = useContext(AuthContext);
  const token = new URLSearchParams(hash.slice(1)).get("token");
  const [value, setValue] = useState("");
  const [feedback, setFeedback] = useState("");
  const [busy, setBusy] = useState(false);
  const verify = mode === "verify-email";
  const reset = mode === "reset-password";
  const Field = reset ? PasswordInput : "input";
  const label = verify ? (token ? "Verify email" : "Request verification email") : reset ? "Set a new password" : "Request password reset";

  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setFeedback("");
    const route = verify && !token ? "resend-verification" : mode;
    const payload = verify && token ? { token } : reset ? { token, password: value } : { email: value };
    try {
      const { data } = await api.post("/auth/" + route, payload, { anonymous: true });
      if (verify && token) {
        if (user) {
          try {
            const profile = await api.get("/auth/profile");
            updateUser(profile.data);
          } catch {
            // The verification succeeded even if the session could not be refreshed.
          }
        }
        toast.success(data.message);
        navigate(user ? "/profile" : "/login", { replace: true });
      } else if (reset) {
        logout();
        toast.success(data.message);
        navigate("/login", { replace: true });
      } else {
        setFeedback(data.message);
      }
    } catch (error) {
      setFeedback(error.response?.data?.message || "Request failed. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="auth-surface">
      <h1>{label}</h1>
      {reset && !token ? <p><Link to="/request-password-reset">Request a new reset link</Link></p> : (
        <form onSubmit={submit}>
          {!(verify && token) && (
            <label>{reset ? "New password" : "Email"}
              <Field aria-label={reset?"New password":"Email"} type={reset ? undefined : "email"} required minLength={reset ? 10 : undefined}
                autoComplete={reset ? "new-password" : "email"} value={value}
                onChange={event => setValue(event.target.value)} />
            </label>
          )}
          <button type="submit" className="btn" disabled={busy}>{token ? "Confirm" : "Send link"}</button>
        </form>
      )}
      {feedback && <p role="status">{feedback}</p>}
      <Link className="auth-back" to="/login">Back to sign in</Link>
    </main>
  );
}
