// ===== ۰. اتصال =====
const sb = window.supabase.createClient(
  window.APP_CONFIG.SUPABASE_URL,
  window.APP_CONFIG.SUPABASE_KEY
);

const STATUS_FA = {
  pending: "در انتظار بررسی",
  in_progress: "در حال بررسی",
  answered: "پاسخ داده شد",
  closed: "بسته شد"
};

// جلوگیری از تزریق HTML
function esc(text) {
  const div = document.createElement("div");
  div.textContent = text == null ? "" : String(text);
  return div.innerHTML;
}

function fmtDate(iso) {
  return new Date(iso).toLocaleDateString("fa-IR");
}

// ===== ۱. بررسی ورود =====
async function init() {
  const { data: { session } } = await sb.auth.getSession();

  if (!session) {
    window.location.href = "index.html";
    return;
  }

  const user = session.user;
  document.getElementById("welcomeName").textContent =
    user.user_metadata.full_name || user.email;

  loadRequests(user.id);
  loadAi(user.id);
}

// ===== ۲. پرسش‌ها و درخواست‌ها =====
async function loadRequests(userId) {
  const box = document.getElementById("requestList");

  const { data, error } = await sb
    .from("consultation_requests")
    .select("id, kind, subject, details, status, answer, created_at")
    .eq("user_id", userId)
    .order("created_at", { ascending: false });

  if (error) {
    box.innerHTML = '<p class="muted">خطا در دریافت اطلاعات: ' + esc(error.message) + "</p>";
    return;
  }

  if (!data.length) {
    box.innerHTML = '<p class="muted">هنوز درخواستی ثبت نکرده‌ای.</p>';
    return;
  }

  box.innerHTML = data.map(function (r) {
    const kindFa = r.kind === "question" ? "پرسش" : "بررسی پرونده";
    const answerBlock = r.answer
      ? '<div class="answer-box"><strong>پاسخ وکیل:</strong><p>' + esc(r.answer) + "</p></div>"
      : "";
    return (
      '<article class="dash-item">' +
        '<div class="dash-item-head">' +
          "<strong>" + esc(r.subject) + "</strong>" +
          '<span class="status">' + (STATUS_FA[r.status] || esc(r.status)) + "</span>" +
        "</div>" +
        '<p class="muted small">' + kindFa + " · " + fmtDate(r.created_at) + "</p>" +
        "<p>" + esc(r.details) + "</p>" +
        answerBlock +
      "</article>"
    );
  }).join("");
}

// ===== ۳. گفت‌وگوهای عادل =====
async function loadAi(userId) {
  const box = document.getElementById("aiList");

  const { data, error } = await sb
    .from("ai_conversations")
    .select("id, title, created_at")
    .eq("user_id", userId)
    .order("created_at", { ascending: false });

  if (error) {
    box.innerHTML = '<p class="muted">خطا در دریافت اطلاعات: ' + esc(error.message) + "</p>";
    return;
  }

  if (!data.length) {
    box.innerHTML = '<p class="muted">هنوز گفت‌وگویی با عادل ثبت نشده است.</p>';
    return;
  }

  box.innerHTML = data.map(function (c) {
    return (
      '<details class="dash-item">' +
        "<summary>" + esc(c.title || "گفت‌وگوی بی‌عنوان") +
        ' <span class="muted small">' + fmtDate(c.created_at) + "</span></summary>" +
        '<div class="chat-messages" data-conv="' + esc(c.id) + '">' +
          '<p class="muted">در حال بارگذاری…</p>' +
        "</div>" +
      "</details>"
    );
  }).join("");

  box.querySelectorAll("details").forEach(function (d) {
    d.addEventListener("toggle", function () {
      if (d.open) loadMessages(d.querySelector(".chat-messages"));
    });
  });
}

async function loadMessages(el) {
  if (el.dataset.loaded) return;

  const { data, error } = await sb
    .from("ai_messages")
    .select("role, content, created_at")
    .eq("conversation_id", el.dataset.conv)
    .order("created_at", { ascending: true });

  if (error) {
    el.innerHTML = '<p class="muted">خطا: ' + esc(error.message) + "</p>";
    return;
  }

  el.innerHTML = data.length
    ? data.map(function (m) {
        return '<div class="bubble ' + (m.role === "user" ? "mine" : "") + '">' + esc(m.content) + "</div>";
      }).join("")
    : '<p class="muted">پیامی ثبت نشده است.</p>';

  el.dataset.loaded = "1";
}

// ===== ۴. تب‌ها =====
document.querySelectorAll(".dash-tab").forEach(function (tab) {
  tab.addEventListener("click", function () {
    document.querySelectorAll(".dash-tab").forEach(function (t) {
      t.classList.toggle("active", t === tab);
    });
    document.querySelectorAll(".dash-panel").forEach(function (p) {
      p.hidden = p.dataset.panel !== tab.dataset.tab;
    });
  });
});

// ===== ۵. ارسال پرسش جدید =====
document.getElementById("newForm").addEventListener("submit", async function (e) {
  e.preventDefault();
  const msg = document.getElementById("reqMsg");

  const { data: { session } } = await sb.auth.getSession();
  if (!session) {
    window.location.href = "index.html";
    return;
  }

  msg.textContent = "در حال ارسال…";
  msg.className = "form-msg";

  const { error } = await sb.from("consultation_requests").insert({
    user_id: session.user.id,
    kind: document.getElementById("reqKind").value,
    subject: document.getElementById("reqSubject").value.trim(),
    details: document.getElementById("reqDetails").value.trim()
  });

  if (error) {
    msg.textContent = "ارسال انجام نشد: " + error.message;
    msg.className = "form-msg error";
    return;
  }

  e.target.reset();
  msg.textContent = "درخواست ثبت شد. پاسخ آن در همین بخش نمایش داده می‌شود.";
  msg.className = "form-msg ok";
  loadRequests(session.user.id);
});

// ===== ۶. خروج =====
document.getElementById("logoutBtn").addEventListener("click", async function () {
  await sb.auth.signOut();
  window.location.href = "index.html";
});

init();