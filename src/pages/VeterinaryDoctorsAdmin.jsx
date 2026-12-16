import React, { useEffect, useState } from "react";

const API_BASE = process.env.REACT_APP_API_BASE_URL || "https://smartgaonadmin.duckdns.org";

export default function VeterinaryDoctorsAdmin() {
  const [items, setItems] = useState([]);
  const [statusTab, setStatusTab] = useState("PENDING");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(false);
  const [showAdd, setShowAdd] = useState(false);
  const [form, setForm] = useState({
    name: "",
    phone: "",
    whatsapp: "",
    specialization: "General Veterinary",
    state: "Uttar Pradesh",
    district: "",
    serviceScope: "STATE",
    availableTimings: "9:00 AM - 6:00 PM"
  });

  const token = localStorage.getItem("token") || localStorage.getItem("adminToken") || "";
  const headers = {
    "Content-Type": "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {})
  };

  const loadDoctors = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (statusTab) params.set("status", statusTab);
      if (search) params.set("search", search);
      const res = await fetch(`${API_BASE}/api/admin/veterinary-doctors?${params.toString()}`, { headers });
      const data = await res.json();
      setItems(Array.isArray(data?.items) ? data.items : []);
    } catch (_) {
      setItems([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDoctors();
  }, [statusTab]);

  const handleApprove = async (id) => {
    await fetch(`${API_BASE}/api/admin/veterinary-doctors/${id}/approve`, { method: "PATCH", headers });
    loadDoctors();
  };

  const handleReject = async (id) => {
    const reason = window.prompt("Rejection reason (optional):", "Incomplete or invalid details");
    if (reason === null) return;
    await fetch(`${API_BASE}/api/admin/veterinary-doctors/${id}/reject`, {
      method: "PATCH",
      headers,
      body: JSON.stringify({ reason })
    });
    loadDoctors();
  };

  const handleDelete = async (id) => {
    if (!window.confirm("Delete this veterinary doctor?")) return;
    await fetch(`${API_BASE}/api/admin/veterinary-doctors/${id}`, { method: "DELETE", headers });
    loadDoctors();
  };

  const handleAddDoctor = async (e) => {
    e.preventDefault();
    const res = await fetch(`${API_BASE}/api/admin/veterinary-doctors`, {
      method: "POST",
      headers,
      body: JSON.stringify(form)
    });
    if (res.ok) {
      setShowAdd(false);
      setStatusTab("APPROVED");
      loadDoctors();
    }
  };

  return (
    <div style={{ padding: "20px" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "16px" }}>
        <h2 style={{ margin: 0 }}>🐾 Veterinary Doctors Management</h2>
        <button
          type="button"
          onClick={() => setShowAdd((v) => !v)}
          style={{ padding: "8px 14px", borderRadius: "8px", border: "none", background: "#16a34a", color: "#fff", cursor: "pointer", fontWeight: 600 }}
        >
          {showAdd ? "Close Form" : "+ Add Vet Doctor"}
        </button>
      </div>

      {showAdd && (
        <form onSubmit={handleAddDoctor} style={{ padding: "16px", background: "#f9fafb", borderRadius: "10px", border: "1px solid #e5e7eb", marginBottom: "16px", display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: "10px" }}>
          <input required placeholder="Doctor Name *" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} style={{ padding: "8px" }} />
          <input required placeholder="Phone *" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} style={{ padding: "8px" }} />
          <input placeholder="Specialization" value={form.specialization} onChange={(e) => setForm({ ...form, specialization: e.target.value })} style={{ padding: "8px" }} />
          <input required placeholder="State *" value={form.state} onChange={(e) => setForm({ ...form, state: e.target.value })} style={{ padding: "8px" }} />
          <input placeholder="District" value={form.district} onChange={(e) => setForm({ ...form, district: e.target.value })} style={{ padding: "8px" }} />
          <select value={form.serviceScope} onChange={(e) => setForm({ ...form, serviceScope: e.target.value })} style={{ padding: "8px" }}>
            <option value="STATE">State-wise</option>
            <option value="ALL_INDIA">All India</option>
          </select>
          <button type="submit" style={{ padding: "8px 14px", background: "#2563eb", color: "#fff", border: "none", borderRadius: "6px", cursor: "pointer", fontWeight: 600 }}>
            Save Doctor
          </button>
        </form>
      )}

      <div style={{ display: "flex", gap: "8px", marginBottom: "14px", flexWrap: "wrap" }}>
        {["PENDING", "APPROVED", "REJECTED"].map((st) => (
          <button
            key={st}
            type="button"
            onClick={() => setStatusTab(st)}
            style={{
              padding: "8px 14px",
              borderRadius: "8px",
              border: "1px solid #d1d5db",
              background: statusTab === st ? "#111827" : "#fff",
              color: statusTab === st ? "#fff" : "#111827",
              cursor: "pointer",
              fontWeight: 600
            }}
          >
            {st}
          </button>
        ))}
        <input
          placeholder="Search name / district / phone..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && loadDoctors()}
          style={{ marginLeft: "auto", padding: "8px 12px", borderRadius: "8px", border: "1px solid #d1d5db" }}
        />
      </div>

      {loading ? (
        <p>Loading...</p>
      ) : items.length === 0 ? (
        <p>No {statusTab.toLowerCase()} veterinary doctors found.</p>
      ) : (
        <table style={{ width: "100%", borderCollapse: "collapse", background: "#fff" }}>
          <thead>
            <tr style={{ borderBottom: "2px solid #e5e7eb", textAlign: "left" }}>
              <th style={{ padding: "10px" }}>Name</th>
              <th style={{ padding: "10px" }}>Phone</th>
              <th style={{ padding: "10px" }}>Location</th>
              <th style={{ padding: "10px" }}>Scope</th>
              <th style={{ padding: "10px" }}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {items.map((doc) => (
              <tr key={doc.id} style={{ borderBottom: "1px solid #e5e7eb" }}>
                <td style={{ padding: "10px" }}>
                  <strong>{doc.name}</strong>
                  <div style={{ fontSize: "12px", color: "#6b7280" }}>{doc.specialization}</div>
                </td>
                <td style={{ padding: "10px" }}>{doc.phone}</td>
                <td style={{ padding: "10px" }}>{doc.district ? `${doc.district}, ` : ""}{doc.state}</td>
                <td style={{ padding: "10px" }}>{doc.serviceScope}</td>
                <td style={{ padding: "10px", display: "flex", gap: "6px" }}>
                  {doc.status === "PENDING" && (
                    <>
                      <button type="button" onClick={() => handleApprove(doc.id)} style={{ padding: "5px 10px", background: "#16a34a", color: "#fff", border: "none", borderRadius: "6px", cursor: "pointer" }}>
                        Approve
                      </button>
                      <button type="button" onClick={() => handleReject(doc.id)} style={{ padding: "5px 10px", background: "#dc2626", color: "#fff", border: "none", borderRadius: "6px", cursor: "pointer" }}>
                        Reject
                      </button>
                    </>
                  )}
                  <button type="button" onClick={() => handleDelete(doc.id)} style={{ padding: "5px 10px", background: "#6b7280", color: "#fff", border: "none", borderRadius: "6px", cursor: "pointer" }}>
                    Delete
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
