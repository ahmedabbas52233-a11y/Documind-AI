import React, { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Loader2 } from "lucide-react";
import { useAuth } from "../contexts/AuthContext";

export default function AuthPage() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { login, register, loading, error, setError } = useAuth();
  const isLogin = pathname === "/login";
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [formError, setFormError] = useState(null);

  const clearErrors = () => {
    setFormError(null);
    setError(null);
  };

  const submit = async (e) => {
    e.preventDefault();
    if (!email.includes("@")) return setFormError("Enter your email address, for example name@example.com.");
    if (password.length < 8) return setFormError("Your password needs at least 8 characters.");
    const ok = isLogin ? await login(email, password) : await register(email, password);
    if (ok) navigate("/upload");
  };

  const message = formError || error;

  return (
    <main id="main-content" className="wrap max-w-md py-16">
      <h1 className="text-4xl">{isLogin ? "Sign in" : "Create an account"}</h1>
      <p className="mt-3 text-graphite">
        {isLogin ? "New to Documind? " : "Already have an account? "}
        <Link to={isLogin ? "/register" : "/login"} className="link" onClick={clearErrors}>
          {isLogin ? "Create an account" : "Sign in"}
        </Link>
      </p>

      <form onSubmit={submit} noValidate className="mt-8 space-y-5">
        <div>
          <label htmlFor="email" className="mb-1.5 block text-[15px] font-semibold">Email</label>
          <input
            id="email"
            type="email"
            autoComplete="email"
            className="field"
            value={email}
            onChange={(e) => { setEmail(e.target.value); clearErrors(); }}
            aria-invalid={!!message}
            aria-describedby={message ? "auth-error" : undefined}
          />
        </div>
        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <label htmlFor="password" className="text-[15px] font-semibold">Password</label>
            <button type="button" className="text-sm font-medium text-pencil" onClick={() => setShowPassword((s) => !s)} aria-pressed={showPassword}>
              {showPassword ? "Hide" : "Show"}
            </button>
          </div>
          <input
            id="password"
            type={showPassword ? "text" : "password"}
            autoComplete={isLogin ? "current-password" : "new-password"}
            className="field"
            value={password}
            onChange={(e) => { setPassword(e.target.value); clearErrors(); }}
            aria-invalid={!!message}
            aria-describedby={message ? "auth-error" : isLogin ? undefined : "pw-rules"}
          />
          {!isLogin && (
            <p id="pw-rules" className={`mt-2 text-sm ${password.length >= 8 ? "text-leaf" : "text-graphite"}`}>
              At least 8 characters{password.length >= 8 ? ", done" : ""}
            </p>
          )}
        </div>

        {message && <p id="auth-error" role="alert" className="border-l-2 border-pen pl-3 text-[15px] text-pen">{message}</p>}

        <button type="submit" className="btn w-full" disabled={loading}>
          {loading && <Loader2 size={16} className="spin" aria-hidden="true" />}
          {isLogin ? "Sign in" : "Create account"}
        </button>
      </form>

      <p className="mt-8 border-t border-rule pt-6 text-[15px] text-graphite">
        You can also <Link to="/upload" className="link">analyse a document without an account</Link>.
      </p>
    </main>
  );
}
