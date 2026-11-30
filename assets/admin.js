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

let fieldsCache = [];
let termsCache = [];

// جلوگیری از تزریق HTML
function esc(text) {
  const div = document.createElement("div");
  div.textContent = text == null ? "" : String(text);
  return div.innerHTML;
}

function fmtDate(iso) {
  return new Date(iso).toLocaleDateString("fa-IR");
}

function showMsg(el, text, isError) {
  el.textContent = text;
  el.className = "form-msg" + (isError ? " error" : " ok");
}

// ===== ۱. بررسی مدیر بودن =====
async function init() {
  const { data: { session } } = await sb.auth.getSession();

  if (!session) {
    window.location.href = "index.html";
    return;
  }

  const { data: profile, error } = await sb
    .from("profiles")
    .select("role, full_name")
    .eq("id", session.user.id)
    .single();

  if (error || !profile || profile.role !== "admin") {
    document.getElementById("denied").hidden = false;
    return;
  }

  document.getElementById("adminMain").hidden = false;
  document.getElementById("welcomeName").textContent =
    profile.full_name || session.user.email;

  await loadFields();
  loadRequests();
  loadTerms();
}

// ===== ۲. تب‌ها =====
document.querySelectorAll(".dash-tab").forEach(function (tab) {
  tab.addEventListener("click", function () {
    document.querySelectorAll(".dash-tab").forEach(function (t) {
      t.classList.toggle("active", t === tab);
    });
    document.querySelectorAll(".dash-panel[data-panel]").forEach(function (p) {
      p.hidden = p.dataset.panel !== tab.dataset.tab;
    });
  });
});

// ===== ۳. پرسش‌ها و درخواست‌ها =====
async function loadRequests() {
  const box = document.getElementById("adminRequests");

  const { data, error } = await sb
    .from("consultation_requests")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) {
    box.innerHTML = '<p class="muted">خطا: ' + esc(error.message) + "</p>";
    return;
  }

  if (!data.length) {
    box.innerHTML = '<p class="muted">هنوز درخواستی ثبت نشده است.</p>';
    return;
  }

  box.innerHTML = data.map(function (r) {
    const kindFa = r.kind === "question" ? "پرسش" : "بررسی پرونده";
    const statusOptions = Object.keys(STATUS_FA).map(function (k) {
      return '<option value="' + k + '"' + (k === r.status ? " selected" : "") + ">" +
        STATUS_FA[k] + "</option>";
    }).join("");

    return (
      '<article class="dash-item" data-id="' + r.id + '">' +
        '<div class="dash-item-head">' +
          "<strong>" + esc(r.subject) + "</strong>" +
          '<span class="status">' + (STATUS_FA[r.status] || esc(r.status)) + "</span>" +
        "</div>" +
        '<p class="muted small">' + kindFa + " · " + fmtDate(r.created_at) + "</p>" +
        "<p>" + esc(r.details) + "</p>" +
        '<div class="auth-form">' +
          "<label>وضعیت</label>" +
          '<select class="req-status">' + statusOptions + "</select>" +
          "<label>پاسخ وکیل</label>" +
          '<textarea class="req-answer" rows="4">' + esc(r.answer || "") + "</textarea>" +
          '<div class="admin-actions"><button class="btn small req-save">ذخیره پاسخ</button></div>' +
          '<p class="form-msg req-msg"></p>' +
        "</div>" +
      "</article>"
    );
  }).join("");
}

document.getElementById("adminRequests").addEventListener("click", async function (e) {
  const btn = e.target.closest(".req-save");
  if (!btn) return;

  const item = btn.closest(".dash-item");
  const msg = item.querySelector(".req-msg");
  const status = item.querySelector(".req-status").value;
  const answer = item.querySelector(".req-answer").value.trim();

  const { error } = await sb
    .from("consultation_requests")
    .update({
      status: status,
      answer: answer || null,
      updated_at: new Date().toISOString()
    })
    .eq("id", item.dataset.id);

  if (error) {
    showMsg(msg, "ذخیره انجام نشد: " + error.message, true);
    return;
  }
  showMsg(msg, "ذخیره شد.", false);
  loadRequests();
});

