
import {
  createContext,
  useContext,
  useEffect,
  useState
} from "react";

import { supabase } from "../lib/supabase";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);

  // Load employee profile
  async function loadProfile(user) {
    if (!user) {
      setProfile(null);
      return;
    }

    const { data, error } = await supabase
      .from("profiles")
      .select("id, full_name, username, role")
      .eq("id", user.id)
      .single();

    if (error) {
      console.error("Could not load profile:", error.message);
      setProfile(null);
    } else {
      setProfile(data);
    }
  }

  // Check existing login session
  useEffect(() => {
    let mounted = true;

    async function initializeAuth() {
      const { data, error } = await supabase.auth.getSession();

      if (!mounted) return;

      if (error) {
        console.error("Session error:", error.message);
      }

      setSession(data.session);

      await loadProfile(data.session?.user);

      if (mounted) {
        setLoading(false);
      }
    }

    initializeAuth();

    const { data: listener } =
      supabase.auth.onAuthStateChange(
        (_event, nextSession) => {
          setSession(nextSession);

          if (!nextSession) {
            setProfile(null);
            setLoading(false);
          } else {
            setTimeout(() => {
              loadProfile(nextSession.user);
            }, 0);
          }
        }
      );

    return () => {
      mounted = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  // Login using username-generated internal email
  async function signIn(username, password) {
    const email =
      `${username.trim().toLowerCase()}@seagates-login.invalid`;

    const { data, error } =
      await supabase.auth.signInWithPassword({
        email,
        password
      });

    if (error) throw error;

    await loadProfile(data.user);

    return data;
  }

  // Logout
  async function signOut() {
    const { error } = await supabase.auth.signOut();

    if (error) throw error;

    setSession(null);
    setProfile(null);
  }

  // Refresh employee profile
  async function refreshProfile() {
    await loadProfile(session?.user);
  }

  return (
    <AuthContext.Provider
      value={{
        session,
        user: session?.user ?? null,
        profile,
        loading,
        signIn,
        signOut,
        refreshProfile
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
