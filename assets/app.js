
// ==========================================
// 1. اتصال به Supabase
// ==========================================

const sb = window.supabase.createClient(
  window.APP_CONFIG.SUPABASE_URL,
  window.APP_CONFIG.SUPABASE_KEY
);

// ==========================================
// 2. ابزارهای عمومی
// ==========================================

const $ = (id) => document.getElementById(id);

function showElement(element) {
  if (element) element.hidden = false;
}

function hideElement(element) {
  if (element) element.hidden = true;
}

async function getCurrentUser() {
  const { data, error } = await sb.auth.getUser();
  if (error) return null;
  return data.user;
}

// ==========================================
// 3. افکت کارت‌ها
// ==========================================

document.querySelectorAll(".card").forEach((card) => {
  card.addEventListener("mousemove", (event) => {
    const rect = card.getBoundingClientRect();

    card.style.setProperty("--mx", `${event.clientX - rect.left}px`);
    card.style.setProperty("--my", `${event.clientY - rect.top}px`);
  });
});

// ==========================================
// 4. بیوگرافی مشاور
// ==========================================

const bioBtn = $("bioBtn");
const bioText = $("bioText");

if (bioBtn && bioText) {
  bioBtn.addEventListener("click", () => {
    bioText.hidden = !bioText.hidden;

    bioBtn.setAttribute(
      "aria-expanded",
      String(!bioText.hidden)
    );

    bioBtn.textContent = bioText.hidden
      ? "بیوگرافی مشاور"
      : "بستن بیوگرافی";
  });
}

// ==========================================
// 5. دیکشنری حقوقی
// ==========================================

const termSearch = $("termSearch");
const filterBtns = document.querySelectorAll(".filter-btn");
const terms = document.querySelectorAll(".term");
const noResult = $("noResult");

let currentCat = "";

function applyFilter() {
  if (!termSearch || !noResult) return;

  const query = termSearch.value.trim();
  let shown = 0;

  terms.forEach((term) => {
    const matchCat =
      !currentCat || term.dataset.cat === currentCat;

    const matchText =
      !query || term.textContent.includes(query);

    const visible = matchCat && matchText;

    term.hidden = !visible;

    if (visible) shown++;
  });

  noResult.hidden = shown > 0;
}

if (termSearch) {
  termSearch.addEventListener("input", applyFilter);
}

filterBtns.forEach((btn) => {
  btn.addEventListener("click", () => {
    currentCat = btn.dataset.cat || "";

    filterBtns.forEach((item) => {
      item.classList.toggle("active", item === btn);
    });

    applyFilter();
  });
});

document.querySelectorAll(".field-card").forEach((card) => {
  card.addEventListener("click", () => {
    currentCat = card.dataset.cat || "";

    filterBtns.forEach((btn) => {
      btn.classList.toggle(
        "active",
        btn.dataset.cat === currentCat
      );
    });

    applyFilter();

    $("glossary")?.scrollIntoView({
      behavior: "smooth"
    });
  });
});

// ==========================================
// 6. ورود و ثبت‌نام
// ==========================================

const accountBtn = $("accountBtn");
const authModal = $("authModal");
const authView = $("authView");
const accountView = $("accountView");
const authMsg = $("authMsg");
const userName = $("userName");
const loginForm = $("loginForm");
const signupForm = $("signupForm");

function setAuthMessage(message, isError = false) {
  if (!authMsg) return;

  authMsg.textContent = message;
  authMsg.className =
    "form-msg" + (isError ? " error" : message ? " ok" : "");
}

function openAuthModal() {
  showElement(authModal);
  document.body.style.overflow = "hidden";
}

function closeAuthModal() {
  hideElement(authModal);
  document.body.style.overflow = "";
  setAuthMessage("");
}

function translateError(message) {
  const errors = {
    "Invalid login credentials":
      "ایمیل یا رمز عبور اشتباه است.",

    "Email not confirmed":
      "ایمیل هنوز تأیید نشده است. لینک تأیید را بررسی کن.",

    "User already registered":
      "این ایمیل قبلاً ثبت شده است."
  };

  return errors[message] || message;
}

accountBtn?.addEventListener("click", openAuthModal);

document.querySelectorAll("[data-close]").forEach((element) => {
  element.addEventListener("click", closeAuthModal);
});

