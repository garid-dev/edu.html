// auth.js: EduPulse x Supabase
//  1) p02.html-ийн нэвтрэх/бүртгүүлэх маягтыг Supabase-тэй холбоно
//  2) Header дээрх "Нэвтрэх" холбоосыг нэвтэрсэн үед "Гарах" болгоно
//  3) requireRole(): хуудсыг нэвтрэлт/эрхээр хамгаална
// Хуудас бүрийн <head> дотор script.js-ийн дараа нэмнэ:
//   <script type="module" src="../auth.js"></script>
import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm";

// Supabase төслийн URL ба publishable key (нийтэд харагдахад аюулгүй).
// Secret key (sb_secret_...)-г энд хэзээ ч бүү тавь.
const SUPABASE_URL = "https://wtwyejbskkpbzyhehuno.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_HR-gV6YDLmoOgrndYy28fQ_MoSlEqO5";

// Хуудсууд нэг хавтсанд байгаа тул нэрээр нь холбоно
const LOGIN_PAGE = "p02.html";
const HOME_PAGE = "p01.html";
const REMEMBER_KEY = "ep-remember";

// ---------- Сешн хадгалалт ("Намайг санах") ----------
// Идэвхтэй бол сешн localStorage-д (хөтөч хаасны дараа ч үлдэнэ),
// идэвхгүй бол sessionStorage-д (таб хаахад дуусна) хадгалагдана.
const keepSession = () => localStorage.getItem(REMEMBER_KEY) !== "0";

const storage = {
  getItem: (key) => localStorage.getItem(key) ?? sessionStorage.getItem(key),
  setItem: (key, value) => {
    const [target, other] = keepSession()
      ? [localStorage, sessionStorage]
      : [sessionStorage, localStorage];
    target.setItem(key, value);
    other.removeItem(key);
  },
  removeItem: (key) => {
    localStorage.removeItem(key);
    sessionStorage.removeItem(key);
  },
};

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: { storage, persistSession: true, autoRefreshToken: true },
});

// ---------- Алдааны мессеж (монголоор) ----------
const ERROR_TEXT = {
  invalid_credentials: "И-мэйл эсвэл нууц үг буруу байна.",
  email_not_confirmed:
    "И-мэйл хаяг баталгаажаагүй байна. Шуудангаа шалгана уу.",
  user_already_exists: "Энэ и-мэйлээр бүртгэл аль хэдийн үүссэн байна.",
  weak_password: "Нууц үг хэт сул байна. Хамгийн багадаа 6 тэмдэгт оруулна уу.",
  validation_failed: "И-мэйл хаяг буруу байна.",
  signup_disabled: "Одоогоор шинэ бүртгэл хаалттай байна.",
  over_request_rate_limit:
    "Хэт олон хүсэлт илгээлээ. Түр хүлээгээд дахин оролдоно уу.",
  over_email_send_rate_limit:
    "Хэт олон и-мэйл илгээлээ. Түр хүлээгээд дахин оролдоно уу.",
};

function explain(err) {
  if (err?.name === "AuthRetryableFetchError") {
    return "Сервертэй холбогдож чадсангүй. Интернэт холболтоо шалгана уу.";
  }
  return (
    ERROR_TEXT[err?.code] || err?.message || "Алдаа гарлаа. Дахин оролдоно уу."
  );
}

// ---------- Бүртгүүлэх / нэвтрэх / гарах ----------
export async function signUp(email, password, fullName = "") {
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: { full_name: fullName },
      emailRedirectTo: new URL(LOGIN_PAGE, window.location.href).href,
    },
  });
  if (error) throw error;

  // И-мэйл баталгаажуулалт асаалттай үед бүртгэлтэй и-мэйл алдаа буцаахгүй,
  // харин identities нь хоосон байдаг
  if (
    data.user &&
    Array.isArray(data.user.identities) &&
    data.user.identities.length === 0
  ) {
    const err = new Error("User already registered");
    err.code = "user_already_exists";
    throw err;
  }
  return data; // data.session === null бол и-мэйл баталгаажуулалт хэрэгтэй
}

export async function signIn(email, password) {
  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password,
  });
  if (error) throw error;
  return data;
}

export async function signOut() {
  await supabase.auth.signOut({ scope: "local" });
  location.replace(LOGIN_PAGE);
}

// ---------- Профайл, роль ----------
// Нэвтэрсэн хэрэглэгчийн { id, email, full_name, role }. Нэвтрээгүй бол null.
export async function getProfile() {
  const {
    data: { session },
  } = await supabase.auth.getSession();
  if (!session) return null;

  const { data, error } = await supabase
    .from("profiles")
    .select("id, email, full_name, role")
    .eq("id", session.user.id)
    .single();
  if (error) throw error;
  return data;
}

