import { useEffect, useRef, useState } from "react";
import "./DivarConnection.css";

const endpoint = "/divar/v1/private-contact";
const endpoints = {
  status: endpoint,
  login: `${endpoint}/login`,
  verify: `${endpoint}/verify`,
  contact: `${endpoint}/contact`,
};

const messages = {
  "rate-limited": "تعداد درخواست‌ها زیاد است. یک دقیقه دیگر تلاش کنید.",
  loading: "در حال بررسی دسترسی به شماره تماس…",
  unavailable: "نمایش شماره تماس در این سامانه فعال نیست.",
  disconnected: "برای مشاهده شماره تماس، حساب خود را متصل کنید.",
  connected: "حساب متصل است.",
  expired: "مهلت اتصال تمام شده است. دوباره حساب خود را متصل کنید.",
  "sign-in-required": "نشست منقضی شده است. صفحه را بازخوانی کنید.",
  "permission-denied": "اجازه مشاهده شماره تماس را ندارید.",
  "temporary-failure": "بررسی وضعیت اتصال ممکن نشد. دوباره تلاش کنید.",
  "captcha-required": "تأیید امنیتی لازم است. پس از تکمیل آن دوباره تلاش کنید.",
  "access-blocked": "دسترسی موقتاً محدود شده است. کمی بعد دوباره تلاش کنید.",
  "login-rejected": "ورود تأیید نشد. شماره یا کد را بررسی کنید.",
  "verification-expired": "مهلت کد ورود تمام شده است. دوباره شماره را وارد کنید.",
  "invalid-phone": "شماره موبایل باید با ۰۹ شروع شود و ۱۱ رقم داشته باشد.",
  "invalid-code": "کد تایید باید بین ۴ تا ۸ رقم باشد.",
  "listing-not-found": "این آگهی در سامانه پیدا نشد.",
  "not-connected": "ابتدا حساب خود را متصل کنید.",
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

function toEnglishDigits(str) {
  if (!str) return "";
  return String(str)
    .replace(/[۰-۹]/g, (d) => "۰۱۲۳۴۵۶۷۸۹".indexOf(d))
    .replace(/[٠-٩]/g, (d) => "٠١٢٣٤٥٦٧٨٩".indexOf(d));
}

function persianDigits(value) {
  return String(value).replace(/[0-9]/g, (digit) =>
    String.fromCharCode(0x06f0 + Number(digit)),
  );
}

async function privateContactRequest(route, method, body = null, signal) {
  const response = await fetch(route, {
    method,
    signal,
    credentials: "same-origin",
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

export default function DivarConnection({ token }) {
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
    const timeout = window.setTimeout(
      () => setConnection({ status: "expired" }),
      Math.max(0, ms),
    );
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
      const result = await privateContactRequest(
        endpoints.login,
        "POST",
        { phone: cleanPhone },
        null,
      );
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
    if (!/^\d{4,8}$/.test(cleanCode)) {
      setCodeError(messages["invalid-code"]);
      codeRef.current?.focus();
      return;
    }
    setCodeError("");
    setBusy(true);
    setNotice("");
    try {
      const result = await privateContactRequest(
        endpoints.verify,
        "POST",
        { code: cleanCode },
        null,
      );
      if (result.status === "connected") {
        setConnection(result);
        setMode(null);
        setContactPhone(null);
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
      const result = await privateContactRequest(
        endpoints.contact,
        "POST",
        { listingToken: token },
        null,
      );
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

  const { status } = connection;
  const connected = status === "connected";
  // Only allow connect button if user is NOT yet connected
  const canConnect =
    !connected &&
    !["loading", "unavailable", "sign-in-required", "temporary-failure", "permission-denied"].includes(status);

  return (
    <section className="owj-divar-connection" aria-label="اطلاعات تماس آگهی‌دهنده" data-status={status}>
      <div className="owj-divar-connection__summary">
        <svg className="owj-divar-connection__book" viewBox="0 0 48 48" aria-hidden="true">
          <rect x="11" y="6" width="28" height="36" rx="6" fill="currentColor" opacity=".14" transform="rotate(10 25 24)" />
          <rect x="9" y="6" width="28" height="35" rx="6" fill="white" stroke="currentColor" strokeWidth="2" />
          <path d="M6 15h6m-6 8h6m-6 8h6" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
          <circle cx="23.5" cy="18.5" r="4.5" fill="currentColor" />
          <path d="M16 31a7.5 6 0 0 1 15 0Z" fill="currentColor" />
          <circle cx="37" cy="34" r="10" fill="#087e70" stroke="white" strokeWidth="2" />
          <path d="M33 29l2.4-.2 1.1 3-1.3 1.1a7 7 0 0 0 3 3l1.1-1.3 3 1.1-.2 2.4c-.1.6-.6.9-1.1.9a10 10 0 0 1-9-9q0-1 1-1" fill="white" />
        </svg>
        <div>
          <h2>اطلاعات تماس آگهی‌دهنده</h2>
          <p role="status" className="owj-divar-connection__status">
            {busy || contactBusy
              ? "در حال انجام درخواست…"
              : [messages[status], notice].filter(Boolean).join(" ")}
          </p>
        </div>
      </div>

      <div className="owj-divar-connection__actions">
        {contactPhone && (
          <a className="owj-divar-connection__revealed" href={`tel:${contactPhone}`}>
            <span aria-hidden="true">{phoneIcon} تماس</span>
            <bdi dir="ltr">{persianDigits(contactPhone)}</bdi>
          </a>
        )}
        {connected && !contactPhone && (
          <button
            type="button"
            className="owj-divar-btn-contact"
            disabled={busy || contactBusy}
            onClick={() => void viewContact()}
          >
            {phoneIcon}
            {contactBusy ? "در حال دریافت شماره…" : "مشاهده شماره تماس"}
          </button>
        )}

        {canConnect && (
          <button
            type="button"
            className="owj-divar-btn-connect"
            disabled={busy}
            onClick={() => setMode("phone")}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7L12 5M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7L12 19" />
            </svg>
            اتصال حساب
          </button>
        )}

        {/* Disconnect button only shown if expired or connected */}
        {(connected || status === "expired") && (
          <button
            type="button"
            className="owj-divar-btn-disconnect"
            disabled={busy}
            onClick={() => void disconnect()}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M10 2H5a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h5m6-15 5 5-5 5M9 12h12" />
            </svg>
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

      {mode && (
        <p id="contact-account-notice" className="owj-divar-connection__notice">
          با تأیید کد، حساب   شما برای مشاهدهٔ شمارهٔ آگهی‌دهنده به این سامانه متصل می‌شود.
        </p>
      )}

      {/* Step 1: Phone input */}
      {mode === "phone" && (
        <form className="owj-divar-connection__form" onSubmit={submitPhone} noValidate>
          <label htmlFor="divar-private-phone">شماره موبایل  </label>
          <input
            ref={phoneRef}
            id="divar-private-phone"
            aria-describedby="contact-account-notice"
            name="phone"
            type="tel"
            inputMode="tel"
            dir="ltr"
            placeholder="09123456789"
            value={phone}
            aria-invalid={Boolean(phoneError)}
            onChange={(event) => setPhone(event.target.value)}
          />
          {phoneError && (
            <p className="owj-divar-connection__error" role="alert">
              {phoneError}
            </p>
          )}
          <div className="owj-divar-connection__form-actions">
            <button type="submit" disabled={busy}>
              ارسال کد تایید
            </button>
            <button type="button" disabled={busy} onClick={() => setMode(null)}>
              انصراف
            </button>
          </div>
        </form>
      )}

      {/* Step 2: OTP input */}
      {mode === "otp" && (
        <form className="owj-divar-connection__form" onSubmit={submitCode} noValidate>
          <label htmlFor="divar-private-code">کد تایید ورود به حساب </label>
          <input
            ref={codeRef}
            id="divar-private-code"
            aria-describedby="contact-account-notice"
            name="code"
            type="text"
            inputMode="numeric"
            dir="ltr"
            maxLength={8}
            placeholder="12345"
            value={code}
            aria-invalid={Boolean(codeError)}
            onChange={(event) => setCode(event.target.value)}
          />
          {codeError && (
            <p className="owj-divar-connection__error" role="alert">
              {codeError}
            </p>
          )}
          <div className="owj-divar-connection__form-actions">
            <button type="submit" disabled={busy}>
              تایید و اتصال
            </button>
            <button type="button" disabled={busy} onClick={() => setMode("phone")}>
              تغییر شماره
            </button>
          </div>
        </form>
      )}
    </section>
  );
}

const phoneIcon = (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="M22 16.9v3a2 2 0 0 1-2.2 2A20 20 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 2 .7 2.9a2 2 0 0 1-.4 2.1l-1.3 1.2a16 16 0 0 0 6 6l1.2-1.3a2 2 0 0 1 2.1-.4c.9.3 1.9.6 2.9.7a2 2 0 0 1 1.7 2Z" />
  </svg>
);
