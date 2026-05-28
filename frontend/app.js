const params = new URLSearchParams(window.location.search);
const token = params.get("token") || localStorage.getItem("token");

if (params.get("token")) {
  localStorage.setItem("token", params.get("token"));
  localStorage.setItem("userId", params.get("userId"));
  window.history.replaceState({}, "", "/frontend/dashboard.html");
}

if (!token) window.location.href = "/frontend/index.html";

const headers = {
  "Content-Type": "application/json",
  Authorization: `Bearer ${token}`,
};

let allClasses = [];
let calendarDate = new Date();

// ── Dark Mode ──
function toggleDark() {
  const html = document.documentElement;
  const isDark = html.getAttribute("data-theme") === "dark";
  html.setAttribute("data-theme", isDark ? "light" : "dark");
  document.getElementById("darkBtn").textContent = isDark ? "🌙" : "☀️";
  localStorage.setItem("theme", isDark ? "light" : "dark");
}
if (localStorage.getItem("theme") === "dark") {
  document.documentElement.setAttribute("data-theme", "dark");
  document.getElementById("darkBtn").textContent = "☀️";
}

// ── Logout ──
function logout() {
  if (!confirm("Are you sure you want to logout?")) return;
  localStorage.clear();
  window.location.href = "/frontend/index.html";
}

// ── Tab Switching ──
function switchTab(tab, btn) {
  document.querySelectorAll(".tab-btn").forEach(b => b.classList.remove("active"));
  btn.classList.add("active");
  ["schedule", "upcoming", "history", "calendar"].forEach(t => {
    document.getElementById("view-" + t).classList.toggle("hidden", t !== tab);
  });
  if (tab === "calendar") renderCalendar();
}

// ── Stats ──
function updateStats(classes) {
  const now = new Date();
  const today = now.toDateString();
  document.getElementById("totalClasses").textContent = classes.length;
  document.getElementById("todayClasses").textContent = classes.filter(c => new Date(c.startTime).toDateString() === today).length;
  document.getElementById("upcomingClasses").textContent = classes.filter(c => new Date(c.startTime) > now).length;
  document.getElementById("completedClasses").textContent = classes.filter(c => new Date(c.endTime) < now).length;
}

// ── Create Class ──
document.getElementById("classForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const btn = document.getElementById("submitBtn");
  btn.textContent = "⏳ Creating...";
  btn.disabled = true;

  const data = {
    title: document.getElementById("title").value,
    description: document.getElementById("description").value,
    startTime: new Date(document.getElementById("startTime").value).toISOString(),
    endTime: new Date(document.getElementById("endTime").value).toISOString(),
    students: document.getElementById("students").value.split(",").map(s => s.trim()).filter(Boolean),
  };

  try {
    const res = await fetch("http://localhost:5000/classes/create", {
      method: "POST", headers, body: JSON.stringify(data),
    });
    if (res.ok) {
      const result = await res.json();
      e.target.reset();
      await loadClasses();
      if (result.meetLink) showMeetModal(result.meetLink);
      else alert("Class created! No Meet link was generated.");
    } else {
      const err = await res.json();
      alert("Error: " + (err.message || "Class creation failed"));
    }
  } catch {
    alert("Cannot connect to server. Make sure backend is running on port 5000.");
  }

  btn.textContent = "🚀 Create Class & Generate Meet Link";
  btn.disabled = false;
});

// ── Load Classes ──
async function loadClasses() {
  try {
    const res = await fetch("http://localhost:5000/classes", { headers });
    allClasses = await res.json();
    updateStats(allClasses);
    renderClasses("all", allClasses);
    renderClasses("upcoming", allClasses.filter(c => new Date(c.startTime) > new Date()));
    renderClasses("history", allClasses.filter(c => new Date(c.endTime) < new Date()));
  } catch {
    console.error("Failed to load classes");
  }
}

