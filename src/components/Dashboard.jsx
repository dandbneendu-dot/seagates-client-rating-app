import { useEffect, useMemo, useState } from "react";
import { Award, LogOut, Plus, Star, Users, ClipboardList, Trash2, Pencil, X, Save, RefreshCw, UserPlus } from "lucide-react";
import { supabase } from "../lib/supabase";
import { useAuth } from "../context/AuthContext";

const today = new Date().toISOString().slice(0, 10);

export default function Dashboard() {
  const { user, profile, signOut } = useAuth();
  const isAdmin = profile?.role === "admin";
  const [ratings, setRatings] = useState([]);
  const [leaderboard, setLeaderboard] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [clientName, setClientName] = useState("");
  const [rating, setRating] = useState("5");
  const [ratingDate, setRatingDate] = useState(today);
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState(null);
  const [employeeName, setEmployeeName] = useState("");
  const [employeeEmail, setEmployeeEmail] = useState("");
  const [employeePassword, setEmployeePassword] = useState("");
  const [creatingEmployee, setCreatingEmployee] = useState(false);

  async function loadData() {
    setLoading(true);
    setError("");
    const ratingQuery = supabase
      .from("ratings")
      .select("id, client_name, user_id, rating, rating_date, created_at, profiles(full_name)")
      .order("rating_date", { ascending: false });

    const [ratingResult, leaderboardResult, employeeResult] = await Promise.all([
      ratingQuery,
      supabase.rpc("get_leaderboard"),
      isAdmin ? supabase.from("profiles").select("id, full_name, role, created_at").eq("role", "employee").order("full_name") : Promise.resolve({ data: [], error: null })
    ]);

    if (ratingResult.error) setError(ratingResult.error.message);
    else setRatings(ratingResult.data || []);
    if (leaderboardResult.error) setError(current => current || leaderboardResult.error.message);
    else setLeaderboard(leaderboardResult.data || []);
    if (employeeResult.error) setError(current => current || employeeResult.error.message);
    else setEmployees(employeeResult.data || []);
    setLoading(false);
  }

  useEffect(() => { loadData(); }, [user?.id, isAdmin]);

  const myRatings = useMemo(() => ratings.filter(item => item.user_id === user.id), [ratings, user.id]);
  const totalScore = leaderboard.reduce((sum, row) => sum + Number(row.total_score || 0), 0);
  const myRank = leaderboard.findIndex(row => row.user_id === user.id) + 1;

  async function saveRating(event) {
    event.preventDefault();
    setSaving(true);
    setError("");
    setNotice("");
    const payload = { client_name: clientName.trim(), rating: Number(rating), rating_date: ratingDate };
    const result = editing
      ? await supabase.from("ratings").update(payload).eq("id", editing.id)
      : await supabase.from("ratings").insert({ ...payload, user_id: user.id });
    setSaving(false);
    if (result.error) { setError(result.error.message); return; }
    setNotice(editing ? "Rating updated successfully." : "Rating submitted successfully.");
    resetForm();
    await loadData();
  }

  function startEdit(item) {
    setEditing(item);
    setClientName(item.client_name);
    setRating(String(item.rating));
    setRatingDate(item.rating_date);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function resetForm() {
    setEditing(null);
    setClientName("");
    setRating("5");
    setRatingDate(today);
  }

  async function deleteRating(id) {
    if (!window.confirm("Delete this rating record?")) return;
    const { error: deleteError } = await supabase.from("ratings").delete().eq("id", id);
    if (deleteError) setError(deleteError.message);
    else { setNotice("Rating deleted."); await loadData(); }
  }

  async function createEmployee(event) {
    event.preventDefault();
    setCreatingEmployee(true);
    setError("");
    setNotice("");
    const { data, error: invokeError } = await supabase.functions.invoke("create-employee", {
      body: { full_name: employeeName.trim(), email: employeeEmail.trim(), password: employeePassword }
    });
    setCreatingEmployee(false);
    if (invokeError) { setError(invokeError.message); return; }
    if (data?.error) { setError(data.error); return; }
    setNotice("Employee account created. They can now sign in.");
    setEmployeeName(""); setEmployeeEmail(""); setEmployeePassword("");
    await loadData();
  }

  async function handleSignOut() {
    try { await signOut(); } catch (err) { setError(err.message); }
  }

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="brand"><div className="brand-icon small"><Star size={18} fill="currentColor" /></div><div><strong>Client Ratings</strong><span>Team leaderboard</span></div></div>
        <div className="user-area"><div className="user-info"><strong>{profile.full_name}</strong><span>{isAdmin ? "Administrator" : "Employee"}</span></div><button className="icon-button" onClick={handleSignOut} title="Sign out"><LogOut size={18} /></button></div>
      </header>

      <main className="content">
        <div className="page-heading"><div><p className="eyebrow">OVERVIEW</p><h1>Welcome, {profile.full_name.split(" ")[0]}</h1><p className="muted">{isAdmin ? "Monitor ratings and team performance." : "Submit client ratings and track your performance."}</p></div><button className="secondary-button" onClick={loadData}><RefreshCw size={16} /> Refresh</button></div>

        {error && <div className="error-box">{error}</div>}
        {notice && <div className="success-box">{notice}</div>}

        <section className="stats-grid">
          <Stat icon={<ClipboardList />} label={isAdmin ? "All rating records" : "Your rating records"} value={isAdmin ? ratings.length : myRatings.length} />
          <Stat icon={<Award />} label="Your leaderboard rank" value={myRank ? `#${myRank}` : "—"} />
          <Stat icon={<Star />} label="Your total score" value={leaderboard.find(row => row.user_id === user.id)?.total_score ?? 0} />
          {isAdmin && <Stat icon={<Users />} label="Employees" value={employees.length} />}
        </section>

        <section className="panel">
          <div className="panel-heading"><div><h2>{editing ? "Edit rating" : "Add a client rating"}</h2><p className="muted">Enter the client details and select a score from 1 to 5.</p></div></div>
          <form className="rating-form" onSubmit={saveRating}>
            <label>Client name<input value={clientName} onChange={e => setClientName(e.target.value)} placeholder="Enter client name" required maxLength={120} /></label>
            <label>Rating<select value={rating} onChange={e => setRating(e.target.value)}>{[5,4,3,2,1].map(n => <option key={n} value={n}>{n} {n === 1 ? "star" : "stars"}</option>)}</select></label>
            <label>Date<input type="date" value={ratingDate} onChange={e => setRatingDate(e.target.value)} required /></label>
            <div className="form-actions"><button className="primary-button" disabled={saving}>{saving ? "Saving..." : <><Save size={16} /> {editing ? "Update rating" : "Submit rating"}</>}</button>{editing && <button type="button" className="secondary-button" onClick={resetForm}><X size={16} /> Cancel</button>}</div>
          </form>
        </section>

        {isAdmin && <section className="panel">
          <div className="panel-heading"><div><h2>Create employee account</h2><p className="muted">Create a separate login for each team member.</p></div><UserPlus /></div>
          <form className="employee-form" onSubmit={createEmployee}>
            <label>Employee name<input value={employeeName} onChange={e => setEmployeeName(e.target.value)} required placeholder="Full name" /></label>
            <label>Employee email<input type="email" value={employeeEmail} onChange={e => setEmployeeEmail(e.target.value)} required placeholder="employee@example.com" /></label>
            <label>Temporary password<input type="password" value={employeePassword} onChange={e => setEmployeePassword(e.target.value)} required minLength={8} placeholder="At least 8 characters" /></label>
            <button className="primary-button" disabled={creatingEmployee}>{creatingEmployee ? "Creating..." : <><Plus size={16} /> Create employee</>}</button>
          </form>
          <div className="employee-list"><strong>Employee accounts</strong>{employees.length ? employees.map(employee => <div className="employee-row" key={employee.id}><span>{employee.full_name}</span><span className="muted">Employee</span></div>) : <p className="muted">No employee accounts yet.</p>}</div>
        </section>}

        <section className="panel">
          <div className="panel-heading"><div><h2>Leaderboard</h2><p className="muted">Ranked by total rating score, then average rating.</p></div><Award /></div>
          {loading ? <p className="muted">Loading leaderboard...</p> : <div className="table-wrap"><table><thead><tr><th>Rank</th><th>Employee</th><th>Total ratings</th><th>Total score</th><th>Average</th></tr></thead><tbody>
            {leaderboard.map((row, index) => <tr key={row.user_id} className={row.user_id === user.id ? "highlight-row" : ""}><td><span className={`rank-badge rank-${index + 1}`}>{index + 1}</span></td><td><strong>{row.user_name}</strong>{row.user_id === user.id && <span className="you-label">You</span>}</td><td>{row.total_ratings}</td><td><strong>{row.total_score}</strong></td><td>{Number(row.average_rating || 0).toFixed(2)} / 5</td></tr>)}
            {!leaderboard.length && <tr><td colSpan="5" className="empty-cell">No leaderboard entries yet.</td></tr>}
          </tbody></table></div>}
        </section>

        <section className="panel">
          <div className="panel-heading"><div><h2>{isAdmin ? "All client rating records" : "Your client rating records"}</h2><p className="muted">{isAdmin ? "Visible to administrators only." : "Only you and administrators can view these records."}</p></div><ClipboardList /></div>
          {loading ? <p className="muted">Loading records...</p> : <div className="table-wrap"><table><thead><tr><th>Client</th>{isAdmin && <th>Employee</th>}<th>Rating</th><th>Date</th><th>Actions</th></tr></thead><tbody>
            {ratings.map(item => {
              const canManage = isAdmin || item.user_id === user.id;
              return <tr key={item.id}><td><strong>{item.client_name}</strong></td>{isAdmin && <td>{item.profiles?.full_name || "Unknown"}</td>}<td><span className="stars">{"★".repeat(item.rating)}<span>{"★".repeat(5-item.rating)}</span></span> <small>({item.rating}/5)</small></td><td>{item.rating_date}</td><td>{canManage ? <div className="row-actions"><button className="table-action" onClick={() => startEdit(item)} title="Edit"><Pencil size={15} /></button><button className="table-action danger" onClick={() => deleteRating(item.id)} title="Delete"><Trash2 size={15} /></button></div> : <span className="muted">—</span>}</td></tr>;
            })}
            {!ratings.length && <tr><td colSpan={isAdmin ? 5 : 4} className="empty-cell">No rating records yet. Add your first rating above.</td></tr>}
          </tbody></table></div>}
        </section>
        <p className="footer-note">Client Rating & Leaderboard · Secure team workspace</p>
      </main>
    </div>
  );
}

function Stat({ icon, label, value }) {
  return <div className="stat-card"><div className="stat-icon">{icon}</div><div><span>{label}</span><strong>{value}</strong></div></div>;
}