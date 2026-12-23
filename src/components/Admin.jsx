
import { useEffect, useMemo, useState } from "react";
import { supabase } from "../lib/supabase";
import { useAuth } from "../context/AuthContext";

export default function Admin() {
  const { signOut } = useAuth();

  const [employees, setEmployees] = useState([]);
  const [selectedUserId, setSelectedUserId] = useState("");
  const [employeeSearch, setEmployeeSearch] = useState("");
  const [showResults, setShowResults] = useState(false);

  const [loading, setLoading] = useState(true);
  const [resetting, setResetting] = useState(false);

  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [temporaryPassword, setTemporaryPassword] = useState("");

  useEffect(() => {
    loadEmployees();
  }, []);

  async function loadEmployees() {
    setLoading(true);
    setError("");

    const { data, error } = await supabase
      .from("profiles")
      .select(
        "id, full_name, username, department, job_role, role, created_at"
      )
      .eq("role", "employee")
      .order("full_name", { ascending: true });

    if (error) {
      setError(error.message);
    } else {
      setEmployees(data || []);
    }

    setLoading(false);
  }

  // Filter employees using the search input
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
          value.toLowerCase().includes(search)
        )
    );
  }, [employees, employeeSearch]);

  // Generate a secure temporary password
  function generatePassword() {
    const characters =
      "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%";

    const randomValues = new Uint32Array(16);

    crypto.getRandomValues(randomValues);

    return Array.from(randomValues)
      .map(value => characters[value % characters.length])
      .join("");
  }

  // Select employee from search results
  function selectEmployee(employee) {
    setSelectedUserId(employee.id);

    setEmployeeSearch(
      `${employee.full_name} (${employee.username})`
    );

    setShowResults(false);
    setTemporaryPassword("");
    setError("");
    setNotice("");
  }

  // Reset selected employee password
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
        setError(error.message || "Password reset failed.");
        return;
      }

      if (!data?.success) {
        setError(data?.error || "Password reset failed.");
        return;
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

  // Copy temporary password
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

  // Hide temporary password
  function hidePassword() {
    setTemporaryPassword("");
    setNotice("");
  }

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
            Manage employee accounts and passwords.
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
                    <td
                      style={{
                        padding: 12,
                        borderBottom: "1px solid #eee"
                      }}
                    >
                      {employee.full_name || "-"}
                    </td>

                    <td
                      style={{
                        padding: 12,
                        borderBottom: "1px solid #eee"
                      }}
                    >
                      {employee.username || "-"}
                    </td>

                    <td
                      style={{
                        padding: 12,
                        borderBottom: "1px solid #eee"
                      }}
                    >
                      {employee.department || "-"}
                    </td>

                    <td
                      style={{
                        padding: 12,
                        borderBottom: "1px solid #eee"
                      }}
                    >
                      {employee.job_role || "-"}
                    </td>

                    <td
                      style={{
                        padding: 12,
                        borderBottom: "1px solid #eee"
                      }}
                    >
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

      {/* RESET EMPLOYEE PASSWORD */}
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

        {/* SEARCH BAR */}
        <label
          htmlFor="employee-search"
          style={{
            display: "block",
            marginBottom: 8
          }}
        >
          Search and Select Employee
        </label>

        <div
          style={{
            maxWidth: 450,
            position: "relative"
          }}
        >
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
          {showResults && employeeSearch.trim() && !loading && (
            <div
              style={{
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
              }}
            >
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
                      event.currentTarget.style.background = "#f4f6fa";
                    }}
                    onMouseLeave={event => {
                      event.currentTarget.style.background = "#fff";
                    }}
                  >
                    <strong style={{ display: "block" }}>
                      {employee.full_name}
                    </strong>

                    <span
                      style={{
                        display: "block",
                        fontSize: 12,
                        color: "#7b8496",
                        marginTop: 4
                      }}
                    >
                      {employee.username}
                      {" · "}
                      {employee.department || "No department"}
                      {" · "}
                      {employee.job_role || "No job role"}
                    </span>
                  </button>
                ))
              ) : (
                <p
                  style={{
                    padding: 14,
                    margin: 0,
                    color: "#777",
                    fontSize: 13
                  }}
                >
                  No employees found.
                </p>
              )}
            </div>
          )}
        </div>

        {/* SELECTED EMPLOYEE */}
        {selectedUserId && (
          <div
            style={{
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
            }}
          >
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
          <div
            style={{
              marginTop: 20,
              padding: 18,
              border: "1px solid #ddd",
              borderRadius: 10,
              maxWidth: 500
            }}
          >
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

            <div
              style={{
                display: "flex",
                gap: 10,
                flexWrap: "wrap"
              }}
            >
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

            <p
              style={{
                color: "#777",
                fontSize: 13,
                marginBottom: 0,
                marginTop: 14
              }}
            >
              Give this password securely to the employee.
              It will not be saved or available to view again
              after you hide it or leave this page.
            </p>
          </div>
        )}
      </section>
    </main>
  );
}