// ===== ۴. حوزه‌های حقوقی =====
async function loadFields() {
  const box = document.getElementById("fieldList");

  const { data, error } = await sb
    .from("legal_fields")
    .select("*")
    .order("sort_order", { ascending: true });

  if (error) {
    box.innerHTML = '<p class="muted">خطا: ' + esc(error.message) + "</p>";
    return;
  }

  fieldsCache = data;

  box.innerHTML = data.length
    ? data.map(function (f) {
        return (
          '<div class="dash-item admin-row" data-id="' + f.id + '">' +
            "<div><strong>" + esc(f.icon || "") + " " + esc(f.title) + "</strong> " +
              '<span class="muted small">(' + esc(f.slug) + ")</span>" +
              (f.is_published ? "" : ' <span class="status">منتشر نشده</span>') +
            "</div>" +
            '<div class="admin-actions">' +
              '<button class="btn tiny outline" data-act="edit-field">ویرایش</button>' +
              '<button class="btn tiny outline" data-act="del-field">حذف</button>' +
            "</div>" +
          "</div>"
        );
      }).join("")
    : '<p class="muted">هنوز حوزه‌ای ثبت نشده است.</p>';

  // به‌روز کردن لیست حوزه‌ها در فرم اصطلاحات
  const termField = document.getElementById("termField");
  termField.innerHTML = '<option value="">بدون حوزه</option>' +
    data.map(function (f) {
      return '<option value="' + f.id + '">' + esc(f.title) + "</option>";
    }).join("");
}

function resetFieldForm() {
  document.getElementById("fieldForm").reset();
  document.getElementById("fieldId").value = "";
  document.getElementById("fieldPublished").checked = true;
  document.getElementById("fieldOrder").value = 0;
}

document.getElementById("fieldReset").addEventListener("click", resetFieldForm);

document.getElementById("fieldForm").addEventListener("submit", async function (e) {
  e.preventDefault();
  const msg = document.getElementById("fieldMsg");
  const id = document.getElementById("fieldId").value;

  const payload = {
    slug: document.getElementById("fieldSlug").value.trim(),
    title: document.getElementById("fieldTitle").value.trim(),
    description: document.getElementById("fieldDesc").value.trim(),
    icon: document.getElementById("fieldIcon").value.trim(),
    sort_order: Number(document.getElementById("fieldOrder").value) || 0,
    is_published: document.getElementById("fieldPublished").checked
  };

  const query = id
    ? sb.from("legal_fields").update(payload).eq("id", id)
    : sb.from("legal_fields").insert(payload);

  const { error } = await query;

  if (error) {
    showMsg(msg, "ذخیره انجام نشد: " + error.message, true);
    return;
  }
  showMsg(msg, "حوزه ذخیره شد.", false);
  resetFieldForm();
  await loadFields();
});

document.getElementById("fieldList").addEventListener("click", async function (e) {
  const btn = e.target.closest("button");
  if (!btn) return;
  const row = btn.closest(".admin-row");
  const field = fieldsCache.find(function (f) { return f.id === row.dataset.id; });
  if (!field) return;

  if (btn.dataset.act === "edit-field") {
    document.getElementById("fieldId").value = field.id;
    document.getElementById("fieldSlug").value = field.slug;
    document.getElementById("fieldTitle").value = field.title;
    document.getElementById("fieldDesc").value = field.description || "";
    document.getElementById("fieldIcon").value = field.icon || "";
    document.getElementById("fieldOrder").value = field.sort_order;
    document.getElementById("fieldPublished").checked = field.is_published;
    document.getElementById("fieldForm").scrollIntoView({ behavior: "smooth" });
  }

  if (btn.dataset.act === "del-field") {
    if (!confirm("این حوزه حذف شود؟ اصطلاحات مرتبط بی‌حوزه می‌شوند.")) return;
    const { error } = await sb.from("legal_fields").delete().eq("id", field.id);
    if (error) {
      alert("حذف انجام نشد: " + error.message);
      return;
    }
    await loadFields();
  }
});

