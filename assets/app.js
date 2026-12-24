// ===== ۰. اتصال به Supabase =====
const sb = window.supabase.createClient(
  window.APP_CONFIG.SUPABASE_URL,
  window.APP_CONFIG.SUPABASE_KEY
);

// ===== ۱. نور دنبال موس روی کارت‌ها =====
document.querySelectorAll(".card").forEach(function (card) {
  card.addEventListener("mousemove", function (event) {
    const rect = card.getBoundingClientRect();
    card.style.setProperty("--mx", (event.clientX - rect.left) + "px");
    card.style.setProperty("--my", (event.clientY - rect.top) + "px");
  });
});

// ===== ۲. نمایش و بستن بیوگرافی مشاور =====
const bioBtn = document.getElementById("bioBtn");
const bioText = document.getElementById("bioText");

bioBtn.addEventListener("click", function () {
  bioText.hidden = !bioText.hidden;
  bioBtn.setAttribute("aria-expanded", String(!bioText.hidden));
  bioBtn.textContent = bioText.hidden ? "بیوگرافی مشاور" : "بستن بیوگرافی";
});

// ===== ۳. دیکشنری: جست‌وجو و فیلتر =====
const termSearch = document.getElementById("termSearch");
const filterBtns = document.querySelectorAll(".filter-btn");
const terms = document.querySelectorAll(".term");
const noResult = document.getElementById("noResult");
let currentCat = "";

function applyFilter() {
  const query = termSearch.value.trim();
  let shown = 0;

  terms.forEach(function (term) {
    const matchCat = !currentCat || term.dataset.cat === currentCat;
    const matchText = !query || term.textContent.includes(query);
    const visible = matchCat && matchText;
    term.hidden = !visible;
    if (visible) shown++;
  });

  noResult.hidden = shown > 0;
}

termSearch.addEventListener("input", applyFilter);

filterBtns.forEach(function (btn) {
  btn.addEventListener("click", function () {
    currentCat = btn.dataset.cat;
    filterBtns.forEach(function (b) {
      b.classList.toggle("active", b === btn);
    });
    applyFilter();
  });
});

// ===== ۴. کلیک روی حوزه: فیلتر دیکشنری و رفتن به آن بخش =====
document.querySelectorAll(".field-card").forEach(function (card) {
  card.addEventListener("click", function () {
    currentCat = card.dataset.cat;
    filterBtns.forEach(function (b) {
      b.classList.toggle("active", b.dataset.cat === currentCat);
    });
    applyFilter();
    document.getElementById("glossary").scrollIntoView({ behavior: "smooth" });
  });
});

// ===== ۵. ورود و ثبت‌نام =====
const accountBtn = document.getElementById("accountBtn");
const authModal = document.getElementById("authModal");
const authView = document.getElementById("authView");
const accountView = document.getElementById("accountView");
const authMsg = document.getElementById("authMsg");
const userName = document.getElementById("userName");
const loginForm = document.getElementById("loginForm");
const signupForm = document.getElementById("signupForm");

function openModal() {
  authModal.hidden = false;
  document.body.style.overflow = "hidden";
}

function closeModal() {
  authModal.hidden = true;
  document.body.style.overflow = "";
  setMsg("");
}

function setMsg(text, isError) {
  authMsg.textContent = text;
  authMsg.className = "form-msg" + (isError ? " error" : (text ? " ok" : ""));
}

function translateError(msg) {
  const map = {
    "Invalid login credentials": "ایمیل یا رمز عبور اشتباه است.",
    "Email not confirmed": "ایمیل هنوز تأیید نشده است. لینک تأیید را بررسی کن.",
    "User already registered": "این ایمیل قبلاً ثبت شده است.",
    "Password should be at least 6 characters.": "رمز عبور باید حداقل ۶ کاراکتر باشد.",
    "Unable to validate email address: invalid format": "فرمت ایمیل درست نیست."
  };
  return map[msg] || msg;
}

accountBtn.addEventListener("click", openModal);

document.querySelectorAll("[data-close]").forEach(function (el) {
  el.addEventListener("click", closeModal);
});

document.addEventListener("keydown", function (e) {
  if (e.key === "Escape" && !authModal.hidden) closeModal();
});

// تب‌های ورود و ثبت‌نام
document.querySelectorAll(".auth-tab").forEach(function (tab) {
  tab.addEventListener("click", function () {
    document.querySelectorAll(".auth-tab").forEach(function (t) {
      t.classList.toggle("active", t === tab);
    });
    loginForm.hidden = tab.dataset.tab !== "login";
    signupForm.hidden = tab.dataset.tab !== "signup";
    setMsg("");
  });
});

// ورود
loginForm.addEventListener("submit", async function (e) {
  e.preventDefault();
  const f = e.target;
  setMsg("در حال ورود…");

  const { error } = await sb.auth.signInWithPassword({
    email: f.email.value.trim(),
    password: f.password.value
  });

  if (error) {
    setMsg("ورود انجام نشد: " + translateError(error.message), true);
    return;
  }
  f.reset();
  closeModal();
});

// ثبت‌نام
signupForm.addEventListener("submit", async function (e) {
  e.preventDefault();
  const f = e.target;
  const name = f.fullName.value.trim();
  const email = f.email.value.trim();
  const password = f.password.value;

  if (password.length < 6) {
    setMsg("رمز عبور باید حداقل ۶ کاراکتر باشد.", true);
    return;
  }

  setMsg("در حال ساخت حساب…");

  const { data, error } = await sb.auth.signUp({
    email: email,
    password: password,
    options: { data: { full_name: name } }
  });

  if (error) {
    setMsg("ثبت‌نام انجام نشد: " + translateError(error.message), true);
    return;
  }

  f.reset();
  // اگر تأیید ایمیل فعال باشد، session خالی است
  if (!data.session) {
    setMsg("حساب ساخته شد. لینک تأیید را در ایمیلت بررسی کن.");
    return;
  }
  closeModal();
});

// خروج
document.getElementById("logoutBtn").addEventListener("click", async function () {
  await sb.auth.signOut();
  closeModal();
});

// نمایش وضعیت ورود در دکمه هدر و داخل پنجره
function renderAuthState(session) {
  if (session) {
    const name = session.user.user_metadata.full_name || session.user.email;
    accountBtn.textContent = name;
    userName.textContent = name;
    authView.hidden = true;
    accountView.hidden = false;
  } else {
    accountBtn.textContent = "ورود / حساب کاربری";
    authView.hidden = false;
    accountView.hidden = true;
  }
}

sb.auth.onAuthStateChange(function (_event, session) {
  renderAuthState(session);
});
