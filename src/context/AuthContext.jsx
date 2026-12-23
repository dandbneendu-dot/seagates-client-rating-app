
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
  const [profileMissing, setProfileMissing] = useState(false);
  const [profileError, setProfileError] = useState("");

  // Load the complete employee profile from Supabase
  async function loadProfile(user) {
    if (!user) {
      setProfile(null);
      setProfileMissing(false);
      setProfileError("");
      return null;
    }

    setProfile(null);
    setProfileMissing(false);
    setProfileError("");

    const { data, error } = await supabase
      .from("profiles")
      .select(`
        id,
        full_name,
        username,
        role,
        department,
        job_role
      `)
      .eq("id", user.id)
      .maybeSingle();

    if (error) {
      console.error("Could not load profile:", error.message);

      setProfile(null);
      setProfileMissing(false);
      setProfileError(error.message);

      return null;
    }

    if (!data) {
      console.warn(
        "No employee profile found for this user:",
        user.id
      );

      setProfile(null);
      setProfileMissing(true);
      setProfileError("");

      return null;
    }

    setProfile(data);
    setProfileMissing(false);
    setProfileError("");

    return data;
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

      if (data.session?.user) {
        await loadProfile(data.session.user);
      } else {
        setProfile(null);
        setProfileMissing(false);
        setProfileError("");
      }

      if (mounted) {
        setLoading(false);
      }
    }

    initializeAuth();

    const { data: listener } =
      supabase.auth.onAuthStateChange(
        (_event, nextSession) => {
          if (!mounted) return;

          setSession(nextSession);

          if (!nextSession) {
            setProfile(null);
            setProfileMissing(false);
            setProfileError("");
            setLoading(false);
          } else {
            setLoading(true);

            setTimeout(async () => {
              if (mounted) {
                await loadProfile(nextSession.user);

                if (mounted) {
                  setLoading(false);
                }
              }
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
    const cleanUsername = username.trim().toLowerCase();

    const email =
      `${cleanUsername}@seagates-login.invalid`;

    const { data, error } =
      await supabase.auth.signInWithPassword({
        email,
        password
      });

    if (error) throw error;

    setSession(data.session);

    await loadProfile(data.user);

    return data;
  }

  // Logout
  async function signOut() {
    const { error } = await supabase.auth.signOut();

    if (error) throw error;

    setSession(null);
    setProfile(null);
    setProfileMissing(false);
    setProfileError("");
  }

  // Refresh employee profile after saving changes
  async function refreshProfile() {
    const { data, error } = await supabase.auth.getSession();

    if (error) {
      console.error("Could not refresh session:", error.message);
      setProfileError(error.message);
      return null;
    }

    const currentUser = data.session?.user;

    if (!currentUser) {
      setProfile(null);
      setProfileMissing(false);
      setProfileError("");
      return null;
    }

    return await loadProfile(currentUser);
  }

  return (
    <AuthContext.Provider
      value={{
        session,
        user: session?.user ?? null,
        profile,
        loading,
        profileMissing,
        profileError,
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
