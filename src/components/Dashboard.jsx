
import { Fragment, useEffect, useMemo, useState } from "react";

import {
  Award,
  LogOut,
  Plus,
  Star,
  Users,
  ClipboardList,
  Trash2,
  Pencil,
  X,
  Save,
  RefreshCw,
  UserPlus,
  ArrowRight,
  ArrowLeft,
  CheckCircle,
  ChevronDown,
  ChevronUp
} from "lucide-react";

import { supabase } from "../lib/supabase";
import { useAuth } from "../context/AuthContext";

const today = new Date().toISOString().slice(0, 10);

export default function Dashboard() {
  const {
    user,
    profile,
    loading: authLoading,
    profileMissing,
    profileError,
    signOut,
    refreshProfile
  } = useAuth();

  const isAdmin = profile?.role === "admin";

  // Main data
  const [ratings, setRatings] = useState([]);
  const [leaderboard, setLeaderboard] = useState([]);
  const [employees, setEmployees] = useState([]);

  // General states
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  // Leaderboard dropdown
  const [expandedEmployeeId, setExpandedEmployeeId] = useState(null);

  // Leaderboard sorting
  const [sortConfig, setSortConfig] = useState({
    key: "rank",
    direction: "asc"
  });

  // Rating form
  const [clientName, setClientName] = useState("");
  const [rating, setRating] = useState("5");
  const [ratingDate, setRatingDate] = useState(today);
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState(null);

  // Employee account form
  const [employeeName, setEmployeeName] = useState("");
  const [employeeUsername, setEmployeeUsername] = useState("");
  const [employeePassword, setEmployeePassword] = useState("");
  const [creatingEmployee, setCreatingEmployee] = useState(false);

  // First-login profile setup
  const [profileName, setProfileName] = useState("");
  const [department, setDepartment] = useState("");
  const [jobRole, setJobRole] = useState("");
  const [profileStep, setProfileStep] = useState(1);
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileSaved, setProfileSaved] = useState(false);

  // Edit existing employee profile
  const [showProfileEditor, setShowProfileEditor] = useState(false);
  const [editProfileName, setEditProfileName] = useState("");
  const [editUsername, setEditUsername] = useState("");
  const [editDepartment, setEditDepartment] = useState("");
  const [editJobRole, setEditJobRole] = useState("");
  const [updatingProfile, setUpdatingProfile] = useState(false);

  // Check whether employee profile is complete
  const profileComplete =
    Boolean(profile?.full_name?.trim()) &&
    Boolean(profile?.department?.trim()) &&
    Boolean(profile?.job_role?.trim());

  // Load saved employee details into first-login form
  useEffect(() => {
    if (profile) {
      setProfileName(profile.full_name || "");
      setDepartment(profile.department || "");
      setJobRole(profile.job_role || "");
    }
  }, [profile]);

  // Load ratings, leaderboard and employees
  async function loadData() {
    setLoading(true);
    setError("");

    try {
      const ratingQuery = supabase
        .from("ratings")
        .select(
          "id, client_name, user_id, rating, rating_date, created_at, profiles(full_name)"
        )
        .order("rating_date", { ascending: false });

      const [
        ratingResult,
        leaderboardResult,
        employeeResult
      ] = await Promise.all([
        ratingQuery,

        supabase.rpc("get_leaderboard"),

        isAdmin
          ? supabase
              .from("profiles")
              .select(
                "id, full_name, username, department, job_role, role, created_at"
              )
              .eq("role", "employee")
              .order("full_name")
          : Promise.resolve({
              data: [],
              error: null
            })
      ]);

      if (ratingResult.error) {
        setError(ratingResult.error.message);
      } else {
        setRatings(ratingResult.data || []);
      }

      if (leaderboardResult.error) {
        setError(current =>
          current || leaderboardResult.error.message
        );
      } else {
        setLeaderboard(leaderboardResult.data || []);
      }

      if (employeeResult.error) {
        setError(current =>
          current || employeeResult.error.message
        );
      } else {
        setEmployees(employeeResult.data || []);
      }
    } catch (err) {
      setError(err.message || "Unable to load dashboard data.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (user?.id && profile) {
      loadData();
    }
  }, [user?.id, isAdmin, profile?.role]);

  // Employee rating statistics
  const myRatings = useMemo(
    () => ratings.filter(item => item.user_id === user?.id),
    [ratings, user?.id]
  );

  const myLeaderboardEntry = leaderboard.find(
    row => row.user_id === user?.id
  );

  const myRank =
    leaderboard.findIndex(
      row => row.user_id === user?.id
    ) + 1;

  // ==========================================
  // LEADERBOARD SORTING
  // ==========================================

  // Change sorting column and direction
  function handleLeaderboardSort(key) {
    setSortConfig(current => ({
      key,
      direction:
        current.key === key && current.direction === "asc"
          ? "desc"
          : "asc"
    }));
  }

  // Preserve original leaderboard ranks
  const originalRanks = useMemo(() => {
    return new Map(
      leaderboard.map((row, index) => [
        row.user_id,
        index + 1
      ])
    );
  }, [leaderboard]);

  // Sort leaderboard records
  const sortedLeaderboard = useMemo(() => {
    const sorted = [...leaderboard];

    sorted.sort((a, b) => {
      const { key, direction } = sortConfig;

      let comparison = 0;

      if (key === "rank") {
        comparison =
          (originalRanks.get(a.user_id) || 0) -
          (originalRanks.get(b.user_id) || 0);
      } else if (
        key === "total_ratings" ||
        key === "total_5_star_ratings"
      ) {
        comparison =
          Number(a[key] || 0) -
          Number(b[key] || 0);
      } else {
        const valueA = String(
          key === "employee"
            ? a.user_name || ""
            : a[key] || ""
        ).toLowerCase();

        const valueB = String(
          key === "employee"
            ? b.user_name || ""
            : b[key] || ""
        ).toLowerCase();

        comparison = valueA.localeCompare(valueB);
      }

      return direction === "asc"
        ? comparison
        : -comparison;
    });

    return sorted;
  }, [leaderboard, sortConfig, originalRanks]);

  // ==========================================
  // PROFILE SETUP
  // ==========================================

  // STEP 1: Validate first-login profile details
  function goToProfileConfirmation(event) {
    event.preventDefault();

    if (
      profileName.trim().length < 2 ||
      !department.trim() ||
      !jobRole.trim()
    ) {
      setError("Please complete all three fields.");
      return;
    }

    setError("");
    setNotice("");
    setProfileStep(2);
  }

  // STEP 2: Save first-login employee profile
  async function saveEmployeeProfile() {
    if (!user?.id) {
      setError("Your login session could not be found. Please sign in again.");
      return;
    }

    setSavingProfile(true);
    setError("");
    setNotice("");

    try {
      const { data, error: updateError } = await supabase
        .from("profiles")
        .update({
          full_name: profileName.trim(),
          department: department.trim(),
          job_role: jobRole.trim()
        })
        .eq("id", user.id)
        .select("id, full_name, username, department, job_role")
        .single();

      if (updateError) {
        setError(updateError.message);
        return;
      }

      if (!data) {
        setError("Your profile was not saved. Please try again.");
        return;
      }

      await refreshProfile();

      setProfileSaved(true);
      setNotice("Your employee profile has been saved successfully.");

      await loadData();
    } catch (err) {
      setError(err.message || "Unable to save your profile.");
    } finally {
      setSavingProfile(false);
    }
  }

  // Open the existing profile editor
  function openProfileEditor() {
    setEditProfileName(profile?.full_name || "");
    setEditUsername(profile?.username || "");
    setEditDepartment(profile?.department || "");
    setEditJobRole(profile?.job_role || "");

    setShowProfileEditor(true);
    setError("");
    setNotice("");
  }

  // Update employee profile and login username
  async function updateEmployeeProfile(event) {
    event.preventDefault();

    const cleanUsername = editUsername.trim().toLowerCase();

    if (
      editProfileName.trim().length < 2 ||
      editProfileName.trim().length > 100 ||
      !/^[a-z0-9_]{3,20}$/.test(cleanUsername) ||
      !editDepartment.trim() ||
      editDepartment.trim().length > 100 ||
      !editJobRole.trim() ||
      editJobRole.trim().length > 100
    ) {
      setError(
        "Please enter valid details in all fields. Usernames must contain 3-20 letters, numbers or underscores."
      );
      return;
    }

    setUpdatingProfile(true);
    setError("");
    setNotice("");

    try {
      const {
        data,
        error: invokeError
      } = await supabase.functions.invoke(
        "update-employee-profile",
        {
          body: {
            fullName: editProfileName.trim(),
            username: cleanUsername,
            department: editDepartment.trim(),
            jobRole: editJobRole.trim()
          }
        }
      );

      if (invokeError) {
        let message = invokeError.message;

        try {
          const details = await invokeError.context?.json();

          if (details?.error) {
            message = details.error;
          }
        } catch {
          // Keep original error message.
        }

        throw new Error(message);
      }

      if (data?.error) {
        throw new Error(data.error);
      }

      if (!data?.success) {
        throw new Error("Your profile could not be updated.");
      }

      await refreshProfile();

      setShowProfileEditor(false);
      setNotice("Your profile has been updated successfully.");

      await loadData();
    } catch (err) {
      setError(err.message || "Unable to update your profile.");
    } finally {
      setUpdatingProfile(false);
    }
  }

  // ==========================================
  // CLIENT RATINGS
  // ==========================================

  // Save client rating
  async function saveRating(event) {
    event.preventDefault();

    setSaving(true);
    setError("");
    setNotice("");

    const payload = {
      client_name: clientName.trim(),
      rating: Number(rating),
      rating_date: ratingDate
    };

    const result = editing
      ? await supabase
          .from("ratings")
          .update(payload)
          .eq("id", editing.id)
      : await supabase
          .from("ratings")
          .insert({
            ...payload,
            user_id: user.id
          });

    setSaving(false);

    if (result.error) {
      setError(result.error.message);
      return;
    }

    setNotice(
      editing
        ? "Rating updated successfully."
        : "Rating submitted successfully."
    );

    resetForm();
    await loadData();
  }

  // Edit rating
  function startEdit(item) {
    setEditing(item);
    setClientName(item.client_name);
    setRating(String(item.rating));
    setRatingDate(item.rating_date);

    window.scrollTo({
      top: 0,
      behavior: "smooth"
    });
  }

  // Reset rating form
  function resetForm() {
    setEditing(null);
    setClientName("");
    setRating("5");
    setRatingDate(today);
  }

  // Delete rating
  async function deleteRating(id) {
    if (!window.confirm("Delete this rating record?")) {
      return;
    }

    const { error: deleteError } = await supabase
      .from("ratings")
      .delete()
      .eq("id", id);

    if (deleteError) {
      setError(deleteError.message);
    } else {
      setNotice("Rating deleted.");
      await loadData();
    }
  }

  // ==========================================
  // EMPLOYEE ACCOUNT CREATION
  // ==========================================

  // Admin creates employee account
  async function createEmployee(event) {
    event.preventDefault();

    setCreatingEmployee(true);
    setError("");
    setNotice("");

    try {
      const {
        data,
        error: invokeError
      } = await supabase.functions.invoke(
        "create-employee",
        {
          body: {
            fullName: employeeName.trim(),
            username: employeeUsername.trim().toLowerCase(),
            password: employeePassword
          }
        }
      );

      if (invokeError) {
        let message = invokeError.message;

        try {
          const details = await invokeError.context?.json();

          if (details?.error) {
            message = details.error;
          }
        } catch {
          // Keep original error message.
        }

        setError(message);
        return;
      }

      if (data?.error) {
        setError(data.error);
        return;
      }

      setNotice("Employee account created successfully.");

      setEmployeeName("");
      setEmployeeUsername("");
      setEmployeePassword("");

      await loadData();
    } catch (err) {
      setError(err.message || "Unable to create employee account.");
    } finally {
      setCreatingEmployee(false);
    }
  }

  // Sign out
  async function handleSignOut() {
    try {
      await signOut();
    } catch (err) {
      setError(err.message);
    }
  }

  // ==========================================
  // AUTHENTICATION AND PROFILE STATUS SCREENS
  // ==========================================

  if (authLoading) {
    return (
      <div className="app-shell">
        <main className="content">
          <section className="panel">
            <div className="panel-heading">
              <div>
                <h2>Checking your account...</h2>
                <p className="muted">
                  Please wait while we load your employee profile.
                </p>
              </div>
              <RefreshCw />
            </div>
          </section>
        </main>
      </div>
    );
  }

  // Show message when authenticated user has no profile
  if (user && profileMissing) {
    return (
      <div className="app-shell">
        <main className="content">
          <section
            className="panel"
            style={{
              maxWidth: "550px",
              margin: "80px auto",
              textAlign: "center"
            }}
          >
            <div style={{
              fontSize: "42px",
              marginBottom: "15px"
            }}>
              ⚠️
            </div>

            <h2>Employee profile not found</h2>

            <p className="muted">
              Your login account exists, but your employee
              profile could not be found in our database.
            </p>

            <p className="muted">
              Please contact your administrator to restore
              your employee profile.
            </p>

            <button
              type="button"
              className="primary-button"
              onClick={handleSignOut}
            >
              <LogOut size={16} />
              Sign out
            </button>
          </section>
        </main>
      </div>
    );
  }

  // Show message when profile cannot be loaded
  if (user && profileError) {
    return (
      <div className="app-shell">
        <main className="content">
          <section
            className="panel"
            style={{
              maxWidth: "550px",
              margin: "80px auto"
            }}
          >
            <div className="panel-heading">
              <div>
                <h2>Unable to load your profile</h2>

                <p className="muted">
                  We encountered a problem while retrieving
                  your employee profile.
                </p>
              </div>

              <RefreshCw />
            </div>

            <div className="error-box">
              {profileError}
            </div>

            <div className="form-actions">
              <button
                type="button"
                className="primary-button"
                onClick={refreshProfile}
              >
                <RefreshCw size={16} />
                Try again
              </button>

              <button
                type="button"
                className="secondary-button"
                onClick={handleSignOut}
              >
                <LogOut size={16} />
                Sign out
              </button>
            </div>
          </section>
        </main>
      </div>
    );
  }

  // ==========================================
  // FIRST LOGIN: TWO-STEP EMPLOYEE PROFILE SETUP
  // ==========================================

  if (
    !isAdmin &&
    !profileComplete &&
    !profileSaved
  ) {
    return (
      <div className="app-shell">
        <header className="topbar">
          <div className="brand">
            <img
              src="/seagates-logo.png"
              alt="Seagates"
              style={{ height: 36, width: "auto", display: "block" }}
            />

            <div>
              <strong>Client Ratings</strong>
              <span>Employee profile setup</span>
            </div>
          </div>

          <button
            className="icon-button"
            onClick={handleSignOut}
            title="Sign out"
          >
            <LogOut size={18} />
          </button>
        </header>

        <main className="content">
          <section className="panel">
            {profileStep === 1 ? (
              <>
                <div className="panel-heading">
                  <div>
                    <p className="eyebrow">STEP 1 OF 2</p>

                    <h2>Complete your employee profile</h2>

                    <p className="muted">
                      Please provide your details before continuing.
                      These details will be saved to your employee profile.
                    </p>
                  </div>

                  <Users />
                </div>

                {error && (
                  <div className="error-box">
                    {error}
                  </div>
                )}

                <form
                  className="employee-form"
                  onSubmit={goToProfileConfirmation}
                >
                  <label>
                    Name

                    <input
                      value={profileName}
                      onChange={e => setProfileName(e.target.value)}
                      placeholder="Enter your full name"
                      required
                      minLength={2}
                      maxLength={100}
                    />
                  </label>

                  <label>
                    Department

                    <input
                      value={department}
                      onChange={e => setDepartment(e.target.value)}
                      placeholder="Enter your department"
                      required
                      maxLength={100}
                    />
                  </label>

                  <label>
                    Job role

                    <input
                      value={jobRole}
                      onChange={e => setJobRole(e.target.value)}
                      placeholder="Enter your job role"
                      required
                      maxLength={100}
                    />
                  </label>

                  <button
                    type="submit"
                    className="primary-button"
                  >
                    Next
                    <ArrowRight size={16} />
                  </button>
                </form>
              </>
            ) : (
              <>
                <div className="panel-heading">
                  <div>
                    <p className="eyebrow">STEP 2 OF 2</p>

                    <h2>Confirm your details</h2>

                    <p className="muted">
                      Please review your information before saving.
                    </p>
                  </div>

                  <CheckCircle />
                </div>

                {error && (
                  <div className="error-box">
                    {error}
                  </div>
                )}

                <div className="employee-list">
                  <div className="employee-row">
                    <strong>Name</strong>
                    <span>{profileName}</span>
                  </div>

                  <div className="employee-row">
                    <strong>Department</strong>
                    <span>{department}</span>
                  </div>

                  <div className="employee-row">
                    <strong>Job role</strong>
                    <span>{jobRole}</span>
                  </div>
                </div>

                <div className="form-actions">
                  <button
                    type="button"
                    className="secondary-button"
                    onClick={() => {
                      setProfileStep(1);
                      setError("");
                    }}
                    disabled={savingProfile}
                  >
                    <ArrowLeft size={16} />
                    Back
                  </button>

                  <button
                    type="button"
                    className="primary-button"
                    onClick={saveEmployeeProfile}
                    disabled={savingProfile}
                  >
                    {savingProfile ? (
                      "Saving..."
                    ) : (
                      <>
                        <Save size={16} />
                        Save my profile
                      </>
                    )}
                  </button>
                </div>
              </>
            )}
          </section>
        </main>
      </div>
    );
  }

  // ==========================================
  // MAIN DASHBOARD
  // ==========================================

  return (
    <div className="app-shell">

      {/* HEADER */}
      <header className="topbar">
        <div className="brand">
          <img
            src="/seagates-logo.png"
            alt="Seagates"
            style={{ height: 36, width: "auto", display: "block" }}
          />

          <div>
            <strong>Client Ratings</strong>
            <span>Team leaderboard</span>
          </div>
        </div>

        <div className="user-area">
          <div className="user-info">
            <strong>{profile?.full_name}</strong>

            <span>
              {isAdmin
                ? "Administrator"
                : `${profile?.department || "Employee"} · ${profile?.job_role || ""}`}
            </span>
          </div>

          <button
            className="icon-button"
            onClick={handleSignOut}
            title="Sign out"
          >
            <LogOut size={18} />
          </button>
        </div>
      </header>

      <main className="content">

        {/* PAGE HEADING */}
        <div className="page-heading">
          <div>
            <p className="eyebrow">OVERVIEW</p>

            <h1>
              Welcome, {profile?.full_name?.split(" ")[0]}
            </h1>

            <p className="muted">
              {isAdmin
                ? "Monitor ratings and team performance."
                : "Submit client ratings and track your performance."}
            </p>
          </div>

          <div style={{
            display: "flex",
            gap: "10px",
            flexWrap: "wrap"
          }}>
            {!isAdmin && (
              <button
                className="secondary-button"
                onClick={openProfileEditor}
              >
                <Pencil size={16} />
                Edit Profile
              </button>
            )}

            <button
              className="secondary-button"
              onClick={loadData}
            >
              <RefreshCw size={16} />
              Refresh
            </button>
          </div>
        </div>

        {error && (
          <div className="error-box">
            {error}
          </div>
        )}

        {notice && (
          <div className="success-box">
            {notice}
          </div>
        )}

        {/* EMPLOYEE PROFILE EDITOR */}
        {showProfileEditor && !isAdmin && (
          <section className="panel">
            <div className="panel-heading">
              <div>
                <h2>Edit your profile</h2>

                <p className="muted">
                  Update your employee details and login username.
                </p>
              </div>

              <Pencil />
            </div>

            <form
              className="employee-form"
              onSubmit={updateEmployeeProfile}
            >
              <label>
                Full name

                <input
                  value={editProfileName}
                  onChange={e => setEditProfileName(e.target.value)}
                  placeholder="Enter your full name"
                  minLength={2}
                  maxLength={100}
                  required
                />
              </label>

              <label>
                Username

                <input
                  value={editUsername}
                  onChange={e => setEditUsername(e.target.value)}
                  placeholder="Enter your username"
                  minLength={3}
                  maxLength={20}
                  pattern="[a-zA-Z0-9_]+"
                  required
                />

                <small className="muted">
                  Your new username will be used for future logins.
                  Only letters, numbers and underscores are allowed.
                </small>
              </label>

              <label>
                Department

                <input
                  value={editDepartment}
                  onChange={e => setEditDepartment(e.target.value)}
                  placeholder="Enter your department"
                  maxLength={100}
                  required
                />
              </label>

              <label>
                Job role

                <input
                  value={editJobRole}
                  onChange={e => setEditJobRole(e.target.value)}
                  placeholder="Enter your job role"
                  maxLength={100}
                  required
                />
              </label>

              <div className="form-actions">
                <button
                  type="submit"
                  className="primary-button"
                  disabled={updatingProfile}
                >
                  {updatingProfile ? (
                    "Saving..."
                  ) : (
                    <>
                      <Save size={16} />
                      Save Changes
                    </>
                  )}
                </button>

                <button
                  type="button"
                  className="secondary-button"
                  onClick={() => setShowProfileEditor(false)}
                  disabled={updatingProfile}
                >
                  <X size={16} />
                  Cancel
                </button>
              </div>
            </form>
          </section>
        )}

        {/* STATISTICS */}
        <section className="stats-grid">
          <Stat
            icon={<ClipboardList />}
            label={
              isAdmin
                ? "All rating records"
                : "Your rating records"
            }
            value={
              isAdmin
                ? ratings.length
                : myRatings.length
            }
          />

          <Stat
            icon={<Award />}
            label="Your leaderboard rank"
            value={myRank ? `#${myRank}` : "."}
          />

          <Stat
            icon={<Star />}
            label="Your total score"
            value={myLeaderboardEntry?.total_score ?? 0}
          />

          {isAdmin && (
            <Stat
              icon={<Users />}
              label="Employees"
              value={employees.length}
            />
          )}
        </section>

        {/* CLIENT RATING FORM */}
        <section className="panel">
          <div className="panel-heading">
            <div>
              <h2>
                {editing ? "Edit rating" : "Add a client rating"}
              </h2>

              <p className="muted">
                Enter the client details and select a score from 1 to 5.
              </p>
            </div>
          </div>

          <form
            className="rating-form"
            onSubmit={saveRating}
          >
            <label>
              Client name

              <input
                value={clientName}
                onChange={e => setClientName(e.target.value)}
                placeholder="Enter client name"
                required
                maxLength={120}
              />
            </label>

            <label>
              Rating

              <select
                value={rating}
                onChange={e => setRating(e.target.value)}
              >
                {[5, 4, 3, 2, 1].map(n => (
                  <option key={n} value={n}>
                    {n} {n === 1 ? "star" : "stars"}
                  </option>
                ))}
              </select>
            </label>

            <label>
              Date

              <input
                type="date"
                value={ratingDate}
                onChange={e => setRatingDate(e.target.value)}
                required
              />
            </label>

            <div className="form-actions">
              <button
                className="primary-button"
                disabled={saving}
              >
                {saving ? (
                  "Saving..."
                ) : (
                  <>
                    <Save size={16} />
                    {editing ? "Update rating" : "Submit rating"}
                  </>
                )}
              </button>

              {editing && (
                <button
                  type="button"
                  className="secondary-button"
                  onClick={resetForm}
                >
                  <X size={16} />
                  Cancel
                </button>
              )}
            </div>
          </form>
        </section>

        {/* ADMIN: CREATE EMPLOYEE */}
        {isAdmin && (
          <section className="panel">
            <div className="panel-heading">
              <div>
                <h2>Create employee account</h2>

                <p className="muted">
                  Create a separate username and password for each team member.
                </p>
              </div>

              <UserPlus />
            </div>

            <form
              className="employee-form"
              onSubmit={createEmployee}
            >
              <label>
                Employee name

                <input
                  value={employeeName}
                  onChange={e => setEmployeeName(e.target.value)}
                  required
                  placeholder="Full name"
                />
              </label>

              <label>
                Username

                <input
                  value={employeeUsername}
                  onChange={e => setEmployeeUsername(e.target.value)}
                  required
                  minLength={3}
                  maxLength={20}
                  pattern="[a-zA-Z0-9_]+"
                  placeholder="e.g. john_smith"
                />
              </label>

              <label>
                Temporary password

                <input
                  type="password"
                  value={employeePassword}
                  onChange={e => setEmployeePassword(e.target.value)}
                  required
                  minLength={8}
                  placeholder="At least 8 characters"
                />
              </label>

              <button
                className="primary-button"
                disabled={creatingEmployee}
              >
                {creatingEmployee ? (
                  "Creating..."
                ) : (
                  <>
                    <Plus size={16} />
                    Create employee
                  </>
                )}
              </button>
            </form>

            {/* EMPLOYEE LIST */}
            <div className="employee-list">
              <strong>Employee accounts</strong>

              {employees.length ? (
                employees.map(employee => (
                  <div
                    className="employee-row"
                    key={employee.id}
                  >
                    <span>
                      <strong>{employee.full_name}</strong>

                      <br />

                      <small className="muted">
                        {employee.username || "No username"}
                        {" · "}
                        {employee.department || "Profile incomplete"}
                        {" · "}
                        {employee.job_role || "Profile incomplete"}
                      </small>
                    </span>

                    <span className="muted">
                      Employee
                    </span>
                  </div>
                ))
              ) : (
                <p className="muted">
                  No employee accounts yet.
                </p>
              )}
            </div>
          </section>
        )}

        {/* LEADERBOARD */}
        <section className="panel">
          <div className="panel-heading">
            <div>
              <h2>Leaderboard</h2>

              <p className="muted">
                Ranked by total rating score, then average rating.
                Click any column heading to sort. Expand an employee
                to view all their ratings.
              </p>
            </div>

            <Award />
          </div>

          {loading ? (
            <p className="muted">
              Loading leaderboard...
            </p>
          ) : (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    {[
                      { key: "rank", label: "Rank" },
                      { key: "employee", label: "Employee" },
                      { key: "department", label: "Department" },
                      { key: "job_role", label: "Job role" },
                      { key: "total_ratings", label: "Total ratings" },
                      {
                        key: "total_5_star_ratings",
                        label: "5-star ratings"
                      }
                    ].map(column => (
                      <th key={column.key}>
                        <button
                          type="button"
                          onClick={() =>
                            handleLeaderboardSort(column.key)
                          }
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: 5,
                            padding: 0,
                            border: "none",
                            background: "transparent",
                            font: "inherit",
                            fontWeight: 700,
                            color: "inherit",
                            cursor: "pointer",
                            whiteSpace: "nowrap"
                          }}
                          title={`Sort by ${column.label}`}
                        >
                          {column.label}

                          {sortConfig.key === column.key ? (
                            sortConfig.direction === "asc" ? (
                              <ChevronUp size={15} />
                            ) : (
                              <ChevronDown size={15} />
                            )
                          ) : (
                            <span
                              style={{
                                fontSize: 11,
                                opacity: 0.35
                              }}
                            >
                              ↕
                            </span>
                          )}
                        </button>
                      </th>
                    ))}
                  </tr>
                </thead>

                <tbody>
                  {sortedLeaderboard.map(row => {
                    const canViewRatings = true;

                    const isExpanded =
                      expandedEmployeeId === row.user_id;

                    const originalRank =
                      originalRanks.get(row.user_id);

                    const employeeRatings = ratings
                      .filter(item => item.user_id === row.user_id)
                      .sort((a, b) =>
                        new Date(b.rating_date) -
                        new Date(a.rating_date)
                      );

                    return (
                      <Fragment key={row.user_id}>
                        <tr
                          className={
                            row.user_id === user?.id
                              ? "highlight-row"
                              : ""
                          }
                        >
                          <td>
                            <span
                              className={`rank-badge rank-${originalRank}`}
                            >
                              {originalRank}
                            </span>
                          </td>

                          {/* DROPDOWN BEFORE EMPLOYEE NAME */}
                          <td>
                            <div
                              style={{
                                display: "flex",
                                alignItems: "center",
                                gap: 8
                              }}
                            >
                              {canViewRatings && (
                                <button
                                  type="button"
                                  className="table-action"
                                  title={
                                    isExpanded
                                      ? "Hide ratings"
                                      : "Show all ratings"
                                  }
                                  aria-label={
                                    isExpanded
                                      ? `Hide ${row.user_name} ratings`
                                      : `Show ${row.user_name} ratings`
                                  }
                                  aria-expanded={isExpanded}
                                  onClick={() =>
                                    setExpandedEmployeeId(
                                      isExpanded ? null : row.user_id
                                    )
                                  }
                                >
                                  {isExpanded ? (
                                    <ChevronUp size={16} />
                                  ) : (
                                    <ChevronDown size={16} />
                                  )}
                                </button>
                              )}

                              <strong>{row.user_name}</strong>

                              {row.user_id === user?.id && (
                                <span className="you-label">
                                  You
                                </span>
                              )}
                            </div>
                          </td>

                          <td>
                            {row.department || "Not provided"}
                          </td>

                          <td>
                            {row.job_role || "Not provided"}
                          </td>

                          <td>
                            {row.total_ratings ?? 0}
                          </td>

                          <td>
                            <strong>
                              {row.total_5_star_ratings ?? 0}
                            </strong>
                          </td>
                        </tr>

                        {/* EXPANDED EMPLOYEE RATINGS */}
                        {isExpanded && canViewRatings && (
                          <tr>
                            <td colSpan={6}>
                              <div
                                style={{
                                  padding: 12,
                                  background: "var(--surface, #f8f9fa)",
                                  borderRadius: 8
                                }}
                              >
                                <h3 style={{ marginTop: 0 }}>
                                  All ratings . {row.user_name}
                                </h3>

                                <p className="muted">
                                  Total records: {employeeRatings.length}
                                </p>

                                {employeeRatings.length > 0 ? (
                                  <div className="table-wrap">
                                    <table>
                                      <thead>
                                        <tr>
                                          <th>Client name</th>
                                          <th>Rating</th>
                                          <th>Date</th>
                                        </tr>
                                      </thead>

                                      <tbody>
                                        {employeeRatings.map(item => (
                                          <tr key={item.id}>
                                            <td>
                                              <strong>
                                                {item.client_name}
                                              </strong>
                                            </td>

                                            <td>
                                              <span className="stars">
                                                {"★".repeat(item.rating)}

                                                <span>
                                                  {"★".repeat(5 - item.rating)}
                                                </span>
                                              </span>

                                              <small>
                                                {" "}({item.rating}/5)
                                              </small>
                                            </td>

                                            <td>
                                              {item.rating_date}
                                            </td>
                                          </tr>
                                        ))}
                                      </tbody>
                                    </table>
                                  </div>
                                ) : (
                                  <p className="muted">
                                    No rating records available.
                                  </p>
                                )}
                              </div>
                            </td>
                          </tr>
                        )}
                      </Fragment>
                    );
                  })}

                  {!sortedLeaderboard.length && (
                    <tr>
                      <td colSpan={6} className="empty-cell">
                        No leaderboard entries yet.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* CLIENT RATING RECORDS */}
        <section className="panel">
          <div className="panel-heading">
            <div>
              <h2>
                {isAdmin
                  ? "All client rating records"
                  : "Your client rating records"}
              </h2>

              <p className="muted">
                {isAdmin
                  ? "View and manage all employee rating records."
                  : "Only the client ratings you entered are displayed here."}
              </p>
            </div>

            <ClipboardList />
          </div>

          {loading ? (
            <p className="muted">
              Loading records...
            </p>
          ) : (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Client</th>

                    {isAdmin && <th>Employee</th>}

                    <th>Rating</th>
                    <th>Date</th>
                    <th>Actions</th>
                  </tr>
                </thead>

                <tbody>
                  {(isAdmin ? ratings : myRatings).map(item => {
                    const canManage =
                      isAdmin || item.user_id === user?.id;

                    return (
                      <tr key={item.id}>
                        <td>
                          <strong>{item.client_name}</strong>
                        </td>

                        {isAdmin && (
                          <td>
                            {item.profiles?.full_name || "Unknown"}
                          </td>
                        )}

                        <td>
                          <span className="stars">
                            {"★".repeat(item.rating)}

                            <span>
                              {"★".repeat(5 - item.rating)}
                            </span>
                          </span>

                          <small>
                            ({item.rating}/5)
                          </small>
                        </td>

                        <td>{item.rating_date}</td>

                        <td>
                          {canManage ? (
                            <div className="row-actions">
                              <button
                                className="table-action"
                                onClick={() => startEdit(item)}
                                title="Edit"
                              >
                                <Pencil size={15} />
                              </button>

                              <button
                                className="table-action danger"
                                onClick={() => deleteRating(item.id)}
                                title="Delete"
                              >
                                <Trash2 size={15} />
                              </button>
                            </div>
                          ) : (
                            <span className="muted">.</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}

                  {!(isAdmin ? ratings : myRatings).length && (
                    <tr>
                      <td
                        colSpan={isAdmin ? 5 : 4}
                        className="empty-cell"
                      >
                        No rating records yet. Add your first rating above.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <p className="footer-note">
          Client Rating & Leaderboard · Secure team workspace
        </p>
      </main>
    </div>
  );
}

// STATISTICS CARD
function Stat({ icon, label, value }) {
  return (
    <div className="stat-card">
      <div className="stat-icon">
        {icon}
      </div>

      <div>
        <span>{label}</span>
        <strong>{value}</strong>
      </div>
    </div>
  );
}
