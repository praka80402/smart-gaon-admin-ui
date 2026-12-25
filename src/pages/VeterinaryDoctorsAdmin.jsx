import React, { useEffect, useState } from "react";
import * as XLSX from "xlsx";

const API_BASE = "https://smartgaonadmin.duckdns.org";
const LOCATION_API_BASE = "https://smartgaon.duckdns.org";

export default function VeterinaryDoctorsAdmin() {
  const [items, setItems] = useState([]);
  const [statusTab, setStatusTab] = useState("PENDING");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(false);
  const [showAdd, setShowAdd] = useState(false);
  const INITIAL_FORM = {
    name_en: "",
    name_hi: "",
    name_mr: "",
    designation_en: "",
    designation_hi: "",
    designation_mr: "",
    post_type: "",
    block_en: "",
    block_hi: "",
    block_mr: "",
    district_en: "",
    district_hi: "",
    district_mr: "",
    state_en: "",
    state_hi: "",
    state_mr: "",
    qualification: "",
    mobile_1: "",
    mobile_2: "",
    doctor_type: "GOVT",
    verified: "NO",
    active: "YES",
    serviceScope: "STATE",
    pincode: "",
    availableTimings: ""
  };

  const [form, setForm] = useState(INITIAL_FORM);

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

  const [pincodeLoading, setPincodeLoading] = useState(false);
  const [stateOptions, setStateOptions] = useState([]);
  const [districtOptions, setDistrictOptions] = useState([]);
  const [districtPinItems, setDistrictPinItems] = useState([]);
  const [districtPincodes, setDistrictPincodes] = useState([]);
  const [villageOptions, setVillageOptions] = useState([]);

  useEffect(() => {
    fetch(`${LOCATION_API_BASE}/api/location/states`)
      .then((r) => r.json())
      .then((data) => {
        if (Array.isArray(data)) {
          setStateOptions(data);
          const defState = data.find((s) => (s.name || s.state_name) === form.state_en);
          if (defState?.id) {
            fetch(`${LOCATION_API_BASE}/api/location/districts?stateId=${defState.id}`)
              .then((r) => r.json())
              .then((d) => { if (Array.isArray(d)) setDistrictOptions(d); })
              .catch(() => {});
          }
        }
      })
      .catch(() => {});
  }, []);

  const handleStateSelect = async (val) => {
    setForm((prev) => ({
      ...prev,
      state_en: val,
      state_hi: val,
      state_mr: val,
      district_en: "",
      district_hi: "",
      district_mr: "",
      block_en: "",
      block_hi: "",
      block_mr: "",
      pincode: ""
    }));
    setDistrictOptions([]);
    setDistrictPinItems([]);
    setDistrictPincodes([]);
    setVillageOptions([]);
    const selectedState = stateOptions.find((s) => (s.name || s.state_name || "").toLowerCase() === val.trim().toLowerCase());
    if (selectedState?.id) {
      try {
        const res = await fetch(`${LOCATION_API_BASE}/api/location/districts?stateId=${selectedState.id}`);
        const data = await res.json();
        if (Array.isArray(data)) setDistrictOptions(data);
      } catch {
        // ignore
      }
    }
  };

  const handleDistrictChange = async (dist) => {
    setForm((prev) => ({
      ...prev,
      district_en: dist,
      district_hi: dist,
      district_mr: dist,
      block_en: "",
      block_hi: "",
      block_mr: "",
      pincode: ""
    }));
    setDistrictPinItems([]);
    setDistrictPincodes([]);
    setVillageOptions([]);
    const selectedDistrict = districtOptions.find((d) => (d.name || d.district_name || "").toLowerCase() === dist.trim().toLowerCase());
    if (!selectedDistrict?.id) return;
    setPincodeLoading(true);
    try {
      const res = await fetch(`${LOCATION_API_BASE}/api/location/pincodes?districtId=${selectedDistrict.id}`);
      const data = await res.json();
      if (Array.isArray(data)) {
        setDistrictPinItems(data);
        const pins = [...new Set(data.map((item) => item.pincode || item.code || item.pin_code).filter(Boolean))].sort();
        setDistrictPincodes(pins);
      }
    } catch {
      // ignore
    } finally {
      setPincodeLoading(false);
    }
  };

  const handlePincodeChange = async (val) => {
    const pin = val.replace(/\D/g, "").slice(0, 6);
    setForm((prev) => ({ ...prev, pincode: pin }));
    if (pin.length === 6) {
      const matched = districtPinItems
        .filter((item) => String(item.pincode || item.code || item.pin_code) === pin)
        .map((item) => item.area || item.name || item.village || item.officeName || item.postOffice || "")
        .filter(Boolean);
      if (matched.length > 0) {
        const uniqueAreas = [...new Set(matched)];
        setVillageOptions(uniqueAreas);
        setForm((prev) => ({
          ...prev,
          pincode: pin,
          block_en: uniqueAreas[0],
          block_hi: uniqueAreas[0],
          block_mr: uniqueAreas[0]
        }));
        return;
      }
      setPincodeLoading(true);
      try {
        let st = "";
        let dist = "";
        let villages = [];
        let blk = "";

        try {
          const res = await fetch(`${API_BASE}/location/pincode/${pin}`, { headers });
          if (res.ok) {
            const data = await res.json();
            if (data && !data.error) {
              st = data.state || "";
              dist = data.district || "";
              villages = Array.isArray(data.villages) ? data.villages : [];
              blk = data.block || villages[0] || "";
            }
          }
        } catch {
          // fallback below
        }

        if (villages.length === 0) {
          const res2 = await fetch(`https://api.postalpincode.in/pincode/${pin}`);
          const data2 = await res2.json();
          const offices = data2?.[0]?.PostOffice || [];
          if (offices.length > 0) {
            st = st || offices[0].State || "";
            dist = dist || offices[0].District || "";
            villages = [...new Set(offices.map((po) => po.Name).filter(Boolean))];
            blk = blk || (offices[0].Block && offices[0].Block !== "NA" ? offices[0].Block : villages[0] || "");
          }
        }

        if (st || dist || villages.length > 0) {
          setVillageOptions(villages);
          setForm((prev) => ({
            ...prev,
            pincode: pin,
            state_en: st || prev.state_en,
            state_hi: st || prev.state_hi,
            state_mr: st || prev.state_mr,
            district_en: dist || prev.district_en,
            district_hi: dist || prev.district_hi,
            district_mr: dist || prev.district_mr,
            block_en: blk || prev.block_en,
            block_hi: blk || prev.block_hi,
            block_mr: blk || prev.block_mr
          }));
        }
      } catch {
        // ignore lookup error
      } finally {
        setPincodeLoading(false);
      }
    }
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
      setForm(INITIAL_FORM);
      setStatusTab("APPROVED");
      loadDoctors();
    }
  };

  const handleBulkCsv = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    let rows = [];
    if (file.name.toLowerCase().endsWith(".csv")) {
      const text = await file.text();
      const lines = text.split(/\r?\n/).filter((l) => l.trim());
      if (lines.length < 2) return;
      const cols = lines[0].split(",").map((c) => c.trim());
      rows = lines.slice(1).map((line) => {
        const vals = line.split(",").map((v) => v.trim());
        const obj = {};
        cols.forEach((c, idx) => { obj[c] = vals[idx] || ""; });
        return obj;
      });
    } else {
      const data = await file.arrayBuffer();
      const workbook = XLSX.read(data, { type: "array" });
      const firstSheet = workbook.Sheets[workbook.SheetNames[0]];
      rows = XLSX.utils.sheet_to_json(firstSheet, { defval: "" });
    }
    if (!rows.length) return;
    const res = await fetch(`${API_BASE}/api/admin/veterinary-doctors/bulk`, {
      method: "POST",
      headers,
      body: JSON.stringify(rows)
    });
    if (res.ok) {
      const data = await res.json();
      alert(`✅ ${data.inserted} veterinary doctors imported!`);
      setStatusTab("APPROVED");
      loadDoctors();
    }
    e.target.value = "";
  };

  return (
    <div style={{ maxWidth: "960px", margin: "0 auto", padding: "20px 20px 20px 0px" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "16px" }}>
        <h2 style={{ margin: 0 }}>🐾 Veterinary Doctors Management</h2>
        <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
          <label style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", height: "38px", padding: "0 14px", margin: 0, borderRadius: "8px", border: "1px solid #d1d5db", background: "#fff", cursor: "pointer", fontWeight: 600, fontSize: "13px", boxSizing: "border-box" }}>
            📄 Import CSV / Excel
            <input type="file" accept=".csv,.xlsx,.xls" onChange={handleBulkCsv} style={{ display: "none" }} />
          </label>
          <button
            type="button"
            onClick={() => setShowAdd((v) => !v)}
            style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", height: "38px", padding: "0 14px", margin: 0, borderRadius: "8px", border: "1px solid #16a34a", background: "#16a34a", color: "#fff", cursor: "pointer", fontWeight: 600, fontSize: "13px", boxSizing: "border-box" }}
          >
            {showAdd ? "Close Form" : "+ Add Vet Doctor"}
          </button>
        </div>
      </div>

      {showAdd && (
        <form onSubmit={handleAddDoctor} style={{ padding: "20px", background: "#ffffff", borderRadius: "12px", border: "1px solid #e5e7eb", marginBottom: "20px", boxShadow: "0 1px 3px rgba(0,0,0,0.05)" }}>
          <div style={{ marginBottom: "16px" }}>
            <div style={{ fontSize: "13px", fontWeight: 700, color: "#374151", marginBottom: "8px" }}>1. Doctor Details</div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: "10px" }}>
              <input required placeholder="Name (English) *" value={form.name_en} onChange={(e) => setForm({ ...form, name_en: e.target.value })} style={{ padding: "8px 10px", borderRadius: "6px", border: "1px solid #d1d5db" }} />
              <input placeholder="नाम (हिन्दी)" value={form.name_hi} onChange={(e) => setForm({ ...form, name_hi: e.target.value })} style={{ padding: "8px 10px", borderRadius: "6px", border: "1px solid #d1d5db" }} />
              <input placeholder="नाव (मराठी)" value={form.name_mr} onChange={(e) => setForm({ ...form, name_mr: e.target.value })} style={{ padding: "8px 10px", borderRadius: "6px", border: "1px solid #d1d5db" }} />
              <input placeholder="Designation (English)" value={form.designation_en} onChange={(e) => setForm({ ...form, designation_en: e.target.value })} style={{ padding: "8px 10px", borderRadius: "6px", border: "1px solid #d1d5db" }} />
              <input placeholder="पद (हिन्दी)" value={form.designation_hi} onChange={(e) => setForm({ ...form, designation_hi: e.target.value })} style={{ padding: "8px 10px", borderRadius: "6px", border: "1px solid #d1d5db" }} />
              <input placeholder="पदनाम (मराठी)" value={form.designation_mr} onChange={(e) => setForm({ ...form, designation_mr: e.target.value })} style={{ padding: "8px 10px", borderRadius: "6px", border: "1px solid #d1d5db" }} />
            </div>
          </div>

          <div style={{ marginBottom: "16px" }}>
            <div style={{ fontSize: "13px", fontWeight: 700, color: "#374151", marginBottom: "8px" }}>2. Role & Contact</div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: "10px" }}>
              <select value={form.post_type} onChange={(e) => setForm({ ...form, post_type: e.target.value })} style={{ padding: "8px 10px", borderRadius: "6px", border: "1px solid #d1d5db", background: "#fff" }}>
                <option value="TOURING_VO">TOURING_VO (Block)</option>
                <option value="HOSPITAL_VO">HOSPITAL_VO (Hospital)</option>
                <option value="JUNIOR_VO">JUNIOR_VO</option>
                <option value="VET_SURGEON">VET_SURGEON</option>
                <option value="SUBDIV_AHO">SUBDIV_AHO</option>
                <option value="OTHER">OTHER</option>
              </select>
              <input placeholder="Qualification" value={form.qualification} onChange={(e) => setForm({ ...form, qualification: e.target.value })} style={{ padding: "8px 10px", borderRadius: "6px", border: "1px solid #d1d5db" }} />
              <input required placeholder="Mobile 1 (10-digit) *" value={form.mobile_1} onChange={(e) => setForm({ ...form, mobile_1: e.target.value })} style={{ padding: "8px 10px", borderRadius: "6px", border: "1px solid #d1d5db" }} />
              <input placeholder="Mobile 2 (Optional)" value={form.mobile_2} onChange={(e) => setForm({ ...form, mobile_2: e.target.value })} style={{ padding: "8px 10px", borderRadius: "6px", border: "1px solid #d1d5db" }} />
            </div>
          </div>

          <div style={{ marginBottom: "16px" }}>
            <div style={{ fontSize: "13px", fontWeight: 700, color: "#374151", marginBottom: "8px" }}>
              3. Location & Indian Postal Code {pincodeLoading ? "(Fetching...)" : ""}
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: "10px", marginBottom: "10px" }}>
              <div style={{ position: "relative" }}>
                <input
                  required
                  list="indian-states-list"
                  placeholder="State / UT *"
                  value={form.state_en}
                  onChange={(e) => handleStateSelect(e.target.value)}
                  style={{ width: "100%", padding: "8px 24px 8px 10px", borderRadius: "6px", border: "1px solid #d1d5db", boxSizing: "border-box" }}
                />
                <span style={{ position: "absolute", right: "8px", top: "50%", transform: "translateY(-50%)", pointerEvents: "none", color: "#6b7280", fontSize: "12px" }}>▾</span>
                <datalist id="indian-states-list">
                  {stateOptions.map((s) => s.name || s.state_name).map((st) => (
                    <option key={st} value={st} />
                  ))}
                </datalist>
              </div>
              <div style={{ position: "relative" }}>
                <input
                  list="indian-districts-list"
                  placeholder="District (EN)"
                  value={form.district_en}
                  onChange={(e) => handleDistrictChange(e.target.value)}
                  style={{ width: "100%", padding: "8px 24px 8px 10px", borderRadius: "6px", border: "1px solid #d1d5db", boxSizing: "border-box" }}
                />
                <span style={{ position: "absolute", right: "8px", top: "50%", transform: "translateY(-50%)", pointerEvents: "none", color: "#6b7280", fontSize: "12px" }}>▾</span>
                <datalist id="indian-districts-list">
                  {districtOptions.map((d) => d.name || d.district_name).map((dist) => (
                    <option key={dist} value={dist} />
                  ))}
                </datalist>
              </div>
              <div style={{ position: "relative" }}>
                <input
                  list="district-pincodes"
                  placeholder="Pincode (6-digit)"
                  value={form.pincode}
                  onChange={(e) => handlePincodeChange(e.target.value)}
                  maxLength={6}
                  style={{ width: "100%", padding: "8px 24px 8px 10px", borderRadius: "6px", border: "1px solid #d1d5db", boxSizing: "border-box" }}
                />
                <span style={{ position: "absolute", right: "8px", top: "50%", transform: "translateY(-50%)", pointerEvents: "none", color: "#6b7280", fontSize: "12px" }}>▾</span>
                <datalist id="district-pincodes">
                  {districtPincodes.map((pin) => (
                    <option key={pin} value={pin} />
                  ))}
                </datalist>
              </div>
              <div style={{ position: "relative" }}>
                <input
                  list="pincode-villages-list"
                  placeholder="Village / Area"
                  value={form.block_en}
                  onChange={(e) => {
                    const val = e.target.value;
                    setForm((prev) => ({
                      ...prev,
                      block_en: val,
                      block_hi: val,
                      block_mr: val
                    }));
                  }}
                  style={{ width: "100%", padding: "8px 24px 8px 10px", borderRadius: "6px", border: "1px solid #d1d5db", boxSizing: "border-box" }}
                />
                <span style={{ position: "absolute", right: "8px", top: "50%", transform: "translateY(-50%)", pointerEvents: "none", color: "#6b7280", fontSize: "12px" }}>▾</span>
                <datalist id="pincode-villages-list">
                  {villageOptions.map((v) => (
                    <option key={v} value={v} />
                  ))}
                </datalist>
              </div>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: "10px" }}>
              <input placeholder="प्रखंड / स्थान (HI)" value={form.block_hi} onChange={(e) => setForm({ ...form, block_hi: e.target.value })} style={{ padding: "8px 10px", borderRadius: "6px", border: "1px solid #d1d5db" }} />
              <input placeholder="गट / ठिकाण (MR)" value={form.block_mr} onChange={(e) => setForm({ ...form, block_mr: e.target.value })} style={{ padding: "8px 10px", borderRadius: "6px", border: "1px solid #d1d5db" }} />
              <input placeholder="जिला (HI)" value={form.district_hi} onChange={(e) => setForm({ ...form, district_hi: e.target.value })} style={{ padding: "8px 10px", borderRadius: "6px", border: "1px solid #d1d5db" }} />
              <input placeholder="जिल्हा (MR)" value={form.district_mr} onChange={(e) => setForm({ ...form, district_mr: e.target.value })} style={{ padding: "8px 10px", borderRadius: "6px", border: "1px solid #d1d5db" }} />
              <input placeholder="राज्य (HI) / राज्य (MR)" value={form.state_hi} onChange={(e) => setForm({ ...form, state_hi: e.target.value, state_mr: e.target.value })} style={{ padding: "8px 10px", borderRadius: "6px", border: "1px solid #d1d5db" }} />
            </div>
          </div>

          <div style={{ display: "flex", gap: "10px", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", paddingTop: "8px", borderTop: "1px solid #f3f4f6" }}>
            <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
              <select value={form.doctor_type} onChange={(e) => setForm({ ...form, doctor_type: e.target.value })} style={{ padding: "8px 12px", borderRadius: "6px", border: "1px solid #d1d5db", background: "#fff" }}>
                <option value="GOVT">GOVT</option>
                <option value="PRIVATE">PRIVATE</option>
              </select>
              <select value={form.verified} onChange={(e) => setForm({ ...form, verified: e.target.value })} style={{ padding: "8px 12px", borderRadius: "6px", border: "1px solid #d1d5db", background: "#fff" }}>
                <option value="NO">Verified: NO</option>
                <option value="YES">Verified: YES</option>
              </select>
              <select value={form.serviceScope} onChange={(e) => setForm({ ...form, serviceScope: e.target.value })} style={{ padding: "8px 12px", borderRadius: "6px", border: "1px solid #d1d5db", background: "#fff" }}>
                <option value="STATE">State-wise</option>
                <option value="ALL_INDIA">All India</option>
              </select>
            </div>
            <button type="submit" style={{ padding: "10px 22px", background: "#2563eb", color: "#fff", border: "none", borderRadius: "8px", cursor: "pointer", fontWeight: 600 }}>
              Save Doctor
            </button>
          </div>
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
