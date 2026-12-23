import { useAuth } from "./context/AuthContext";
import Login from "./components/Login";
import Dashboard from "./components/Dashboard";

export default function App() {
  const { loading, user, profile } = useAuth();

  if (loading || (user && !profile)) {
    return <main className="center-screen"><div className="loader" /><p>Loading your account...</p></main>;
  }

  return user ? <Dashboard /> : <Login />;
}