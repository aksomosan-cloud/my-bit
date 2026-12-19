const form = document.querySelector("#data-form");
const nameInput = document.querySelector("#full-name");
const phoneInput = document.querySelector("#phone");
const status = document.querySelector("#form-status");
const modal = document.querySelector("#account-modal");
const submitRequest = document.querySelector("#submit-request");
let accountAnswer = "";

const firebaseConfig = {
  apiKey: "AIzaSyBiIpFyyxbnyka6SYrVqNbD6lNGyKS7kHI",
  authDomain: "tonis-acdaf.firebaseapp.com",
  projectId: "tonis-acdaf",
  storageBucket: "tonis-acdaf.firebasestorage.app",
  messagingSenderId: "995999614012",
  appId: "1:995999614012:web:7daa46b306d0055772ef39",
  measurementId: "G-169DSL4YGW"
};

let db = null;

if (window.firebase && window.firebase.apps) {
  if (!window.firebase.apps.length) {
    window.firebase.initializeApp(firebaseConfig);
  }
  db = window.firebase.firestore();
}

const year = document.querySelector("#year");
if (year) {
  year.textContent = new Date().getFullYear();
}

const params = new URLSearchParams(window.location.search);
const selectedPrize = params.get("prize");
if (selectedPrize) {
  localStorage.setItem("mybiatSelectedPrize", selectedPrize);
}

const reqFromUrl = params.get("req");
if (reqFromUrl) {
  localStorage.setItem("mybiatCurrentRequest", reqFromUrl);
}

function getCurrentRequestId(createIfMissing = false) {
  let id = new URLSearchParams(window.location.search).get("req") || localStorage.getItem("mybiatCurrentRequest");
  if (!id && createIfMissing) {
    id = "REQ-" + Date.now().toString(36).toUpperCase();
  }
  if (id) {
    localStorage.setItem("mybiatCurrentRequest", id);
  }
  return id || "";
}

function getLocalRecords() {
  try {
    return JSON.parse(localStorage.getItem("mybiatRequests") || "[]");
  } catch {
    return [];
  }
}

function compactRecord(record) {
  const clean = {};
  Object.entries(record || {}).forEach(([key, val]) => {
    if (val !== undefined && val !== null && String(val).trim() !== "") {
      clean[key] = val;
    }
  });
  return clean;
}

function saveLocalRecord(record) {
  if (!record || !record.id) return;
  const records = getLocalRecords();
  const idx = records.findIndex((item) => item && item.id === record.id);
  const clean = compactRecord(record);
  if (idx >= 0) {
    records[idx] = { ...compactRecord(records[idx]), ...clean };
  } else {
    records.unshift(clean);
  }
  localStorage.setItem("mybiatRequests", JSON.stringify(records));
}

async function syncRequestToCloud(record) {
  if (!record || !record.id) return false;
  const clean = compactRecord(record);
  saveLocalRecord(clean);
  if (!db) return false;
  try {
    await db.collection("requests").doc(clean.id).set(clean, { merge: true });
    return true;
  } catch (err) {
    console.error("Firestore write error:", err);
    return false;
  }
}