// data-roles="teacher admin" гэсэн элементийг зөвхөн тухайн ролид харуулна
export function applyRoleVisibility(role) {
  document.querySelectorAll("[data-roles]").forEach((el) => {
    const allowed = el.dataset.roles.split(/\s+/).filter(Boolean);
    el.style.display = allowed.includes(role) ? "" : "none";
  });
}

// ---------- Хуудас хамгаалах ----------
// requireRole()                    -> нэвтэрсэн хэн ч орно
// requireRole(['teacher','admin']) -> зөвхөн багш, admin орно
// Хамгаалах хуудсын <body style="visibility:hidden"> байх ёстой.
// Амжилттай бол профайлыг буцааж, хуудсыг харуулна.
export async function requireRole(allowedRoles = null) {
  let profile;
  try {
    profile = await getProfile();
  } catch (err) {
    console.error("Профайл уншиж чадсангүй:", err);
    alert("Профайл уншиж чадсангүй. Дараа дахин оролдоно уу.");
    location.replace(HOME_PAGE);
    return null;
  }

  if (!profile) {
    location.replace(LOGIN_PAGE);
    return null;
  }

  if (allowedRoles && !allowedRoles.includes(profile.role)) {
    alert("Танд энэ хуудсыг үзэх эрх байхгүй байна.");
    location.replace(HOME_PAGE);
    return null;
  }

  // Өөр табаас гарах эсвэл сешн дуусахад нэвтрэх хуудас руу буцаана
  supabase.auth.onAuthStateChange((event) => {
    if (event === "SIGNED_OUT") location.replace(LOGIN_PAGE);
  });

  applyRoleVisibility(profile.role);
  document.body.style.visibility = "visible";
  return profile;
}

// ---------- p02.html: нэвтрэх/бүртгүүлэх маягт ----------
const byId = (id) => document.getElementById(id);

function notify(text) {
  const box = byId("auth-alert");
  if (!box) {
    alert(text);
    return;
  }
  box.textContent = text;
  box.classList.remove("hidden");
  clearTimeout(notify.timer);
  notify.timer = setTimeout(() => box.classList.add("hidden"), 6000);
}

async function handleAuthSubmit() {
  const email = byId("input-email").value.trim();
  const password = byId("input-password").value;
  const fullName = byId("input-fullname")?.value.trim() ?? "";
  const keepMe = byId("input-remember")?.checked ?? true;

  // Бүртгүүлэх горимд "Таны нэр" талбар харагдана
  const nameField = byId("field-fullname");
  const isSignup =
    !!nameField && getComputedStyle(nameField).display !== "none";

  const button = byId("btn-submit");
  button.disabled = true;
  try {
    try {
      localStorage.setItem(REMEMBER_KEY, keepMe ? "1" : "0");
    } catch {
      /* хамаагүй */
    }

    if (isSignup) {
      const data = await signUp(email, password, fullName);
      if (data.session) {
        location.assign(HOME_PAGE);
      } else {
        notify(
          "Бүртгэл үүслээ. Баталгаажуулах холбоосыг и-мэйл рүү тань илгээлээ.",
        );
      }
    } else {
      await signIn(email, password);
      location.assign(HOME_PAGE);
    }
  } catch (err) {
    notify(explain(err));
  } finally {
    button.disabled = false;
  }
}

// Маягтын submit-ийг хамгийн түрүүнд барьж, демо handleAuthSubmit()-ийг ажиллуулахгүй
document.addEventListener(
  "submit",
  (event) => {
    if (event.target?.id !== "auth-form") return;
    event.preventDefault();
    event.stopImmediatePropagation();
    handleAuthSubmit();
  },
  true,
);

// ---------- Header: "Нэвтрэх" <-> "Гарах" ----------
async function syncHeader() {
  try {
    const {
      data: { session },
    } = await supabase.auth.getSession();
    if (!session) return;

    // Нэвтэрсэн хэрэглэгч нэвтрэх хуудсыг харах шаардлагагүй
    if (location.pathname.endsWith("/" + LOGIN_PAGE)) {
      location.replace(HOME_PAGE);
      return;
    }

    const link = document.querySelector("a.ep-login");
    if (!link) return;
    link.textContent = "Гарах";
    link.href = "#";
    link.title = session.user.email ?? "";
    link.addEventListener("click", (event) => {
      event.preventDefault();
      signOut();
    });
  } catch (err) {
    console.error("Header шинэчилж чадсангүй:", err);
  }
}

syncHeader();