// ── Render Classes ──
function renderClasses(type, classes) {
  const id = type === "all" ? "classes" : type === "upcoming" ? "upcomingList" : "historyList";
  const container = document.getElementById(id);
  container.innerHTML = "";

  if (!classes.length) {
    container.innerHTML = `<div class="empty-state"><div class="empty-icon">📭</div><p>No classes found.</p></div>`;
    return;
  }

  const now = new Date();
  classes.forEach(item => {
    const start = new Date(item.startTime);
    const end = new Date(item.endTime);
    const isLive = start <= now && end >= now;
    const isDone = end < now;
    const isToday = start.toDateString() === now.toDateString();

    const badge = isLive ? `<span class="badge badge-live">🔴 Live Now</span>`
      : isDone ? `<span class="badge badge-done">✅ Completed</span>`
      : isToday ? `<span class="badge badge-today">🔥 Today</span>`
      : `<span class="badge">⏳ Upcoming</span>`;

    container.innerHTML += `
      <div class="card ${isDone ? "card-done" : ""}">
        ${badge}
        <h3>${item.title}</h3>
        ${item.description ? `<p>📝 ${item.description}</p>` : ""}
        <p>🕐 <strong>Start:</strong> ${start.toLocaleString()}</p>
        <p>🕑 <strong>End:</strong> ${end.toLocaleString()}</p>
        ${item.students?.length ? `<p>👥 ${item.students.join(", ")}</p>` : ""}
        <div class="card-actions">
          ${item.meetLink
            ? `<a href="${item.meetLink}" target="_blank" class="meet-btn">📹 Join Meet</a>
               <button class="copy-btn-sm" onclick="copyText('${item.meetLink}', this)">📋 Copy Link</button>`
            : `<span style="font-size:12px;color:#999">No Meet link</span>`}
          ${!isDone ? `<button class="cancel-btn" onclick="deleteClass('${item._id}')">❌ Cancel</button>` : ""}
        </div>
      </div>`;
  });
}

// ── Search ──
function filterClasses(type) {
  const id = type === "all" ? "searchAll" : type === "upcoming" ? "searchUpcoming" : "searchHistory";
  const q = document.getElementById(id).value.toLowerCase();
  const now = new Date();
  let list = allClasses;
  if (type === "upcoming") list = allClasses.filter(c => new Date(c.startTime) > now);
  if (type === "history") list = allClasses.filter(c => new Date(c.endTime) < now);
  renderClasses(type, list.filter(c =>
    c.title.toLowerCase().includes(q) || (c.description || "").toLowerCase().includes(q)
  ));
}

// ── Delete ──
async function deleteClass(id) {
  if (!confirm("Cancel this class? Students will be notified.")) return;
  try {
    await fetch(`http://localhost:5000/classes/${id}`, { method: "DELETE", headers });
    loadClasses();
  } catch {
    alert("Failed to cancel class.");
  }
}

// ── Copy ──
function copyText(text, btn) {
  navigator.clipboard.writeText(text);
  btn.textContent = "✅ Copied!";
  setTimeout(() => btn.textContent = "📋 Copy Link", 2000);
}

// ── Meet Modal ──
function showMeetModal(link) {
  document.getElementById("modalMeetLink").textContent = link;
  document.getElementById("modalMeetOpen").href = link;
  document.getElementById("meetModal").classList.add("active");
}
function closeModal() {
  document.getElementById("meetModal").classList.remove("active");
}
function copyMeetLink() {
  const link = document.getElementById("modalMeetLink").textContent;
  navigator.clipboard.writeText(link);
  document.querySelector(".copy-btn").textContent = "✅ Copied!";
  setTimeout(() => document.querySelector(".copy-btn").textContent = "📋 Copy", 2000);
}

// ── Calendar ──
function renderCalendar() {
  const year = calendarDate.getFullYear();
  const month = calendarDate.getMonth();
  document.getElementById("calTitle").textContent =
    calendarDate.toLocaleString("default", { month: "long", year: "numeric" });

  const firstDay = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const grid = document.getElementById("calGrid");
  grid.innerHTML = "";

  ["Sun","Mon","Tue","Wed","Thu","Fri","Sat"].forEach(d => {
    const el = document.createElement("div");
    el.className = "cal-day-name";
    el.textContent = d;
    grid.appendChild(el);
  });

  for (let i = 0; i < firstDay; i++) {
    const el = document.createElement("div");
    el.className = "cal-day empty";
    grid.appendChild(el);
  }

  for (let d = 1; d <= daysInMonth; d++) {
    const el = document.createElement("div");
    el.className = "cal-day";
    const dateStr = new Date(year, month, d).toDateString();
    const hasClass = allClasses.some(c => new Date(c.startTime).toDateString() === dateStr);
    if (new Date().toDateString() === dateStr) el.classList.add("cal-today");
    if (hasClass) el.classList.add("cal-has-class");
    el.innerHTML = `${d}${hasClass ? '<span class="cal-dot"></span>' : ""}`;
    grid.appendChild(el);
  }
}

function changeMonth(dir) {
  calendarDate.setMonth(calendarDate.getMonth() + dir);
  renderCalendar();
}

loadClasses();
