import { useAuth } from "./context/AuthContext";
import Login from "./components/Login";
import Dashboard from "./components/Dashboard";

export default function App() {
  const { loading, user, profile, profileMissing, profileError, signOut } = useAuth();

  if (loading) {
    return <main className="center-screen"><div className="loader" /><p>Loading your account...</p></main>;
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
    return <main className="center-screen"><div className="loader" /><p>Loading your account...</p></main>;
  }

  return user ? <Dashboard /> : <Login />;
}