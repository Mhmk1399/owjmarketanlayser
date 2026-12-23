import { useEffect, useRef, useState } from "react";
import "./DivarConnection.css";

// Use environment variable if available, otherwise default to relative path
const API_BASE = (typeof process !== "undefined" && process.env?.REACT_APP_DIVAR_SERVICE_URL) 
  || (typeof import.meta !== "undefined" && import.meta.env?.VITE_DIVAR_SERVICE_URL)
  || "";

const endpoint = `${API_BASE}/divar/v1/private-contact`;

const endpoints = {
  status: endpoint,
  login: `${endpoint}/login`,
  verify: `${endpoint}/verify`,
  contact: `${endpoint}/contact`,
};

const messages = {
  "rate-limited": "تعداد درخواست‌ها زیاد است. یک دقیقه دیگر تلاش کنید.",
  loading: "در حال بررسی اتصال به دیوار…",
  unavailable: "اتصال حساب دیوار برای این سامانه فعال نیست.",
  disconnected: "حساب دیوار متصل نیست.",
  connected: "حساب دیوار متصل است.",
  expired: "اتصال حساب دیوار منقضی شده است. دوباره حساب را متصل کنید.",
  "sign-in-required": "نشست اوج ملک منقضی شده است. برای ورود دوباره همین صفحه را بازخوانی کنید.",
  "permission-denied": "مجوز استفاده از تماس دیوار تأیید نشد.",
  "temporary-failure": "بررسی یا تغییر اتصال دیوار ممکن نشد. دوباره تلاش کنید.",
  "captcha-required": "دیوار درخواست تأیید امنیتی دارد. بعد از تکمیل آن دوباره تلاش کنید.",
  "access-blocked": "دسترسی دیوار فعلاً مسدود است. کمی بعد دوباره تلاش کنید.",
  "login-rejected": "ورود دیوار تأیید نشد. شماره یا کد را بررسی کنید.",
  "verification-expired": "مهلت کد ورود تمام شده است. دوباره شماره را وارد کنید.",
  "invalid-phone": "شماره موبایل باید با ۰۹ شروع شود و ۱۱ رقم داشته باشد.",
  "invalid-code": "کد تایید باید بین ۴ تا ۸ رقم باشد.",
  "listing-not-found": "این آگهی در سامانه پیدا نشد.",
  "not-connected": "ابتدا حساب دیوار را متصل کنید.",
};

function errorStatus(status, code) {
  if (status === 429) return "rate-limited";
  if (status === 401) return "sign-in-required";
  if (status === 403) return "permission-denied";
  if (status === 503) return "unavailable";
  if (status === 404) return "listing-not-found";
  if (code === "divar-captcha-required") return "captcha-required";
  if (code === "divar-access-blocked") return "access-blocked";
  if (code === "divar-login-rejected") return "login-rejected";
  if (code === "verification-expired") return "verification-expired";
  if (code === "invalid-phone") return "invalid-phone";
  if (code === "invalid-verification-code") return "invalid-code";
  if (code === "private-contact-not-connected") return "not-connected";
  return "temporary-failure";
}

// Convert Persian/Arabic digits to English digits
function toEnglishDigits(str) {
  if (!str) return "";
  return str
    .replace(/[۰-۹]/g, (d) => "۰۱۲۳۴۵۶۷۸۹".indexOf(d))
    .replace(/[٠-٩]/g, (d) => "٠١٢٣٤٥٦٧٨٩".indexOf(d));
}

function persianDigits(value) {
  return String(value).replace(/[0-9]/g, (digit) => String.fromCharCode(0x06f0 + Number(digit)));
}

