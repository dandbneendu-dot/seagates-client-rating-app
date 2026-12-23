
import { useEffect, useState } from "react";
import { supabase } from "../lib/supabase";
import { useAuth } from "../context/AuthContext";

export default function Admin() {
  const { signOut } = useAuth();

  const [employees, setEmployees] = useState([]);
  const [selectedUserId, setSelectedUserId] = useState("");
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
      .select("id, full_name, username, department, job_role, role, created_at")
      .eq("role", "employee")
      .order("full_name", { ascending: true });

    if (error) {
      setError(error.message);
    } else {
      setEmployees(data || []);
    }

    setLoading(false);
  }

  function generatePassword() {
    const characters =
      "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%";

    const randomValues = new Uint32Array(16);
    crypto.getRandomValues(randomValues);

    return Array.from(randomValues)
      .map(value => characters[value % characters.length])
      .join("");
  }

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

    const { data, error } = await supabase.functions.invoke(
      "admin-reset-employee-password",
      {
        body: {
          userId: selectedUserId,
          newPassword
        }
      }
    );

    setResetting(false);

    if (error) {
      setError(error.message || "Password reset failed.");
      return;
    }

    if (!data?.success) {
      setError(data?.error || "Password reset failed.");
      return;
    }

    setTemporaryPassword(newPassword);
    setNotice("Password reset successfully. Copy the temporary password now.");
  }

  async function copyPassword() {
    try {
      await navigator.clipboard.writeText(temporaryPassword);
      setNotice("Temporary password copied successfully.");
    } catch {
      setError("Could not copy the password. Please select and copy it manually.");
    }
  }

  function hidePassword() {
    setTemporaryPassword("");
    setNotice("");
  }

  return (
    <main style={{ maxWidth: 1100, margin: "0 auto", padding: "30px 20px" }}>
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
          <h1 style={{ margin: 0 }}>Admin Dashboard</h1>
          <p style={{ color: "#777", marginTop: 8 }}>
            Manage employee accounts and passwords.
          </p>
        </div>

        <div style={{ display: "flex", gap: 10 }}>
          <button type="button" onClick={() => window.location.href = "/"}>
            Main Dashboard
          </button>

          <button type="button" onClick={signOut}>
            Sign Out
          </button>
        </div>
      </header>

      <section className="card" style={{ padding: 24, marginBottom: 25 }}>
        <h2 style={{ marginTop: 0 }}>Employee Accounts</h2>
        <p style={{ color: "#777" }}>
          Existing passwords are protected and cannot be viewed. You can reset
          an employee's password and receive a new temporary password.
        </p>

        {loading ? (
          <p>Loading employee accounts...</p>
        ) : error && employees.length === 0 ? (
          <p style={{ color: "#dc2626" }}>{error}</p>
        ) : employees.length === 0 ? (
          <p>No employee accounts found.</p>
        ) : (
          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", textAlign: "left" }}>
              <thead>
                <tr>
                  {["Employee", "Username", "Department", "Job Role", "Password"].map(
                    heading => (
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
                    )
                  )}
                </tr>
              </thead>

              <tbody>
                {employees.map(employee => (
                  <tr key={employee.id}>
                    <td style={{ padding: 12, borderBottom: "1px solid #eee" }}>
                      {employee.full_name || "-"}
                    </td>
                    <td style={{ padding: 12, borderBottom: "1px solid #eee" }}>
                      {employee.username || "-"}
                    </td>
                    <td style={{ padding: 12, borderBottom: "1px solid #eee" }}>
                      {employee.department || "-"}
                    </td>
                    <td style={{ padding: 12, borderBottom: "1px solid #eee" }}>
                      {employee.job_role || "-"}
                    </td>
                    <td style={{ padding: 12, borderBottom: "1px solid #eee" }}>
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
          onClick={loadEmployees}
          disabled={loading}
          style={{ marginTop: 18 }}
        >
          Refresh Employee List
        </button>
      </section>

      <section className="card" style={{ padding: 24 }}>
        <h2 style={{ marginTop: 0 }}>Reset Employee Password</h2>

        <label
          htmlFor="employee-select"
          style={{ display: "block", marginBottom: 8 }}
        >
          Select Employee
        </label>

        <select
          id="employee-select"
          value={selectedUserId}
          onChange={event => {
            setSelectedUserId(event.target.value);
            setTemporaryPassword("");
            setError("");
            setNotice("");
          }}
          style={{
            width: "100%",
            maxWidth: 450,
            padding: 12,
            marginBottom: 18
          }}
        >
          <option value="">Choose an employee</option>
          {employees.map(employee => (
            <option key={employee.id} value={employee.id}>
              {employee.full_name} ({employee.username})
            </option>
          ))}
        </select>

        <div>
          <button
            type="button"
            onClick={resetPassword}
            disabled={resetting || !selectedUserId}
          >
            {resetting ? "Resetting Password..." : "Generate Temporary Password"}
          </button>
        </div>

        {error && (
          <p style={{ color: "#dc2626", marginTop: 16 }}>
            {error}
          </p>
        )}

        {notice && (
          <p style={{ color: "#15803d", marginTop: 16 }}>
            {notice}
          </p>
        )}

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
            <h3 style={{ marginTop: 0 }}>New Temporary Password</h3>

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

            <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
              <button type="button" onClick={copyPassword}>
                Copy Password
              </button>

              <button type="button" onClick={hidePassword}>
                Hide Password
              </button>
            </div>

            <p style={{ color: "#777", fontSize: 13, marginBottom: 0 }}>
              Give this password securely to the employee. It will not be saved
              or available to view again after you hide it or leave this page.
            </p>
          </div>
        )}
      </section>
    </main>
  );
}