// 1) صفحة بيانات الطلب (data.html)
if (form) {
  phoneInput?.addEventListener("input", () => {
    phoneInput.value = phoneInput.value.replace(/\D/g, "").slice(0, 10);
    if (status) status.textContent = "";
  });

  nameInput?.addEventListener("input", () => {
    if (status) status.textContent = "";
  });

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const name = nameInput?.value.trim() || "";
    const phone = phoneInput?.value.trim() || "";

    if (name.length < 3) {
      if (status) status.textContent = "يرجى إدخال الاسم الكامل.";
      nameInput?.focus();
      return;
    }

    if (!/^\d{8,10}$/.test(phone)) {
      if (status) status.textContent = "يرجى إدخال رقم هاتف صالح.";
      phoneInput?.focus();
      return;
    }

    if (status) status.textContent = "";
    modal?.classList.add("open");
    modal?.setAttribute("aria-hidden", "false");
  });

  document.querySelectorAll(".account-options button").forEach((button) => {
    button.addEventListener("click", () => {
      document.querySelectorAll(".account-options button").forEach((item) => item.classList.remove("selected"));
      button.classList.add("selected");
      accountAnswer = button.dataset.answer || "";
    });
  });

  submitRequest?.addEventListener("click", async () => {
    if (!accountAnswer) {
      submitRequest.textContent = "يرجى اختيار نعم أو لا";
      submitRequest.style.background = "#a83d37";
      window.setTimeout(() => {
        submitRequest.textContent = "تأكيد الطلب";
        submitRequest.style.background = "";
      }, 1800);
      return;
    }

    const id = getCurrentRequestId(true);
    const existing = getLocalRecords().find((item) => item.id === id) || {};
    const record = {
      ...existing,
      id,
      prize: existing.prize || localStorage.getItem("mybiatSelectedPrize") || "default",
      fullName: nameInput?.value.trim() || "",
      phone: phoneInput?.value.trim() || "",
      hasAccount: accountAnswer,
      status: existing.status || "pending",
      createdAt: existing.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    await syncRequestToCloud(record);

    modal?.classList.remove("open");
    modal?.setAttribute("aria-hidden", "true");
    accountAnswer = "";
    document.querySelectorAll(".account-options button").forEach((item) => item.classList.remove("selected"));
    window.location.href = `contact.html?req=${encodeURIComponent(id)}`;
  });

  document.querySelector(".modal-backdrop")?.addEventListener("click", () => {
    modal?.classList.remove("open");
    modal?.setAttribute("aria-hidden", "true");
  });
}

// 2) صفحة معلومات التواصل (contact.html)
const contactForm = document.querySelector("#contact-form");
if (contactForm) {
  contactForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const email = document.querySelector("#email")?.value.trim() || "";
    const nickname = document.querySelector("#nickname")?.value.trim() || "";
    const contactStatus = document.querySelector("#contact-status");

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      if (contactStatus) contactStatus.textContent = "يرجى إدخال بريد إلكتروني صالح.";
      return;
    }
    if (nickname.length < 2) {
      if (contactStatus) contactStatus.textContent = "يرجى إدخال اسم الكنية.";
      return;
    }

    const id = getCurrentRequestId(true);
    const existing = getLocalRecords().find((item) => item.id === id) || {};
    const record = {
      ...existing,
      id,
      prize: existing.prize || localStorage.getItem("mybiatSelectedPrize") || "default",
      email,
      nickname,
      status: existing.status || "pending",
      createdAt: existing.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    await syncRequestToCloud(record);
    window.location.href = `request.html?req=${encodeURIComponent(id)}`;
  });
}

// 3) صفحة إدخال رقم الطلب (request.html)
const requestForm = document.querySelector("#request-form");
if (requestForm) {
  const numberInput = document.querySelector("#request-number");
  const requestStatus = document.querySelector("#request-status");

  numberInput?.addEventListener("input", () => {
    numberInput.value = numberInput.value.replace(/\D/g, "").slice(0, 12);
    if (requestStatus) requestStatus.textContent = "";
  });

  requestForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const number = numberInput?.value.trim() || "";

    if (!/^\d{4,12}$/.test(number)) {
      if (requestStatus) {
        requestStatus.style.color = "#c03d37";
        requestStatus.textContent = "يرجى إدخال رقم طلب صالح (من 4 إلى 12 رقم).";
      }
      numberInput?.focus();
      return;
    }

    const id = getCurrentRequestId(true);
    let existing = getLocalRecords().find((item) => item.id === id) || { id };

    if (db) {
      try {
        const snap = await db.collection("requests").doc(id).get();
        if (snap.exists) {
          existing = { ...existing, ...snap.data() };
        }
      } catch (err) {
        console.error("Firestore read error:", err);
      }
    }

    const updated = {
      ...existing,
      id,
      prize: existing.prize || localStorage.getItem("mybiatSelectedPrize") || "default",
      requestNumber: number,
      status: "completed",
      createdAt: existing.createdAt || new Date().toISOString(),
      completedAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    await syncRequestToCloud(updated);

    if (requestStatus) {
      requestStatus.style.color = "#198754";
      requestStatus.textContent = "تم إرسال رقم الطلب وحفظه بنجاح.";
    }
    requestForm.reset();
  });
}

