import { useCallback, useEffect, useRef, useState } from "react";
import { AppHeader, formatNumber, formatTime, Icon } from "./shared.jsx";
import "./DivarPoolAdmin.css";

const endpoint = "/api/admin/divar-pool";
const statuses = new Map([
  ["unverified", "تأیید نشده"],
  ["active", "فعال و آماده"],
  ["pending_verification", "در انتظار پیامک ورود"],
  ["quarantined", "محدودیت موقت"],
  ["exhausted", "پایان سهمیه امروز"],
  ["expired", "نشست منقضی شده"],
]);

function requestError(status) {
  if (status === 401) return "نشست شما پایان یافته است. دوباره وارد شوید.";
  if (status === 403) return "اجازه دسترسی به شماره‌ها را ندارید.";
  if (status === 404) return "مسیر مدیریت شماره‌ها در سرور در دسترس نیست.";
  return "دریافت وضعیت شماره‌ها ممکن نشد. دوباره تلاش کنید.";
}

function NumbersTable({
  accounts,
  onRemove,
  onResend,
  onVerifyManual,
  removing,
  changing,
}) {
  const [manualPhone, setManualPhone] = useState(null);
  const [otpCode, setOtpCode] = useState("");

  if (!accounts.length) return <p role="status">هنوز شماره‌ای ثبت نشده است.</p>;

  return (
    <div
      className="numbers-scroll"
      role="region"
      aria-label="فهرست شماره‌ها"
      tabIndex={0}
    >
      <table>
        <thead>
          <tr>
            {[
              "شماره سیم‌کارت",
              "وضعیت",
              "مصرف امروز",
              "کل استعلام‌ها",
              "آخرین استفاده",
              "عملیات",
            ].map((label) => (
              <th key={label} scope="col">
                {label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {accounts.map((account) => (
            <tr key={account.phone}>
              <th scope="row">
                <bdi dir="ltr">{account.phone}</bdi>
              </th>
              <td>
                <span className="numbers-badge" data-status={account.status}>
                  {statuses.get(account.status) || "نامشخص"}
                </span>
              </td>
              <td>
                {formatNumber(account.dailyLookups)} از{" "}
                {formatNumber(account.dailyLimit ?? 20)}
              </td>
              <td>{formatNumber(account.totalLookups)}</td>
              <td>{formatTime(account.lastUsedAt)}</td>
              <td>
                <div
                  style={{ display: "flex", gap: "6px", alignItems: "center" }}
                >
                  {account.status !== "active" && (
                    <>
                      <button
                        type="button"
                        className="numbers-action-btn"
                        disabled={changing}
                        onClick={() => onResend(account.phone)}
                        title="ارسال مجدد کد تایید دیوار"
                      >
                        ارسال کد
                      </button>
                      <button
                        type="button"
                        className="numbers-action-btn"
                        disabled={changing}
                        onClick={() => {
                          setManualPhone(
                            manualPhone === account.phone
                              ? null
                              : account.phone,
                          );
                          setOtpCode("");
                        }}
                      >
                        ورود کد
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    className="numbers-remove"
                    disabled={changing}
                    aria-label={`حذف شماره ${account.phone}`}
                    onClick={() => onRemove(account.phone)}
                  >
                    {removing === account.phone ? "در حال حذف…" : "حذف"}
                  </button>
                </div>

                {manualPhone === account.phone && (
                  <div
                    style={{ marginTop: "8px", display: "flex", gap: "4px" }}
                  >
                    <input
                      type="text"
                      dir="ltr"
                      placeholder="کد ۶ رقمی"
                      maxLength={6}
                      value={otpCode}
                      onChange={(e) => setOtpCode(e.target.value)}
                      style={{
                        width: "90px",
                        padding: "4px",
                        fontSize: "12px",
                        borderRadius: "4px",
                      }}
                    />
                    <button
                      type="button"
                      disabled={!otpCode.trim()}
                      onClick={() => {
                        onVerifyManual(account.phone, otpCode);
                        setManualPhone(null);
                      }}
                      style={{ padding: "4px 8px", fontSize: "12px" }}
                    >
                      تأیید
                    </button>
                  </div>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function DivarPoolAdmin() {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [phoneInput, setPhoneInput] = useState("");
  const [saving, setSaving] = useState(false);
  const [removing, setRemoving] = useState("");
  const changing = saving || !!removing;
  const [notice, setNotice] = useState("");
  const pending = useRef(null);

  const refresh = useCallback(async () => {
    pending.current?.abort();
    const controller = new AbortController();
    pending.current = controller;
    setBusy(true);
    try {
      const response = await fetch(endpoint, {
        credentials: "same-origin",
        cache: "no-store",
        signal: controller.signal,
        headers: { Accept: "application/json" },
      });
      if (!response.ok) throw new Error(requestError(response.status));
      const body = await response.json().catch(() => null);
      if (
        !Array.isArray(body?.accounts) ||
        !body.accounts.every((a) => /^09\d{9}$/.test(a?.phone)) ||
        !["total", "active", "dailyLookups", "capacity"].every((k) =>
          Number.isFinite(body.stats?.[k]),
        )
      ) {
        throw new Error(requestError());
      }
      if (!controller.signal.aborted) {
        setData(body);
        setError("");
      }
    } catch (err) {
      if (!controller.signal.aborted) {
        setData(null);
        setError(err instanceof TypeError ? requestError() : err.message);
      }
    } finally {
      if (!controller.signal.aborted) setBusy(false);
    }
  }, []);

  useEffect(() => {
    const title = document.title;
    document.title = "مدیریت استخر دیوار | رصدخانه بازار اوج ملک";
    void refresh();
    return () => {
      pending.current?.abort();
      document.title = title;
    };
  }, [refresh]);

  useEffect(() => {
    if (!data || busy || changing) return;
    const interval = setInterval(() => {
      if (document.visibilityState === "visible") void refresh();
    }, 5000);
    return () => clearInterval(interval);
  }, [data, busy, changing, refresh]);

  async function requestOnboarding(phone) {
    setSaving(true);
    setNotice("در حال ارسال درخواست به دیوار...");
    try {
      const response = await fetch(endpoint, {
        method: "POST",
        credentials: "same-origin",
        headers: {
          Accept: "application/json",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ phone }),
      });
      const res = await response.json().catch(() => ({}));
      if (response.ok && res.ok) {
        setPhoneInput("");
        setNotice(
          `کد تایید دیوار برای شماره ${phone} ارسال شد. منتظر دریافت خودکار پیامک...`,
        );
        await refresh();
      } else {
        setNotice(`خطا: ${res.error || "ارسال کد با خطا مواجه شد."}`);
      }
    } catch {
      setNotice("ارتباط با سرور ممکن نشد.");
    } finally {
      setSaving(false);
    }
  }

  async function manualVerify(phone, code) {
    setSaving(true);
    setNotice("در حال تایید کد...");
    try {
      const response = await fetch(endpoint, {
        method: "POST",
        credentials: "same-origin",
        headers: {
          Accept: "application/json",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ phone, action: "verify", code }),
      });
      const res = await response.json().catch(() => ({}));
      if (response.ok && res.ok) {
        setNotice(`شماره ${phone} با موفقیت فعال شد!`);
        await refresh();
      } else {
        setNotice(`کد نامعتبر است یا منقضی شده: ${res.error || ""}`);
      }
    } catch {
      setNotice("خطا در تایید کد");
    } finally {
      setSaving(false);
    }
  }

  async function removeNumber(phone) {
    if (!window.confirm(`شماره ${phone} حذف شود؟`)) return;
    setRemoving(phone);
    setNotice("");
    try {
      const response = await fetch(endpoint, {
        method: "DELETE",
        credentials: "same-origin",
        headers: {
          Accept: "application/json",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ phone }),
      });
      if (response.ok) {
        setNotice("شماره با موفقیت حذف شد.");
        await refresh();
      }
    } catch {
      setNotice("حذف شماره ممکن نشد.");
    } finally {
      setRemoving("");
    }
  }

  function handleAddSubmit(e) {
    e.preventDefault();
    const cleanPhone = phoneInput
      .trim()
      .replace(/[۰-۹]/g, (d) => "۰۱۲۳۴۵۶۷۸۹".indexOf(d))
      .replace(/[٠-٩]/g, (d) => "٠١٢٣٤٥٦٧٨٩".indexOf(d));
    if (!/^09\d{9}$/.test(cleanPhone)) {
      setNotice("شماره موبایل نامعتبر است (باید ۱۱ رقم باشد).");
      return;
    }
    void requestOnboarding(cleanPhone);
  }

  return (
    <>
      <AppHeader active="numbers" />
      <main className="numbers-page" id="main-content" tabIndex={-1} dir="rtl">
        <div className="numbers-heading">
          <h1>مدیریت استخر سیم‌کارت‌های دیوار</h1>
          <button type="button" onClick={refresh} disabled={busy || changing}>
            <Icon name="refresh" size={16} /> به‌روزرسانی
          </button>
        </div>

        {data && (
          <form className="numbers-register" onSubmit={handleAddSubmit}>
            <label htmlFor="source-number">شماره سیم‌کارت</label>
            <div>
              <input
                type="tel"
                inputMode="numeric"
                autoComplete="off"
                dir="ltr"
                id="source-number"
                placeholder="0912xxxxxxx"
                required
                disabled={changing}
                value={phoneInput}
                onChange={(e) => setPhoneInput(e.target.value)}
              />
              <button type="submit" disabled={changing || !phoneInput.trim()}>
                {saving ? "در حال ارسال کد..." : "درخواست کد ورود دیوار"}
              </button>
            </div>
            <small id="number-help">
              با فشردن دکمه، کد ورود دیوار به سیم‌کارت پیامک شده و به‌صورت
              خودکار توسط پیامک فورواردر فعال می‌شود.
            </small>
          </form>
        )}

        {notice && (
          <p role="status" style={{ fontWeight: 600, color: "#10b981" }}>
            {notice}
          </p>
        )}
        {busy && !data && <p role="status">در حال دریافت وضعیت شماره‌ها…</p>}
        {error && (
          <p className="numbers-error" role="alert">
            {error}
          </p>
        )}

        {data && (
          <>
            <dl>
              {[
                ["کل سیم‌کارت‌ها", data.stats.total],
                ["سیم‌کارت‌های فعال", data.stats.active],
                ["استعلام‌های امروز", data.stats.dailyLookups],
                ["ظرفیت روزانه", data.stats.capacity],
              ].map(([label, count]) => (
                <div key={label}>
                  <dt>{label}</dt>
                  <dd>{formatNumber(count)}</dd>
                </div>
              ))}
            </dl>
            <section aria-labelledby="numbers-title">
              <h2 id="numbers-title">سیم‌کارت‌های ثبت‌شده</h2>
              <NumbersTable
                accounts={data.accounts}
                removing={removing}
                changing={changing}
                onRemove={removeNumber}
                onResend={requestOnboarding}
                onVerifyManual={manualVerify}
              />
            </section>
          </>
        )}
      </main>
    </>
  );
}
