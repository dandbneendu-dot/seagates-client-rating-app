
import { useState } from "react";
import { Star, LockKeyhole, UserPlus } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { supabase } from "../lib/supabase";

export default function Login() {
  const { signIn } = useAuth();

  const [mode, setMode] = useState("login");
  const [fullName, setFullName] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function handleSubmit(event) {
    event.preventDefault();

    setBusy(true);
    setError("");
    setMessage("");

    const cleanUsername = username.trim().toLowerCase();

    try {
      // Validate username
      if (!/^[a-z0-9_]{3,20}$/.test(cleanUsername)) {
        throw new Error(
          "Username must be 3-20 characters and contain only letters, numbers or underscores."
        );
      }

      // Validate password
      if (password.length < 8) {
        throw new Error(
          "Password must contain at least 8 characters."
        );
      }

      if (mode === "signup") {
        // Validate full name
        if (fullName.trim().length < 2) {
          throw new Error("Please enter your First & Last Name.");
        }

        // Create employee account using Supabase Edge Function
        const { data, error: functionError } =
          await supabase.functions.invoke("create-employee", {
            body: {
              fullName: fullName.trim(),
              username: cleanUsername,
              password: password
            }
          });

        if (functionError) {
          let serverMessage = "";

          try {
            const details = await functionError.context.json();
            serverMessage = details.error || "";
          } catch {
            // Use the function error message if details are unavailable.
          }

          throw new Error(
            serverMessage || functionError.message
          );
        }

        if (!data?.success) {
          throw new Error(
            data?.error || "Could not create the employee account."
          );
        }

        setMessage(
          "Employee account created successfully. You can now sign in."
        );

        setMode("login");
        setFullName("");
        setUsername("");
        setPassword("");

      } else {
        // Login using username and password
        await signIn(cleanUsername, password);

        setMessage("Login successful.");
      }

    } catch (err) {
      setError(err.message || "Something went wrong.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="login-page">
      <section className="login-card">

        <img
          src="/seagates-logo.png"
          alt="Seagates"
          style={{ width: 180, height: "auto", margin: "0 auto 1rem", display: "block" }}
        />

        <p className="eyebrow">TEAM PERFORMANCE</p>

        <img
          src="/google-reviews-competition.png"
          alt="Google Reviews Competition"
          style={{ width: "100%", maxWidth: 280, height: "auto", margin: "0 auto 0.75rem", display: "block" }}
        />

        <p className="muted">
          {mode === "login"
            ? "Sign in using your username and password."
            : "Create your employee account."}
        </p>

        <form onSubmit={handleSubmit} className="form-stack">

          {mode === "signup" && (
            <label>
              First & Last Name

              <input
                type="text"
                value={fullName}
                onChange={e => setFullName(e.target.value)}
                placeholder="Enter your first & last name"
                autoComplete="name"
                required
              />
            </label>
          )}

          <label>
            Username

            <input
              type="text"
              value={username}
              onChange={e => setUsername(e.target.value)}
              placeholder="Enter your username"
              autoComplete="username"
              minLength={3}
              maxLength={20}
              required
            />
          </label>

          <label>
            Password

            <input
              type="password"
              value={password}
              onChange={e => setPassword(e.target.value)}
              placeholder="Enter your password"
              autoComplete={
                mode === "login"
                  ? "current-password"
                  : "new-password"
              }
              minLength={8}
              required
            />
          </label>

          {error && (
            <div className="error-box">
              {error}
            </div>
          )}

          {message && (
            <div className="success-box">
              {message}
            </div>
          )}

          <button
            type="submit"
            className="primary-button"
            disabled={busy}
          >
            {busy
              ? "Please wait..."
              : mode === "login"
                ? (
                  <>
                    <LockKeyhole size={17} />
                    Sign in
                  </>
                )
                : (
                  <>
                    <UserPlus size={17} />
                    Create account
                  </>
                )}
          </button>

        </form>

        <p className="small-note">
          {mode === "login"
            ? "Don't have an account?"
            : "Already have an account?"}

          {" "}

          <button
            type="button"
            className="text-button"
            onClick={() => {
              setMode(
                mode === "login" ? "signup" : "login"
              );

              setError("");
              setMessage("");
              setPassword("");
            }}
          >
            {mode === "login"
              ? "Create an account"
              : "Sign in"}
          </button>
        </p>

      </section>
    </main>
  );
}