// 4) لوحة الأدمن (admin.html)
const requestCards = document.querySelector("#request-cards");
if (requestCards) {
  function escapeHtml(value) {
    return String(value || "-")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");
  }

  function statusLabel(statusValue) {
    if (statusValue === "approved") return "تمت الموافقة";
    if (statusValue === "completed") return "مكتمل";
    if (statusValue === "rejected") return "مرفوض";
    return "قيد المراجعة";
  }

  function mergeRecords(cloudRecords) {
    const localRecords = getLocalRecords();
    const map = new Map();

    // السحابة أولاً كمرجع أساسي، ثم نضيف الحقول غير الفارغة من المحلي فقط
    cloudRecords.forEach((rec) => {
      if (!rec || !rec.id) return;
      map.set(rec.id, compactRecord({ ...rec, id: rec.id }));
    });

    localRecords.forEach((rec) => {
      if (!rec || !rec.id) return;
      const current = map.get(rec.id) || { id: rec.id };
      map.set(rec.id, { ...compactRecord(rec), ...current });
    });

    return Array.from(map.values()).sort((a, b) =>
      String(b.updatedAt || b.createdAt || "").localeCompare(String(a.updatedAt || a.createdAt || ""))
    );
  }

  function renderAdmin(records) {
    const totalEl = document.querySelector("#total-count");
    const pendingEl = document.querySelector("#pending-count");
    const approvedEl = document.querySelector("#approved-count");

    if (totalEl) totalEl.textContent = records.length;
    if (pendingEl) pendingEl.textContent = records.filter((item) => item.status === "pending").length;
    if (approvedEl) {
      approvedEl.textContent = records.filter(
        (item) => item.status === "approved" || item.status === "completed"
      ).length;
    }

    if (!records.length) {
      requestCards.innerHTML = '<div class="empty-state">لا توجد طلبات حالياً.</div>';
      return;
    }

    requestCards.innerHTML = records.map((record) => `
      <article class="request-card">
        <div class="request-card-head">
          <span class="status-badge status-${escapeHtml(record.status || "pending")}">${statusLabel(record.status)}</span>
          <strong>${escapeHtml(record.id)}</strong>
        </div>
        <dl class="request-details">
          <div><dt>الاسم الكامل</dt><dd>${escapeHtml(record.fullName)}</dd></div>
          <div><dt>اسم الكنية</dt><dd>${escapeHtml(record.nickname)}</dd></div>
          <div><dt>رقم الطلب</dt><dd>${escapeHtml(record.requestNumber)}</dd></div>
          <div><dt>رقم الهاتف</dt><dd>${escapeHtml(record.phone)}</dd></div>
          <div><dt>البريد الإلكتروني</dt><dd>${escapeHtml(record.email)}</dd></div>
          <div><dt>حساب MyBIAT</dt><dd>${record.hasAccount === "yes" ? "نعم" : record.hasAccount === "no" ? "لا" : "-"}</dd></div>
          <div><dt>الجائزة</dt><dd>${escapeHtml(record.prize)}</dd></div>
        </dl>
        <div class="admin-actions">
          <button type="button" class="approve-button" data-action="approved" data-id="${escapeHtml(record.id)}">موافقة</button>
          <button type="button" class="reject-button" data-action="rejected" data-id="${escapeHtml(record.id)}">رفض</button>
        </div>
      </article>
    `).join("");

    requestCards.querySelectorAll("[data-id]").forEach((button) => {
      button.addEventListener("click", async () => {
        const nextStatus = button.dataset.action;
        const id = button.dataset.id;
        button.disabled = true;

        const existing = mergeRecords(lastCloudRecords).find((item) => item.id === id) || { id };
        const updated = {
          ...existing,
          id,
          status: nextStatus,
          reviewedAt: new Date().toISOString(),
          updatedAt: new Date().toISOString()
        };

        await syncRequestToCloud(updated);
        renderAdmin(mergeRecords(lastCloudRecords));
      });
    });
  }

  let lastCloudRecords = [];

  function subscribeAdmin() {
    renderAdmin(mergeRecords(lastCloudRecords));
    if (!db) return;

    db.collection("requests").onSnapshot(
      (snapshot) => {
        lastCloudRecords = snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
        renderAdmin(mergeRecords(lastCloudRecords));
      },
      (err) => {
        console.error("Admin snapshot error:", err);
        renderAdmin(mergeRecords(lastCloudRecords));
      }
    );
  }

  subscribeAdmin();
  document.querySelector("#admin-refresh")?.addEventListener("click", subscribeAdmin);
}
