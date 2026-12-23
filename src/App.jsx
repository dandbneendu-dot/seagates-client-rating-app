
import { useAuth } from "./context/AuthContext";
import Login from "./components/Login";
import Dashboard from "./components/Dashboard";
import Admin from "./components/Admin";

export default function App() {
  const {
    loading,
    user,
    profile,
    profileMissing,
    profileError,
    signOut
  } = useAuth();

  if (loading) {
    return (
      <main className="center-screen">
        <div className="loader" />
        <p>Loading your account...</p>
      </main>
    );
  }

  if (user && profileMissing) {
    return (
      <main className="center-screen">
        <div className="card" style={{ maxWidth: 420, textAlign: "center", padding: "2rem" }}>
          <h2>Profile Not Found</h2>
          <p>No employee profile was found for your account. Please contact your administrator.</p>
          <button type="button" onClick={signOut} style={{ marginTop: "1rem" }}>
            Sign Out
          </button>
        </div>
      </main>
    );
  }

  if (user && profileError) {
    return (
      <main className="center-screen">
        <div className="card" style={{ maxWidth: 420, textAlign: "center", padding: "2rem" }}>
          <h2>Could Not Load Profile</h2>
          <p>{profileError}</p>
          <button type="button" onClick={signOut} style={{ marginTop: "1rem" }}>
            Sign Out
          </button>
        </div>
      </main>
    );
  }

  if (user && !profile) {
    return (
      <main className="center-screen">
        <div className="loader" />
        <p>Loading your account...</p>
      </main>
    );
  }

  if (!user) {
    return <Login />;
  }

  const isAdmin = profile?.role === "admin";
  const isAdminPage =
    window.location.pathname.replace(/\/+$/, "") === "/admin";

  // Admin-only page
  if (isAdmin && isAdminPage) {
    return <Admin />;
  }

  // Admin landing page
  if (isAdmin) {
    return (
      <main className="center-screen">
        <div
          className="card"
          style={{
            maxWidth: 500,
            width: "90%",
            textAlign: "center",
            padding: "40px 30px"
          }}
        >
          <h1>Welcome, {profile.full_name || "Administrator"}</h1>

          <p style={{ color: "#777", marginBottom: 30 }}>
            Manage employee accounts and password settings from your
            administration panel.
          </p>

          <button
            type="button"
            onClick={() => {
              window.location.href = "/admin";
            }}
            style={{
              padding: "13px 25px",
              fontSize: 16,
              cursor: "pointer"
            }}
          >
            Open Admin Dashboard
          </button>

          <div>
            <button
              type="button"
              onClick={signOut}
              style={{ marginTop: 20 }}
            >
              Sign Out
            </button>
          </div>
        </div>
      </main>
    );
  }

  // Normal employee dashboard
  return <Dashboard />;
}