// ===== ۵. دیکشنری =====
async function loadTerms() {
  const box = document.getElementById("termList");

  const { data, error } = await sb
    .from("glossary_terms")
    .select("*")
    .order("sort_order", { ascending: true });

  if (error) {
    box.innerHTML = '<p class="muted">خطا: ' + esc(error.message) + "</p>";
    return;
  }

  termsCache = data;

  box.innerHTML = data.length
    ? data.map(function (t) {
        const field = fieldsCache.find(function (f) { return f.id === t.field_id; });
        return (
          '<div class="dash-item admin-row" data-id="' + t.id + '">' +
            "<div><strong>" + esc(t.term) + "</strong> " +
              '<span class="muted small">(' + esc(field ? field.title : "بدون حوزه") + ")</span>" +
              (t.is_published ? "" : ' <span class="status">منتشر نشده</span>') +
            "</div>" +
            '<div class="admin-actions">' +
              '<button class="btn tiny outline" data-act="edit-term">ویرایش</button>' +
              '<button class="btn tiny outline" data-act="del-term">حذف</button>' +
            "</div>" +
          "</div>"
        );
      }).join("")
    : '<p class="muted">هنوز اصطلاحی ثبت نشده است.</p>';
}

function resetTermForm() {
  document.getElementById("termForm").reset();
  document.getElementById("termId").value = "";
  document.getElementById("termPublished").checked = true;
  document.getElementById("termOrder").value = 0;
}

document.getElementById("termReset").addEventListener("click", resetTermForm);

document.getElementById("termForm").addEventListener("submit", async function (e) {
  e.preventDefault();
  const msg = document.getElementById("termMsg");
  const id = document.getElementById("termId").value;

  const payload = {
    field_id: document.getElementById("termField").value || null,
    term: document.getElementById("termText").value.trim(),
    definition: document.getElementById("termDef").value.trim(),
    sort_order: Number(document.getElementById("termOrder").value) || 0,
    is_published: document.getElementById("termPublished").checked,
    updated_at: new Date().toISOString()
  };

  const query = id
    ? sb.from("glossary_terms").update(payload).eq("id", id)
    : sb.from("glossary_terms").insert(payload);

  const { error } = await query;

  if (error) {
    showMsg(msg, "ذخیره انجام نشد: " + error.message, true);
    return;
  }
  showMsg(msg, "اصطلاح ذخیره شد.", false);
  resetTermForm();
  loadTerms();
});

document.getElementById("termList").addEventListener("click", async function (e) {
  const btn = e.target.closest("button");
  if (!btn) return;
  const row = btn.closest(".admin-row");
  const term = termsCache.find(function (t) { return t.id === row.dataset.id; });
  if (!term) return;

  if (btn.dataset.act === "edit-term") {
    document.getElementById("termId").value = term.id;
    document.getElementById("termField").value = term.field_id || "";
    document.getElementById("termText").value = term.term;
    document.getElementById("termDef").value = term.definition;
    document.getElementById("termOrder").value = term.sort_order;
    document.getElementById("termPublished").checked = term.is_published;
    document.getElementById("termForm").scrollIntoView({ behavior: "smooth" });
  }

  if (btn.dataset.act === "del-term") {
    if (!confirm("این اصطلاح حذف شود؟")) return;
    const { error } = await sb.from("glossary_terms").delete().eq("id", term.id);
    if (error) {
      alert("حذف انجام نشد: " + error.message);
      return;
    }
    loadTerms();
  }
});

// ===== ۶. خروج =====
document.getElementById("logoutBtn").addEventListener("click", async function () {
  await sb.auth.signOut();
  window.location.href = "index.html";
});
// ===== ۷. افزودن سریع حوزه از داخل فرم اصطلاحات =====
document.getElementById("quickFieldBtn").addEventListener("click", async function () {
  const msg = document.getElementById("quickFieldMsg");
  const titleInput = document.getElementById("quickFieldTitle");
  const title = titleInput.value.trim();

  if (!title) {
    showMsg(msg, "عنوان حوزه را وارد کن.", true);
    return;
  }

  const { data, error } = await sb
    .from("legal_fields")
    .insert({
      slug: "field-" + Date.now(),
      title: title,
      sort_order: fieldsCache.length + 1,
      is_published: true
    })
    .select()
    .single();

  if (error) {
    showMsg(msg, "افزودن انجام نشد: " + error.message, true);
    return;
  }

  titleInput.value = "";
  showMsg(msg, "حوزه اضافه شد و در لیست انتخاب شده است.", false);
  await loadFields();
  document.getElementById("termField").value = data.id;
});
init();