document.addEventListener("keydown", (event) => {
  if (event.key !== "Escape") return;

  if (authModal && !authModal.hidden) closeAuthModal();
  if ($("adelModal") && !$("adelModal").hidden) closeAdelModal();
  if ($("lawyerModal") && !$("lawyerModal").hidden) closeLawyerModal();
});

// تب‌های ورود و ثبت‌نام
document.querySelectorAll(".auth-tab").forEach((tab) => {
  tab.addEventListener("click", () => {
    document.querySelectorAll(".auth-tab").forEach((item) => {
      item.classList.toggle("active", item === tab);
    });

    if (loginForm) loginForm.hidden = tab.dataset.tab !== "login";
    if (signupForm) signupForm.hidden = tab.dataset.tab !== "signup";

    setAuthMessage("");
  });
});

// ورود
loginForm?.addEventListener("submit", async (event) => {
  event.preventDefault();

  const form = event.currentTarget;

  setAuthMessage("در حال ورود...");

  const { error } = await sb.auth.signInWithPassword({
    email: form.email.value.trim(),
    password: form.password.value
  });

  if (error) {
    setAuthMessage(
      translateError(error.message),
      true
    );
    return;
  }

  form.reset();
  closeAuthModal();
});

// ثبت‌نام
signupForm?.addEventListener("submit", async (event) => {
  event.preventDefault();

  const form = event.currentTarget;

  const name = form.fullName.value.trim();
  const email = form.email.value.trim();
  const password = form.password.value;

  if (password.length < 6) {
    setAuthMessage("رمز عبور باید حداقل ۶ کاراکتر باشد.", true);
    return;
  }

  setAuthMessage("در حال ساخت حساب...");

  const { data, error } = await sb.auth.signUp({
    email,
    password,
    options: {
      data: {
        full_name: name
      }
    }
  });

  if (error) {
    setAuthMessage(
      translateError(error.message),
      true
    );
    return;
  }

  form.reset();

  if (!data.session) {
    setAuthMessage(
      "حساب ساخته شد. لینک تأیید را در ایمیلت بررسی کن."
    );
    return;
  }

  closeAuthModal();
});

// خروج
$("logoutBtn")?.addEventListener("click", async () => {
  const { error } = await sb.auth.signOut();

  if (error) {
    setAuthMessage(error.message, true);
    return;
  }

  closeAuthModal();
});

// نمایش وضعیت حساب
function renderAuthState(session) {
  if (!accountBtn) return;

  if (session) {
    const name =
      session.user.user_metadata?.full_name ||
      session.user.email;

    accountBtn.textContent = name;

    if (userName) userName.textContent = name;

    hideElement(authView);
    showElement(accountView);
  } else {
    accountBtn.textContent = "ورود / حساب کاربری";

    showElement(authView);
    hideElement(accountView);
  }
}

sb.auth.onAuthStateChange((_event, session) => {
  renderAuthState(session);
});

// ==========================================
// 7. پنجره عادل
// ==========================================

const adelModal = $("adelModal");
const adelMessages = $("adelMessages");
const adelForm = $("adelForm");
const adelInput = $("adelInput");
const adelStatus = $("adelStatus");
const adelSendBtn = $("adelSendBtn");

let currentConversationId = null;

function openAdelModal() {
  showElement(adelModal);
  document.body.style.overflow = "hidden";

  adelInput?.focus();
}

function closeAdelModal() {
  hideElement(adelModal);
  document.body.style.overflow = "";
}

$("openAdelBtn")?.addEventListener("click", () => {
  window.location.href = "adel.html";
});

$("openAdelServiceBtn")?.addEventListener("click", () => {
  window.location.href = "adel.html";
});

function addAdelMessage(message, role = "assistant") {
  if (!adelMessages) return;

  const bubble = document.createElement("div");

  bubble.className =
    "bubble" + (role === "user" ? " mine" : "");

  // نمایش امن متن؛ بدون اجرای HTML
  bubble.textContent = message;

  adelMessages.appendChild(bubble);

  adelMessages.scrollTop = adelMessages.scrollHeight;
}

function setAdelStatus(message, isError = false) {
  if (!adelStatus) return;

  adelStatus.textContent = message;
  adelStatus.classList.toggle("error", isError);
}

