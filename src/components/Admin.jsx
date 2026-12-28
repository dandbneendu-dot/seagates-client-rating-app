
import { Fragment, useEffect, useMemo, useState } from "react";
import { supabase } from "../lib/supabase";
import { useAuth } from "../context/AuthContext";

export default function Admin() {
  const { signOut } = useAuth();

  const [activeTab, setActiveTab] = useState("leaderboard");

  const [employees, setEmployees] = useState([]);
  const [leaderboard, setLeaderboard] = useState([]);
  const [reviews, setReviews] = useState([]);

  const [selectedUserId, setSelectedUserId] = useState("");
  const [employeeSearch, setEmployeeSearch] = useState("");
  const [showResults, setShowResults] = useState(false);
  const [expandedEmployeeId, setExpandedEmployeeId] = useState(null);

  const [loading, setLoading] = useState(true);
  const [leaderboardLoading, setLeaderboardLoading] = useState(true);
  const [resetting, setResetting] = useState(false);
  const [updatingReviewId, setUpdatingReviewId] = useState(null);
  const [pendingSearchInput, setPendingSearchInput] = useState("");
  const [pendingSearchQuery, setPendingSearchQuery] = useState("");

  const [error, setError] = useState("");
  const [leaderboardError, setLeaderboardError] = useState("");
  const [notice, setNotice] = useState("");
  const [temporaryPassword, setTemporaryPassword] = useState("");

  const employeeById = useMemo(() => {
    const map = new Map();
    for (const emp of employees) {
      map.set(emp.id, emp);
    }
    return map;
  }, [employees]);

  const allPendingReviews = useMemo(
    () => reviews.filter(review => review.is_approved !== true),
    [reviews]
  );

  const filteredPendingReviews = useMemo(() => {
    const query = pendingSearchQuery.trim().toLowerCase();
    if (!query) return allPendingReviews;

    return allPendingReviews.filter(review => {
      const emp = employeeById.get(review.user_id);
      const clientName = (review.client_name || "").toLowerCase();
      const empName = (emp?.full_name || "").toLowerCase();
      const empUsername = (emp?.username || "").toLowerCase();
      const ratingDate = (review.rating_date || "").toLowerCase();

      return (
        clientName.includes(query) ||
        empName.includes(query) ||
        empUsername.includes(query) ||
        ratingDate.includes(query)
      );
    });
  }, [allPendingReviews, pendingSearchQuery, employeeById]);

  useEffect(() => {
    loadEmployees();
    loadLeaderboard();
  }, []);

  // ==========================================
  // LOAD EMPLOYEES
  // ==========================================

  async function loadEmployees() {
    setLoading(true);
    setError("");

    try {
      const { data, error } = await supabase
        .from("profiles")
        .select(
          "id, full_name, username, department, job_role, role, created_at"
        )
        .eq("role", "employee")
        .order("full_name", { ascending: true });

      if (error) throw error;

      setEmployees(data || []);
    } catch (err) {
      setError(err.message || "Unable to load employee accounts.");
    } finally {
      setLoading(false);
    }
  }

  // ==========================================
  // LOAD LEADERBOARD AND REVIEWS
  // ==========================================

  async function loadLeaderboard() {
    setLeaderboardLoading(true);
    setLeaderboardError("");

    try {
      const [leaderboardResult, reviewsResult] = await Promise.all([
        supabase.rpc("get_leaderboard"),

        supabase
          .from("ratings")
          .select(
            "id, client_name, user_id, rating, rating_date, created_at, is_approved"
          )
          .order("rating_date", { ascending: false })
      ]);

      if (leaderboardResult.error) {
        throw leaderboardResult.error;
      }

      if (reviewsResult.error) {
        throw reviewsResult.error;
      }

      setLeaderboard(leaderboardResult.data || []);
      setReviews(reviewsResult.data || []);
    } catch (err) {
      setLeaderboardError(
        err.message || "Could not load leaderboard and reviews."
      );
    } finally {
      setLeaderboardLoading(false);
    }
  }

  // ==========================================
  // EMPLOYEE SEARCH
  // ==========================================

  const filteredEmployees = useMemo(() => {
    const search = employeeSearch.trim().toLowerCase();

    if (!search) return employees;

    return employees.filter(employee =>
      [
        employee.full_name,
        employee.username,
        employee.department,
        employee.job_role
      ]
        .filter(Boolean)
        .some(value =>
          String(value).toLowerCase().includes(search)
        )
    );
  }, [employees, employeeSearch]);

  // ==========================================
  // EMPLOYEE REVIEWS
  // ==========================================

  function getEmployeeReviews(userId) {
    return reviews.filter(review => review.user_id === userId);
  }

  function formatDate(dateValue) {
    if (!dateValue) return "-";

    const date = new Date(dateValue);

    if (Number.isNaN(date.getTime())) return "-";

    return date.toLocaleDateString();
  }

  // ==========================================
  // APPROVE OR REVOKE REVIEW
  // ==========================================

  async function approveReview(reviewId, approved) {
    setLeaderboardError("");
    setUpdatingReviewId(reviewId);

    try {
      const { error } = await supabase
        .from("ratings")
        .update({
          is_approved: approved
        })
        .eq("id", reviewId);

      if (error) throw error;

      setReviews(currentReviews =>
        currentReviews.map(review =>
          review.id === reviewId
            ? { ...review, is_approved: approved }
            : review
        )
      );

      const { data, error: refreshError } =
        await supabase.rpc("get_leaderboard");

      if (refreshError) throw refreshError;

      setLeaderboard(data || []);

      setNotice(
        approved
          ? "Client review approved successfully."
          : "Client review approval revoked."
      );
    } catch (err) {
      setLeaderboardError(
        err.message || "Could not update review approval."
      );

      await loadLeaderboard();
    } finally {
      setUpdatingReviewId(null);
    }
  }

  // ==========================================
  // GENERATE TEMPORARY PASSWORD
  // ==========================================

  function generatePassword() {
    const characters =
      "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%";

    const randomValues = new Uint32Array(16);

    crypto.getRandomValues(randomValues);

    return Array.from(randomValues)
      .map(value => characters[value % characters.length])
      .join("");
  }

  // ==========================================
  // SELECT EMPLOYEE
  // ==========================================

  function selectEmployee(employee) {
    setSelectedUserId(employee.id);

    setEmployeeSearch(
      `${employee.full_name} (${employee.username || "No username"})`
    );

    setShowResults(false);
    setTemporaryPassword("");
    setError("");
    setNotice("");
  }

  // ==========================================
  // RESET EMPLOYEE PASSWORD
  // ==========================================

  async function resetPassword() {
    if (!selectedUserId) {
      setError("Please select an employee.");
      return;
    }

    setError("");
    setNotice("");
    setTemporaryPassword("");
    setResetting(true);

    const newPassword = generatePassword();

    try {
      const { data, error } = await supabase.functions.invoke(
        "admin-reset-employee-password",
        {
          body: {
            userId: selectedUserId,
            newPassword
          }
        }
      );

      if (error) {
        let message = error.message;

        try {
          const details = await error.context?.json();

          if (details?.error) {
            message = details.error;
          }
        } catch {
          // Keep original error.
        }

        throw new Error(message);
      }

      if (!data?.success) {
        throw new Error(
          data?.error || "Password reset failed."
        );
      }

      setTemporaryPassword(newPassword);

      setNotice(
        "Password reset successfully. Copy the temporary password now."
      );
    } catch (err) {
      setError(err.message || "An unexpected error occurred.");
    } finally {
      setResetting(false);
    }
  }

  // ==========================================
  // COPY PASSWORD
  // ==========================================

  async function copyPassword() {
    try {
      await navigator.clipboard.writeText(temporaryPassword);

      setNotice("Temporary password copied successfully.");
      setError("");
    } catch {
      setError(
        "Could not copy the password. Please select and copy it manually."
      );
    }
  }

  // ==========================================
  // HIDE PASSWORD
  // ==========================================

  function hidePassword() {
    setTemporaryPassword("");
    setNotice("");
  }

  // ==========================================
  // MAIN ADMIN DASHBOARD
  // ==========================================

  return (
    <main
      style={{
        maxWidth: 1100,
        margin: "0 auto",
        padding: "30px 20px"
      }}
    >
      {/* HEADER */}

      <header
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          gap: 16,
          flexWrap: "wrap",
          marginBottom: 30
        }}
      >
        <div>
          <h1 style={{ margin: 0 }}>
            Admin Dashboard
          </h1>

          <p style={{ color: "#777", marginTop: 8 }}>
            Manage employee performance and account settings.
          </p>
        </div>

        <div
          style={{
            display: "flex",
            gap: 10,
            flexWrap: "wrap"
          }}
        >
          <button
            type="button"
            className="secondary-button"
            onClick={() => {
              window.location.href = "/";
            }}
          >
            Main Dashboard
          </button>

          <button
            type="button"
            className="secondary-button"
            onClick={signOut}
          >
            Sign Out
          </button>
        </div>
      </header>

      {/* =====================================
          ADMIN TABS
      ===================================== */}

      <div
        style={{
          display: "flex",
          gap: 10,
          flexWrap: "wrap",
          borderBottom: "1px solid #e5e8ef",
          marginBottom: 25
        }}
      >
        <button
          type="button"
          onClick={() => setActiveTab("leaderboard")}
          style={{
            padding: "13px 20px",
            border: "none",
            borderBottom:
              activeTab === "leaderboard"
                ? "3px solid #365bd4"
                : "3px solid transparent",
            background:
              activeTab === "leaderboard"
                ? "#f0f3ff"
                : "transparent",
            color:
              activeTab === "leaderboard"
                ? "#365bd4"
                : "#667085",
            fontWeight: 700,
            cursor: "pointer",
            borderRadius: "8px 8px 0 0"
          }}
        >
           Leaderboard & Reviews
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("pending")}
          style={{
            padding: "13px 20px",
            border: "none",
            borderBottom:
              activeTab === "pending"
                ? "3px solid #365bd4"
                : "3px solid transparent",
            background:
              activeTab === "pending"
                ? "#f0f3ff"
                : "transparent",
            color:
              activeTab === "pending"
                ? "#365bd4"
                : "#667085",
            fontWeight: 700,
            cursor: "pointer",
            borderRadius: "8px 8px 0 0"
          }}
        >
           Pending Reviews ({allPendingReviews.length})
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("password")}
          style={{
            padding: "13px 20px",
            border: "none",
            borderBottom:
              activeTab === "password"
                ? "3px solid #365bd4"
                : "3px solid transparent",
            background:
              activeTab === "password"
                ? "#f0f3ff"
                : "transparent",
            color:
              activeTab === "password"
                ? "#365bd4"
                : "#667085",
            fontWeight: 700,
            cursor: "pointer",
            borderRadius: "8px 8px 0 0"
          }}
        >
           Password Reset
        </button>
      </div>

      {/* =====================================
          TAB 1: LEADERBOARD & REVIEWS
      ===================================== */}

      {activeTab === "leaderboard" && (
        <section
          className="card"
          style={{
            padding: 24,
            marginBottom: 25
          }}
        >
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              gap: 12,
              flexWrap: "wrap",
              marginBottom: 10
            }}
          >
            <div>
              <h2 style={{ marginTop: 0, marginBottom: 6 }}>
                Employee Leaderboard
              </h2>

              <p style={{ color: "#777", margin: 0 }}>
                Select an employee to view and approve their client reviews.
              </p>
            </div>

            <button
              type="button"
              className="secondary-button"
              onClick={loadLeaderboard}
              disabled={leaderboardLoading}
            >
              {leaderboardLoading
                ? "Refreshing..."
                : "Refresh Leaderboard"}
            </button>
          </div>

          {leaderboardError && (
            <p
              className="error-box"
              role="alert"
              style={{ marginTop: 16 }}
            >
              {leaderboardError}
            </p>
          )}

          {leaderboardLoading ? (
            <p style={{ marginTop: 20 }}>
              Loading leaderboard...
            </p>
          ) : leaderboard.length === 0 ? (
            <p style={{ marginTop: 20, color: "#777" }}>
              No leaderboard records are available yet.
            </p>
          ) : (
            <div
              style={{
                overflowX: "auto",
                marginTop: 20
              }}
            >
              <table
                style={{
                  width: "100%",
                  borderCollapse: "collapse",
                  textAlign: "left"
                }}
              >
                <thead>
                  <tr>
                    {[
                      "Rank",
                      "Employee",
                      "Department",
                      "Job Role",
                      "Total Ratings",
                      "5-Star Ratings",
                      "Reviews"
                    ].map(heading => (
                      <th
                        key={heading}
                        style={{
                          padding: 12,
                          borderBottom: "1px solid #ddd",
                          whiteSpace: "nowrap"
                        }}
                      >
                        {heading}
                      </th>
                    ))}
                  </tr>
                </thead>

                <tbody>
                  {leaderboard.map((employee, index) => {
                    const employeeReviews = getEmployeeReviews(
                      employee.user_id
                    );

                    const approvedCount = employeeReviews.filter(
                      review => review.is_approved === true
                    ).length;

                    const pendingCount = employeeReviews.filter(
                      review => review.is_approved !== true
                    ).length;

                    const isExpanded =
                      expandedEmployeeId === employee.user_id;

                    return (
                      <Fragment key={employee.user_id}>
                        <tr
                          onClick={() =>
                            setExpandedEmployeeId(
                              isExpanded ? null : employee.user_id
                            )
                          }
                          style={{
                            cursor: "pointer",
                            background: isExpanded ? "#f4f6fa" : "#fff"
                          }}
                        >
                          <td style={{
                            padding: 12,
                            borderBottom: "1px solid #eee",
                            fontWeight: 700,
                            whiteSpace: "nowrap"
                          }}>
                            {index === 0
                              ? " 1"
                              : index === 1
                              ? " 2"
                              : index === 2
                              ? " 3"
                              : index + 1}
                          </td>

                          <td style={{
                            padding: 12,
                            borderBottom: "1px solid #eee",
                            fontWeight: 600
                          }}>
                            {employee.user_name || "-"}
                          </td>

                          <td style={{
                            padding: 12,
                            borderBottom: "1px solid #eee"
                          }}>
                            {employee.department || "-"}
                          </td>

                          <td style={{
                            padding: 12,
                            borderBottom: "1px solid #eee"
                          }}>
                            {employee.job_role || "-"}
                          </td>

                          <td style={{
                            padding: 12,
                            borderBottom: "1px solid #eee",
                            textAlign: "center"
                          }}>
                            {employee.total_ratings ?? 0}
                          </td>

                          <td style={{
                            padding: 12,
                            borderBottom: "1px solid #eee",
                            textAlign: "center",
                            fontWeight: 700
                          }}>
                            {employee.total_5_star_ratings ?? 0}
                          </td>

                          <td style={{
                            padding: 12,
                            borderBottom: "1px solid #eee",
                            whiteSpace: "nowrap"
                          }}>
                            <span style={{
                              color: "#365bd4",
                              fontWeight: 600
                            }}>
                              {isExpanded
                                ? "Hide reviews ▲"
                                : "View reviews ▼"}
                            </span>

                            <div style={{
                              fontSize: 11,
                              color: "#777",
                              marginTop: 4
                            }}>
                              {approvedCount} approved
                              {" · "}
                              {pendingCount} pending
                            </div>
                          </td>
                        </tr>

                        {/* EXPANDED REVIEWS */}

                        {isExpanded && (
                          <tr>
                            <td
                              colSpan={7}
                              style={{
                                padding: 18,
                                background: "#f8f9fc",
                                borderBottom: "1px solid #ddd"
                              }}
                            >
                              <h3 style={{ marginTop: 0 }}>
                                Client Reviews. {employee.user_name}
                              </h3>

                              <p style={{
                                color: "#777",
                                fontSize: 13,
                                marginTop: -5
                              }}>
                                Only approved reviews count towards the
                                employee leaderboard.
                              </p>

                              {employeeReviews.length === 0 ? (
                                <p style={{ color: "#777" }}>
                                  No client reviews have been entered
                                  for this employee yet.
                                </p>
                              ) : (
                                <div style={{
                                  display: "grid",
                                  gap: 12
                                }}>
                                  {employeeReviews.map(review => {
                                    const rating = Math.max(
                                      0,
                                      Math.min(
                                        5,
                                        Number(review.rating) || 0
                                      )
                                    );

                                    const isUpdating =
                                      updatingReviewId === review.id;

                                    return (
                                      <div
                                        key={review.id}
                                        style={{
                                          padding: 15,
                                          background: "#fff",
                                          border: "1px solid #e5e8ef",
                                          borderRadius: 9
                                        }}
                                      >
                                        <div style={{
                                          display: "flex",
                                          justifyContent: "space-between",
                                          alignItems: "center",
                                          gap: 12,
                                          flexWrap: "wrap"
                                        }}>
                                          <strong>
                                            {review.client_name ||
                                              "Unnamed Client"}
                                          </strong>

                                          <span style={{
                                            color: "#e6a400",
                                            fontSize: 18,
                                            letterSpacing: 2
                                          }}>
                                            {"★".repeat(rating)}
                                            {"☆".repeat(5 - rating)}
                                          </span>
                                        </div>

                                        <div style={{
                                          display: "flex",
                                          justifyContent: "space-between",
                                          alignItems: "center",
                                          gap: 10,
                                          flexWrap: "wrap",
                                          marginTop: 8,
                                          color: "#777",
                                          fontSize: 13
                                        }}>
                                          <span>
                                            Rating: {rating}/5
                                          </span>

                                          <span>
                                            Date: {formatDate(
                                              review.rating_date ||
                                              review.created_at
                                            )}
                                          </span>
                                        </div>

                                        <div style={{
                                          marginTop: 14,
                                          paddingTop: 12,
                                          borderTop: "1px solid #eee",
                                          display: "flex",
                                          justifyContent: "space-between",
                                          alignItems: "center",
                                          gap: 12,
                                          flexWrap: "wrap"
                                        }}>
                                          <span style={{
                                            fontSize: 13,
                                            fontWeight: 700,
                                            color: review.is_approved
                                              ? "#247443"
                                              : "#b7791f"
                                          }}>
                                            {review.is_approved
                                              ? "✓ Approved"
                                              : "⏳ Pending Approval"}
                                          </span>

                                          <button
                                            type="button"
                                            className={
                                              review.is_approved
                                                ? "secondary-button"
                                                : "primary-button"
                                            }
                                            disabled={isUpdating}
                                            onClick={event => {
                                              event.stopPropagation();

                                              approveReview(
                                                review.id,
                                                !review.is_approved
                                              );
                                            }}
                                          >
                                            {isUpdating
                                              ? "Updating..."
                                              : review.is_approved
                                              ? "Revoke Approval"
                                              : "Approve Review"}
                                          </button>
                                        </div>
                                      </div>
                                    );
                                  })}
                                </div>
                              )}
                            </td>
                          </tr>
                        )}
                      </Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {/* =====================================
          TAB 2: PENDING REVIEWS
      ===================================== */}

      {activeTab === "pending" && (
        <section className="card" style={{ padding: 24, marginBottom: 24 }}>
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              gap: 12,
              flexWrap: "wrap",
              marginBottom: 16
            }}
          >
            <div>
              <h2 style={{ margin: 0 }}>Pending Reviews</h2>
              <p style={{ margin: "4px 0 0", color: "#667085", fontSize: 14 }}>
                {allPendingReviews.length} review
                {allPendingReviews.length === 1 ? "" : "s"} awaiting approval
              </p>
            </div>

            <button
              type="button"
              className="secondary-button"
              onClick={loadLeaderboard}
              disabled={leaderboardLoading}
            >
              {leaderboardLoading ? "Refreshing..." : "Refresh"}
            </button>
          </div>

          <form
            onSubmit={event => {
              event.preventDefault();
              setPendingSearchQuery(pendingSearchInput);
            }}
            style={{
              display: "flex",
              gap: 10,
              flexWrap: "wrap",
              marginBottom: 20
            }}
          >
            <input
              type="text"
              value={pendingSearchInput}
              onChange={event => setPendingSearchInput(event.target.value)}
              placeholder="Search by client name, employee, or date..."
              style={{ flex: "1 1 260px" }}
            />
            <button type="submit" className="primary-button">
              Search
            </button>
            {(pendingSearchInput || pendingSearchQuery) && (
              <button
                type="button"
                className="secondary-button"
                onClick={() => {
                  setPendingSearchInput("");
                  setPendingSearchQuery("");
                }}
              >
                Clear
              </button>
            )}
          </form>

          {leaderboardError && (
            <p style={{ color: "#b42318", marginBottom: 12 }}>
              {leaderboardError}
            </p>
          )}

          {leaderboardLoading ? (
            <p style={{ color: "#667085" }}>Loading pending reviews...</p>
          ) : filteredPendingReviews.length === 0 ? (
            <p style={{ color: "#667085" }}>
              {pendingSearchQuery.trim()
                ? "No pending reviews match your search."
                : "No pending reviews right now."}
            </p>
          ) : (
            <div style={{ display: "grid", gap: 12 }}>
              {filteredPendingReviews.map(review => {
                const emp = employeeById.get(review.user_id);
                const isUpdating = updatingReviewId === review.id;

                return (
                  <div
                    key={review.id}
                    style={{
                      border: "1px solid #e4e7ec",
                      borderRadius: 10,
                      padding: 16,
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      gap: 16,
                      flexWrap: "wrap",
                      background: "#fff"
                    }}
                  >
                    <div>
                      <div style={{ fontWeight: 700, fontSize: 15 }}>
                        {review.client_name || "Unnamed Client"}
                      </div>
                      <div
                        style={{
                          fontSize: 13,
                          color: "#667085",
                          marginTop: 4
                        }}
                      >
                        Employee:{" "}
                        <strong>
                          {emp?.full_name || emp?.username || review.user_id}
                        </strong>{" "}
                        • Rating: <strong>{review.rating} ★</strong> • Date:{" "}
                        {review.rating_date || "N/A"}
                      </div>
                    </div>

                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 12
                      }}
                    >
                      <span
                        style={{
                          fontSize: 13,
                          fontWeight: 700,
                          color: "#b7791f"
                        }}
                      >
                        ⏳ Pending Approval
                      </span>
                      <button
                        type="button"
                        className="primary-button"
                        disabled={isUpdating}
                        onClick={() => approveReview(review.id, true)}
                      >
                        {isUpdating ? "Updating..." : "Approve Review"}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* =====================================
          TAB 3: PASSWORD RESET
      ===================================== */}

      {activeTab === "password" && (
        <>
          {/* EMPLOYEE ACCOUNTS */}

          <section
            className="card"
            style={{
              padding: 24,
              marginBottom: 25
            }}
          >
            <h2 style={{ marginTop: 0 }}>
              Employee Accounts
            </h2>

            <p style={{ color: "#777" }}>
              Existing passwords are protected and cannot be viewed.
              You can reset an employee's password and receive a new
              temporary password.
            </p>

            {loading ? (
              <p>Loading employee accounts...</p>
            ) : employees.length === 0 ? (
              <p>No employee accounts found.</p>
            ) : (
              <div style={{ overflowX: "auto" }}>
                <table style={{
                  width: "100%",
                  borderCollapse: "collapse",
                  textAlign: "left"
                }}>
                  <thead>
                    <tr>
                      {[
                        "Employee",
                        "Username",
                        "Department",
                        "Job Role",
                        "Password"
                      ].map(heading => (
                        <th
                          key={heading}
                          style={{
                            padding: 12,
                            borderBottom: "1px solid #ddd",
                            whiteSpace: "nowrap"
                          }}
                        >
                          {heading}
                        </th>
                      ))}
                    </tr>
                  </thead>

                  <tbody>
                    {employees.map(employee => (
                      <tr key={employee.id}>
                        <td style={{
                          padding: 12,
                          borderBottom: "1px solid #eee"
                        }}>
                          {employee.full_name || "-"}
                        </td>

                        <td style={{
                          padding: 12,
                          borderBottom: "1px solid #eee"
                        }}>
                          {employee.username || "-"}
                        </td>

                        <td style={{
                          padding: 12,
                          borderBottom: "1px solid #eee"
                        }}>
                          {employee.department || "-"}
                        </td>

                        <td style={{
                          padding: 12,
                          borderBottom: "1px solid #eee"
                        }}>
                          {employee.job_role || "-"}
                        </td>

                        <td style={{
                          padding: 12,
                          borderBottom: "1px solid #eee"
                        }}>
                          ••••••••
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            <button
              type="button"
              className="secondary-button"
              onClick={loadEmployees}
              disabled={loading}
              style={{ marginTop: 18 }}
            >
              {loading ? "Refreshing..." : "Refresh Employee List"}
            </button>
          </section>

          {/* RESET PASSWORD */}

          <section
            className="card"
            style={{ padding: 24 }}
          >
            <h2 style={{ marginTop: 0 }}>
              Reset Employee Password
            </h2>

            <p style={{ color: "#777" }}>
              Search for an employee and select their account
              to generate a new temporary password.
            </p>

            <label
              htmlFor="employee-search"
              style={{
                display: "block",
                marginBottom: 8
              }}
            >
              Search and Select Employee
            </label>

            <div style={{
              maxWidth: 450,
              position: "relative"
            }}>
              <input
                id="employee-search"
                type="search"
                placeholder="Search employee name, username, department..."
                value={employeeSearch}
                disabled={loading}
                autoComplete="off"
                onFocus={() => {
                  if (!selectedUserId) {
                    setShowResults(true);
                  }
                }}
                onChange={event => {
                  setEmployeeSearch(event.target.value);
                  setSelectedUserId("");
                  setTemporaryPassword("");
                  setError("");
                  setNotice("");
                  setShowResults(true);
                }}
                style={{
                  width: "100%",
                  padding: 12,
                  marginBottom: 8,
                  boxSizing: "border-box"
                }}
              />

              {/* SEARCH RESULTS */}

              {showResults &&
                employeeSearch.trim() &&
                !loading && (
                  <div style={{
                    position: "absolute",
                    top: "100%",
                    left: 0,
                    right: 0,
                    zIndex: 10,
                    background: "#fff",
                    border: "1px solid #dfe4ed",
                    borderRadius: 10,
                    boxShadow: "0 8px 24px rgba(0,0,0,0.10)",
                    maxHeight: 240,
                    overflowY: "auto"
                  }}>
                    {filteredEmployees.length > 0 ? (
                      filteredEmployees.map(employee => (
                        <button
                          key={employee.id}
                          type="button"
                          onClick={() => selectEmployee(employee)}
                          style={{
                            display: "block",
                            width: "100%",
                            padding: "13px 15px",
                            textAlign: "left",
                            background: "#fff",
                            border: "none",
                            borderBottom: "1px solid #edf0f4",
                            cursor: "pointer",
                            color: "#172033"
                          }}
                          onMouseEnter={event => {
                            event.currentTarget.style.background =
                              "#f4f6fa";
                          }}
                          onMouseLeave={event => {
                            event.currentTarget.style.background = "#fff";
                          }}
                        >
                          <strong style={{ display: "block" }}>
                            {employee.full_name}
                          </strong>

                          <span style={{
                            display: "block",
                            fontSize: 12,
                            color: "#7b8496",
                            marginTop: 4
                          }}>
                            {employee.username || "No username"}
                            {" · "}
                            {employee.department || "No department"}
                            {" · "}
                            {employee.job_role || "No job role"}
                          </span>
                        </button>
                      ))
                    ) : (
                      <p style={{
                        padding: 14,
                        margin: 0,
                        color: "#777",
                        fontSize: 13
                      }}>
                        No employees found.
                      </p>
                    )}
                  </div>
                )}
            </div>

            {/* SELECTED EMPLOYEE */}

            {selectedUserId && (
              <div style={{
                maxWidth: 450,
                padding: 12,
                marginTop: 12,
                marginBottom: 18,
                borderRadius: 9,
                background: "#edf9f1",
                border: "1px solid #cfeeda",
                color: "#247443",
                fontSize: 13,
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                gap: 10
              }}>
                <span>
                  ✓ Employee selected successfully.
                </span>

                <button
                  type="button"
                  onClick={() => {
                    setSelectedUserId("");
                    setEmployeeSearch("");
                    setTemporaryPassword("");
                    setNotice("");
                    setError("");
                    setShowResults(true);
                  }}
                  style={{
                    border: "none",
                    background: "transparent",
                    color: "#247443",
                    fontWeight: 700,
                    cursor: "pointer"
                  }}
                >
                  Change
                </button>
              </div>
            )}

            {/* RESET BUTTON */}

            <div style={{ marginTop: 18 }}>
              <button
                type="button"
                className="primary-button"
                onClick={resetPassword}
                disabled={resetting || !selectedUserId}
              >
                {resetting
                  ? "Resetting Password..."
                  : "Generate Temporary Password"}
              </button>
            </div>

            {/* ERROR */}

            {error && (
              <p
                className="error-box"
                role="alert"
                style={{ marginTop: 16 }}
              >
                {error}
              </p>
            )}

            {/* SUCCESS */}

            {notice && (
              <p
                className="success-box"
                role="status"
                style={{ marginTop: 16 }}
              >
                {notice}
              </p>
            )}

            {/* GENERATED PASSWORD */}

            {temporaryPassword && (
              <div style={{
                marginTop: 20,
                padding: 18,
                border: "1px solid #ddd",
                borderRadius: 10,
                maxWidth: 500
              }}>
                <h3 style={{ marginTop: 0 }}>
                  New Temporary Password
                </h3>

                <input
                  type="text"
                  readOnly
                  value={temporaryPassword}
                  style={{
                    width: "100%",
                    boxSizing: "border-box",
                    padding: 12,
                    marginBottom: 12
                  }}
                />

                <div style={{
                  display: "flex",
                  gap: 10,
                  flexWrap: "wrap"
                }}>
                  <button
                    type="button"
                    className="primary-button"
                    onClick={copyPassword}
                  >
                    Copy Password
                  </button>

                  <button
                    type="button"
                    className="secondary-button"
                    onClick={hidePassword}
                  >
                    Hide Password
                  </button>
                </div>

                <p style={{
                  color: "#777",
                  fontSize: 13,
                  marginBottom: 0,
                  marginTop: 14
                }}>
                  Give this password securely to the employee.
                  It will not be saved or available to view again
                  after you hide it or leave this page.
                </p>
              </div>
            )}
          </section>
        </>
      )}
    </main>
  );
}
