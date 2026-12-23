import { useCallback, useEffect, useRef, useState } from "react";
import { AppHeader, formatNumber, formatTime, Icon } from "./shared.jsx";
import "./DivarPoolAdmin.css";

const endpoint = "/api/admin/divar-pool";
const statuses = new Map([
  ["unverified", "تأیید نشده"],
  ["active", "فعال"],
  ["pending_verification", "در انتظار تأیید"],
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

function NumbersTable({ accounts, onRemove, removing, changing }) {
  if (!accounts.length) return <p role="status">هنوز شماره‌ای ثبت نشده است.</p>;
  return <div className="numbers-scroll" role="region" aria-label="فهرست شماره‌ها" tabIndex={0}>
    <table>
      <thead><tr>{["شماره سیم‌کارت", "وضعیت", "مصرف امروز", "کل استعلام‌ها", "آخرین استفاده", "عملیات"].map(
        label => <th key={label} scope="col">{label}</th>
      )}</tr></thead>
      <tbody>{accounts.map(account => (
        <tr key={account.phone}>
          <th scope="row"><bdi dir="ltr">{account.phone}</bdi></th>
          <td><span className="numbers-badge" data-status={account.status}>
            {statuses.get(account.status) || "نامشخص"}
          </span></td>
          <td>{formatNumber(account.dailyLookups)} از {formatNumber(account.dailyLimit ?? 20)}</td>
          <td>{formatNumber(account.totalLookups)}</td>
          <td>{formatTime(account.lastUsedAt)}</td>
          <td><button type="button" className="numbers-remove" disabled={changing}
            aria-label={`حذف شماره ${account.phone}`} onClick={() => onRemove(account.phone)}>
            {removing === account.phone ? "در حال حذف…" : "حذف"}
          </button></td>
        </tr>
      ))}</tbody>
    </table>
  </div>;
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
        credentials: "same-origin", cache: "no-store", signal: controller.signal,
        headers: { Accept: "application/json" },
      });
      if (!response.ok) throw new Error(requestError(response.status));
      const body = await response.json().catch(() => null);
      if (!Array.isArray(body?.accounts) || !body.accounts.every(a => /^09\d{9}$/.test(a?.phone))
        || !["total", "active", "dailyLookups", "capacity"].every(k => Number.isFinite(body.stats?.[k]))) {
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
    document.title = "وضعیت شماره‌های منبع | رصدخانه بازار اوج ملک";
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

  async function changeNumber(method, phone) {
    if (changing) return;
    if (method === "DELETE") {
      if (!window.confirm(`شماره ${phone} حذف شود؟ این کار قابل بازگشت نیست.`)) return;
      setRemoving(phone);
    } else {
      setSaving(true);
    }
    setNotice("");
    try {
      const response = await fetch(endpoint, {
        method, credentials: "same-origin", cache: "no-store",
        headers: { Accept: "application/json", "Content-Type": "application/json" },
        body: JSON.stringify({ phone }),
      });
      if ([401, 403].includes(response.status)) {
        pending.current?.abort();
        setBusy(false);
        setData(null);
        setError(requestError(response.status));
        return;
      }
      if (response.status === 409) {
        setNotice("این شماره قبلاً ثبت شده است.");
        await refresh();
        return;
      }
      if (!response.ok || (await response.json()).ok !== true) throw new Error();
      if (method === "POST") {
        setPhoneInput("");
        setNotice("شماره به‌صورت تأییدنشده ثبت شد.");
      } else {
        setNotice("شماره حذف شد.");
      }
      await refresh();
    } catch {
      setNotice("ذخیره تغییرات ممکن نشد. دوباره تلاش کنید.");
    } finally {
      setSaving(false);
      setRemoving("");
    }
  }

  function addNumber(event) {
    event.preventDefault();
    const phone = phoneInput.trim()
      .replace(/[۰-۹]/g, digit => "۰۱۲۳۴۵۶۷۸۹".indexOf(digit))
      .replace(/[٠-٩]/g, digit => "٠١٢٣٤٥٦٧٨٩".indexOf(digit));
    if (!/^09\d{9}$/.test(phone)) {
      setNotice("شماره موبایل باید ۱۱ رقم باشد و با ۰۹ شروع شود.");
      return;
    }
    void changeNumber("POST", phone);
  }

  return <>
    <AppHeader active="numbers" />
    <main className="numbers-page" id="main-content" tabIndex={-1} dir="rtl">
      <div className="numbers-heading">
        <h1>وضعیت شماره‌های منبع</h1>
        <button type="button" onClick={refresh} disabled={busy || changing}>
          <Icon name="refresh" size={16} /> به‌روزرسانی
        </button>
      </div>
      {data && <form className="numbers-register" onSubmit={addNumber}>
        <label htmlFor="source-number">شماره سیم‌کارت</label>
        <div>
          <input type="tel" inputMode="numeric" autoComplete="off" dir="ltr" id="source-number"
            placeholder="09xxxxxxxxx" aria-describedby="number-help" required
            disabled={changing} value={phoneInput} onChange={event => setPhoneInput(event.target.value)} />
          <button type="submit" disabled={changing || !phoneInput.trim()}>
            {saving ? "در حال ثبت…" : "افزودن شماره"}
          </button>
        </div>
        <small id="number-help">با ثبت شماره، پیامکی ارسال نمی‌شود و حساب دیوار فعال نمی‌شود.</small>
      </form>}
      {notice && <p role="status">{notice}</p>}
      {busy && !data && <p role="status">در حال دریافت وضعیت شماره‌ها…</p>}
      {error && <p className="numbers-error" role="alert">{error}</p>}
      {data && <>
        <dl>{[
          ["کل سیم‌کارت‌ها", data.stats.total],
          ["سیم‌کارت‌های فعال", data.stats.active],
          ["استعلام‌های امروز", data.stats.dailyLookups],
          ["ظرفیت روزانه", data.stats.capacity],
        ].map(([label, count]) => <div key={label}><dt>{label}</dt><dd>{formatNumber(count)}</dd></div>)}</dl>
        <section aria-labelledby="numbers-title">
          <h2 id="numbers-title">سیم‌کارت‌های ثبت‌شده</h2>
          <NumbersTable accounts={data.accounts} removing={removing} changing={changing} onRemove={phone => changeNumber("DELETE", phone)} />
        </section>
      </>}
    </main>
  </>;
}