adelForm?.addEventListener("submit", async (event) => {
  event.preventDefault();

  const message = adelInput?.value.trim();

  if (!message) return;

  const user = await getCurrentUser();

  if (!user) {
    closeAdelModal();
    openAuthModal();
    setAuthMessage("برای استفاده از عادل ابتدا وارد حساب کاربری شو.");
    return;
  }

  addAdelMessage(message, "user");

  adelInput.value = "";
  adelInput.disabled = true;

  if (adelSendBtn) adelSendBtn.disabled = true;

  setAdelStatus("عادل در حال بررسی پرسش شماست...");

  try {
    const { data, error } = await sb.functions.invoke(
      "ask-adel",
      {
        body: {
          message,
          conversationId: currentConversationId
        }
      }
    );

    if (error) throw error;

    if (data?.conversationId) {
      currentConversationId = data.conversationId;
    }

    const answer =
      data?.answer ||
      data?.reply ||
      data?.response ||
      data?.message;

    if (!answer) {
      throw new Error("پاسخی از سرور دریافت نشد.");
    }

    addAdelMessage(answer, "assistant");
    setAdelStatus("");

  } catch (error) {
    console.error("Adel error:", error);

    setAdelStatus(
      "دریافت پاسخ با مشکل مواجه شد. لطفاً دوباره تلاش کن.",
      true
    );

  } finally {
    adelInput.disabled = false;

    if (adelSendBtn) adelSendBtn.disabled = false;

    adelInput.focus();
  }
});

// ==========================================
// 8. درخواست بررسی توسط وکیل
// ==========================================

const lawyerModal = $("lawyerModal");
const lawyerForm = $("lawyerForm");
const lawyerStatus = $("lawyerStatus");

function openLawyerModal() {
  showElement(lawyerModal);
  document.body.style.overflow = "hidden";
}

function closeLawyerModal() {
  hideElement(lawyerModal);
  document.body.style.overflow = "";
}

$("openLawyerBtn")?.addEventListener("click", openLawyerModal);
$("openLawyerServiceBtn")?.addEventListener("click", openLawyerModal);
$("openLawyerProfileBtn")?.addEventListener("click", openLawyerModal);

$("closeAdelBtn")?.addEventListener("click", closeAdelModal);
document.querySelectorAll("[data-close-adel]").forEach((element) => {
  element.addEventListener("click", closeAdelModal);
});
$("closeLawyerBtn")?.addEventListener("click", closeLawyerModal);

function setLawyerStatus(message, isError = false) {
  if (!lawyerStatus) return;

  lawyerStatus.textContent = message;
  lawyerStatus.classList.toggle("error", isError);
}

lawyerForm?.addEventListener("submit", async (event) => {
  event.preventDefault();

  const user = await getCurrentUser();

  if (!user) {
    closeLawyerModal();
    openAuthModal();
    setAuthMessage(
      "برای ثبت درخواست ابتدا وارد حساب کاربری شو."
    );
    return;
  }

  const subject = $("lawyerSubject")?.value.trim();
  const category = $("lawyerCategory")?.value;
  const description = $("lawyerDescription")?.value.trim();

  if (!subject || !description) {
    setLawyerStatus("لطفاً اطلاعات درخواست را کامل کن.", true);
    return;
  }

  setLawyerStatus("در حال ثبت درخواست...");

  const { error } = await sb
    .from("consultation_requests")
    .insert({
      user_id: user.id,
      kind: "review",
      subject,
      details:
        "حوزه حقوقی: " + (category || "مشخص نشده") +
        "\n\nشرح درخواست:\n" + description
    });

  if (error) {
    console.error("Lawyer request error:", error);

    setLawyerStatus(
      "ثبت درخواست انجام نشد. لطفاً دوباره تلاش کن.",
      true
    );

    return;
  }

  lawyerForm.reset();

  setLawyerStatus(
    "درخواست شما با موفقیت ثبت شد."
  );
});

// ==========================================
// 9. راه‌اندازی اولیه
// ==========================================

async function initializeApp() {
  const { data, error } = await sb.auth.getSession();

  if (error) {
    console.error("Session error:", error);
    return;
  }

  renderAuthState(data.session);
}

initializeApp();