async function privateContactRequest(route, method, body = null, signal) {
  const response = await fetch(route, {
    method,
    signal,
    credentials: "include", // 'include' allows cookies even across ports (e.g. 3000 to 4000)
    cache: "no-store",
    headers: {
      accept: "application/json",
      ...(body ? { "content-type": "application/json" } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });

  let value = {};
  try {
    value = await response.json();
  } catch {
    value = {};
  }

  if (!response.ok) return { status: errorStatus(response.status, value.error) };
  return value;
}

export default function DivarConnection({ token, listingUrl }) {
  const [connection, setConnection] = useState({ status: "loading" });
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [contactBusy, setContactBusy] = useState(false);
  const [revision, setRevision] = useState(0);
  const [mode, setMode] = useState(null);
  const [phone, setPhone] = useState("");
  const [code, setCode] = useState("");
  const [phoneError, setPhoneError] = useState("");
  const [codeError, setCodeError] = useState("");
  const [contactPhone, setContactPhone] = useState(null);
  const phoneRef = useRef(null);
  const codeRef = useRef(null);

  useEffect(() => {
    const controller = new AbortController();
    privateContactRequest(endpoints.status, "GET", null, controller.signal)
      .then((result) => {
        if (!controller.signal.aborted) setConnection(result);
      })
      .catch(() => {
        if (!controller.signal.aborted) setConnection({ status: "temporary-failure" });
      });
    return () => controller.abort();
  }, [revision]);

  useEffect(() => {
    if (connection.status !== "connected") return;
    const ms = Date.parse(connection.expiresAt) - Date.now();
    if (!Number.isFinite(ms)) return;
    const timeout = window.setTimeout(() => setConnection({ status: "expired" }), Math.max(0, ms));
    return () => window.clearTimeout(timeout);
  }, [connection]);

  useEffect(() => {
    if (mode === "phone") phoneRef.current?.focus();
    if (mode === "otp") codeRef.current?.focus();
  }, [mode]);

  function showFailure(result) {
    setNotice(messages[result.status] || messages["temporary-failure"]);
  }

  async function submitPhone(event) {
    event.preventDefault();
    const cleanPhone = toEnglishDigits(phone.trim());

    if (!/^09\d{9}$/.test(cleanPhone)) {
      setPhoneError(messages["invalid-phone"]);
      phoneRef.current?.focus();
      return;
    }

    setPhoneError("");
    setBusy(true);
    setNotice("");

    try {
      const result = await privateContactRequest(endpoints.login, "POST", { phone: cleanPhone }, null);
      if (result.status === "verification-required") {
        setMode("otp");
        setCode("");
        setCodeError("");
        setNotice("کد تایید ارسال شد. کد دریافتی را وارد کنید.");
      } else {
        showFailure(result);
      }
    } catch {
      setNotice(messages["temporary-failure"]);
    } finally {
      setBusy(false);
    }
  }

  async function submitCode(event) {
    event.preventDefault();
    const cleanCode = toEnglishDigits(code.trim());
    const cleanPhone = toEnglishDigits(phone.trim());

    if (!/^\d{4,8}$/.test(cleanCode)) {
      setCodeError(messages["invalid-code"]);
      codeRef.current?.focus();
      return;
    }

    setCodeError("");
    setBusy(true);
    setNotice("");

    try {
      // NOTE: Send both phone and code so the backend knows who is verifying
      const result = await privateContactRequest(
        endpoints.verify, 
        "POST", 
        { phone: cleanPhone, code: cleanCode }, 
        null
      );

      if (result.status === "connected") {
        setConnection(result);
        setMode(null);
        setContactPhone(null);
        setNotice("اتصال حساب دیوار انجام شد.");
      } else {
        showFailure(result);
      }
    } catch {
      setNotice(messages["temporary-failure"]);
    } finally {
      setBusy(false);
    }
  }

  async function disconnect() {
    setBusy(true);
    setNotice("");
    try {
      const result = await privateContactRequest(endpoints.status, "DELETE");
      if (result.status === "disconnected") {
        setConnection(result);
        setContactPhone(null);
        setMode(null);
      } else {
        showFailure(result);
      }
    } catch {
      setNotice(messages["temporary-failure"]);
    } finally {
      setBusy(false);
    }
  }

  async function viewContact() {
    setContactBusy(true);
    setNotice("");
    try {
      const result = await privateContactRequest(endpoints.contact, "POST", { listingToken: token }, null);
      if (typeof result.phone === "string" && /^09\d{9}$/.test(result.phone)) {
        setContactPhone(result.phone);
      } else {
        showFailure(result);
      }
    } catch {
      setNotice(messages["temporary-failure"]);
    } finally {
      setContactBusy(false);
    }
  }

  function startConnection() {
    setNotice("");
    setPhoneError("");
    setCodeError("");
    setMode("phone");
  }

  const { status } = connection;
  const connected = status === "connected";
  const canConnect = !["loading", "unavailable", "sign-in-required", "temporary-failure", "permission-denied"].includes(status);

  return (
    <section className="owj-divar-connection" aria-label="تماس در دیوار">
      <h2>تماس در دیوار</h2>
      <p>شمارهٔ آگهی‌دهنده را پس از اتصال حساب دیوار مشاهده کنید.</p>
      
      <div className="owj-divar-connection__actions">
        <a href={listingUrl} target="_blank" rel="noreferrer">باز کردن آگهی در دیوار</a>
        
        {connected && (
          <button type="button" disabled={busy || contactBusy} onClick={() => void viewContact()}>
            مشاهده شماره تماس
          </button>
        )}
        
        {canConnect && (
          <button type="button" disabled={busy} onClick={startConnection}>
            {connected || status === "expired" ? "اتصال دوباره به دیوار" : "اتصال حساب دیوار"}
          </button>
        )}
        
        {(connected || status === "expired") && (
          <button type="button" disabled={busy} onClick={() => void disconnect()}>
            قطع اتصال
          </button>
        )}
        
        {status === "sign-in-required" && (
          <button type="button" onClick={() => window.location.reload()}>
            بازخوانی صفحه
          </button>
        )}
        
        {status === "temporary-failure" && (
          <button
            type="button"
            onClick={() => {
              setConnection({ status: "loading" });
              setRevision((v) => v + 1);
            }}
          >
            تلاش دوباره
          </button>
        )}
      </div>

      {mode === "phone" && (
        <form className="owj-divar-connection__form" onSubmit={submitPhone} noValidate>
          <label htmlFor="divar-private-phone">شماره موبایل</label>
          <input
            ref={phoneRef}
            id="divar-private-phone"
            name="phone"
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            value={phone}
            aria-invalid={Boolean(phoneError)}
            aria-describedby={phoneError ? "divar-private-phone-error" : undefined}
            onBlur={() => {
              const clean = toEnglishDigits(phone.trim());
              setPhoneError(/^09\d{9}$/.test(clean) ? "" : messages["invalid-phone"]);
            }}
            onChange={(e) => setPhone(e.target.value)}
          />
          {phoneError && (
            <p id="divar-private-phone-error" className="owj-divar-connection__error" role="alert">
              {phoneError}
            </p>
          )}
          <div className="owj-divar-connection__form-actions">
            <button type="submit" disabled={busy}>ارسال کد ورود</button>
            <button type="button" disabled={busy} onClick={() => setMode(null)}>انصراف</button>
          </div>
        </form>
      )}

      {mode === "otp" && (
        <form className="owj-divar-connection__form" onSubmit={submitCode} noValidate>
          <label htmlFor="divar-private-code">کد تایید</label>
          <input
            ref={codeRef}
            id="divar-private-code"
            name="code"
            type="text"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={8}
            value={code}
            aria-invalid={Boolean(codeError)}
            aria-describedby={codeError ? "divar-private-code-error" : undefined}
            onBlur={() => {
              const clean = toEnglishDigits(code.trim());
              setCodeError(/^\d{4,8}$/.test(clean) ? "" : messages["invalid-code"]);
            }}
            onChange={(e) => setCode(e.target.value)}
          />
          {codeError && (
            <p id="divar-private-code-error" className="owj-divar-connection__error" role="alert">
              {codeError}
            </p>
          )}
          <div className="owj-divar-connection__form-actions">
            <button type="submit" disabled={busy}>تایید کد</button>
            <button type="button" disabled={busy} onClick={() => setMode("phone")}>تغییر شماره</button>
          </div>
        </form>
      )}

      {contactPhone && (
        <p className="owj-divar-connection__contact">
          شماره تماس: <a href={`tel:${contactPhone}`}>{persianDigits(contactPhone)}</a>
        </p>
      )}

      <p role="status">
        {busy || contactBusy ? "در حال انجام درخواست…" : [messages[status], notice].filter(Boolean).join(" ")}
      </p>
    </section>
  );
}