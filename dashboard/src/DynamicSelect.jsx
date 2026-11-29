import { useCallback, useId, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Icon } from "./shared.jsx";
import "./DynamicSelect.css";

const normalize = (text) => String(text).trim().toLocaleLowerCase("fa")
  .replace(/ي/g, "ی").replace(/ك/g, "ک")
  .replace(/[۰-۹]/g, digit => String("۰۱۲۳۴۵۶۷۸۹".indexOf(digit)))
  .replace(/[٠-٩]/g, digit => String("٠١٢٣٤٥٦٧٨٩".indexOf(digit)));

function positionPopup(popup, trigger) {
  const anchor = trigger.getBoundingClientRect();
  const width = Math.min(Math.max(anchor.width, 210), document.documentElement.clientWidth - 16);
  const below = window.innerHeight - anchor.bottom - 14;
  const above = anchor.top - 14;
  const upwards = below < 300 && above > below;
  Object.assign(popup.style, {
    width: width + "px",
    left: Math.max(8, Math.min(anchor.right - width, document.documentElement.clientWidth - width - 8)) + "px",
    top: upwards ? "auto" : anchor.bottom + 6 + "px",
    bottom: upwards ? window.innerHeight - anchor.top + 6 + "px" : "auto",
    maxHeight: Math.max(0, Math.min(400, upwards ? above : below)) + "px",
  });
}

function SelectPopup({ trigger, popupId, label, options, value, multiple, searchable, allowCustom,
  searchPlaceholder, initialEdge, onChange, onDismiss }) {
  const dialog = useRef(null);
  const list = useRef(null);
  const search = useRef(null);
  const typeAhead = useRef({ text: "", time: 0 });
  const [query, setQuery] = useState("");
  const selected = new Set(multiple ? value : [value]);
  const term = normalize(query);
  const matches = term ? options.filter(option => normalize(option.label).includes(term)) : options;
  const showCustom = allowCustom && term && !options.some(option =>
    normalize(option.value) === term || normalize(option.label) === term);
  const visible = showCustom
    ? [...matches, { value: query.trim(), label: `انتخاب «${query.trim()}»` }]
    : matches;
  const enabled = visible.filter(option => !option.disabled);
  const [cursor, setCursor] = useState(() => {
    if (initialEdge === "first") return enabled[0]?.value;
    if (initialEdge === "last") return enabled.at(-1)?.value;
    return enabled.find(option => selected.has(option.value))?.value;
  });
  const active = enabled.find(option => option.value === cursor) ?? enabled[0];
  const listId = popupId + "-list";
  const activeId = active ? listId + "-" + visible.indexOf(active) : undefined;

  useLayoutEffect(() => {
    const popup = dialog.current;
    const anchor = trigger.current;
    const media = window.matchMedia("(max-width: 767px)");
    const dismiss = () => onDismiss();
    const outside = (event) => {
      if (!popup.contains(event.target) && !anchor.contains(event.target)) onDismiss(false);
    };
    const reposition = (event) => {
      if (event?.target instanceof Node && popup.contains(event.target)) return;
      positionPopup(popup, anchor);
    };
    const previousOverflow = document.documentElement.style.overflow;
    let observer;
    if (media.matches) {
      popup.showModal();
      document.documentElement.style.overflow = "hidden";
    } else {
      popup.show();
      reposition();
      observer = new ResizeObserver(reposition);
      observer.observe(anchor);
      document.addEventListener("pointerdown", outside, true);
      document.addEventListener("focusin", outside);
      window.addEventListener("scroll", reposition, true);
      window.addEventListener("resize", reposition);
    }
    // On phones leave the soft keyboard closed until the user requests search.
    (media.matches ? list.current : search.current ?? list.current)?.focus({ preventScroll: true });
    media.addEventListener("change", dismiss);
    const locked = media.matches;
    return () => {
      media.removeEventListener("change", dismiss);
      document.removeEventListener("pointerdown", outside, true);
      document.removeEventListener("focusin", outside);
      window.removeEventListener("scroll", reposition, true);
      window.removeEventListener("resize", reposition);
      observer?.disconnect();
      if (locked) document.documentElement.style.overflow = previousOverflow;
      popup.close();
    };
  }, [trigger, onDismiss]);

  useLayoutEffect(() => {
    const option = activeId && document.getElementById(activeId);
    if (!option) return;
    const viewport = list.current.getBoundingClientRect();
    const rect = option.getBoundingClientRect();
    if (rect.top < viewport.top) list.current.scrollTop += rect.top - viewport.top;
    else if (rect.bottom > viewport.bottom) list.current.scrollTop += rect.bottom - viewport.bottom;
  }, [activeId, cursor, query]);

  function pick(option) {
    if (!option || option.disabled) return;
    if (multiple) {
      onChange(selected.has(option.value)
        ? value.filter(item => item !== option.value)
        : [...value, option.value]);
    } else {
      onDismiss();
      if (option.value !== value) onChange(option.value);
    }
  }

  function navigate(event) {
    if (event.nativeEvent.isComposing || event.keyCode === 229) return;
    const key = event.key;
    if (key === "Escape") {
      event.preventDefault();
      onDismiss();
      return;
    }
    if (key === "Tab" && !dialog.current.matches(":modal")) {
      const controls = [...dialog.current.querySelectorAll("button:enabled, input, [tabindex='0']")]
        .filter(element => element.getClientRects().length);
      if (event.target === (event.shiftKey ? controls[0] : controls.at(-1))) onDismiss();
      return;
    }
    const typing = event.target === search.current;
    if (!typing && event.target !== list.current) return;
    if (typing && !["ArrowDown", "ArrowUp", "Enter"].includes(key)) return;
    const index = enabled.indexOf(active);
    if (key === "ArrowDown" || key === "ArrowUp") {
      event.preventDefault();
      const next = typing ? (key === "ArrowDown" ? 0 : enabled.length - 1)
        : Math.max(0, Math.min(enabled.length - 1, index + (key === "ArrowDown" ? 1 : -1)));
      setCursor(enabled[next]?.value);
      list.current.focus({ preventScroll: true });
    } else if (key === "Home" || key === "End") {
      event.preventDefault();
      setCursor((key === "Home" ? enabled[0] : enabled.at(-1))?.value);
    } else if (key === "Enter" || key === " ") {
      event.preventDefault();
      pick(typing && showCustom ? visible.at(-1) : active);
    } else if (key.length === 1 && !event.altKey && !event.ctrlKey && !event.metaKey) {
      const now = Date.now();
      const text = normalize((now - typeAhead.current.time < 600 ? typeAhead.current.text : "") + key);
      typeAhead.current = { text, time: now };
      const match = enabled.find(option => normalize(option.label).startsWith(text));
      if (match) setCursor(match.value);
    }
  }

  return createPortal(
    <dialog ref={dialog} id={popupId} dir="rtl" aria-label={label} className="owj-select-popup"
      onKeyDown={navigate} onCancel={event => { event.preventDefault(); onDismiss(); }}>
      <header className="owj-select-heading">
        <strong>{label}</strong>
        <button type="button" aria-label="بستن" onClick={() => onDismiss()}><Icon name="close" size={18} /></button>
      </header>
      {searchable && <input ref={search} className="owj-select-search" type="search" autoComplete="off"
        placeholder={searchPlaceholder} aria-label={searchPlaceholder} aria-controls={listId} value={query}
        onChange={event => { setQuery(event.target.value); setCursor(undefined); }} />}
      <div ref={list} role="listbox" id={listId} tabIndex={0} aria-label={label}
        aria-multiselectable={multiple || undefined} aria-activedescendant={activeId} className="owj-select-options">
        {visible.map((option, index) => (
          <div key={option.value} id={listId + "-" + index} role="option" aria-selected={selected.has(option.value)}
            aria-disabled={option.disabled || undefined} data-active={option === active || undefined}
            onClick={() => pick(option)} className="owj-select-option">
            <span dir="auto">{option.label}</span>
            {selected.has(option.value) && <Icon name="check" size={18} />}
          </div>
        ))}
      </div>
      {!visible.length && <p className="owj-select-empty" role="status">گزینه‌ای پیدا نشد.</p>}
      {multiple && <footer className="owj-select-actions">
        <button type="button" disabled={!value.length} onClick={() => onChange([])}>پاک کردن انتخاب‌ها</button>
        <button type="button" onClick={() => onDismiss()}>پایان انتخاب</button>
      </footer>}
    </dialog>, document.body
  );
}

export default function DynamicSelect({ id, label, options, value, onChange, multiple = false, allowCustom = false,
  searchable = allowCustom || multiple || options.length >= 8, placeholder = "انتخاب کنید", searchPlaceholder = "جستجو در گزینه‌ها",
  compact = false, disabled = false }) {
  const popupId = useId();
  const trigger = useRef(null);
  const [openFrom, setOpenFrom] = useState(null);
  const open = openFrom !== null && !disabled;
  if (disabled && openFrom !== null) setOpenFrom(null);
  const dismiss = useCallback((restoreFocus = true) => {
    setOpenFrom(null);
    if (restoreFocus) trigger.current?.focus({ preventScroll: true });
  }, []);
  const first = multiple ? value[0] : value;
  const selectedLabel = options.find(option => option.value === first)?.label;
  const display = multiple && value.length > 1
    ? `${value.length.toLocaleString("fa-IR")} انتخاب شده`
    : selectedLabel ?? ((allowCustom || multiple) && first ? first : placeholder);
  return <>
    <button type="button" id={id} ref={trigger} role="combobox" disabled={disabled}
      aria-label={label} aria-describedby={popupId + "-value"} aria-haspopup="dialog" aria-expanded={open}
      aria-controls={open ? popupId : undefined} className={`owj-select-trigger${compact ? " owj-select-compact" : ""}`}
      onClick={() => setOpenFrom(open ? null : "current")}
      onKeyDown={event => {
        if (["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) {
          event.preventDefault();
          setOpenFrom(event.key === "Home" ? "first" : event.key === "End" ? "last" : "current");
        }
      }}>
      <span id={popupId + "-value"} dir="auto">{display}</span><i aria-hidden="true" />
    </button>
    {open && <SelectPopup trigger={trigger} popupId={popupId} label={label} options={options} value={value}
      multiple={multiple} searchable={searchable} allowCustom={allowCustom} searchPlaceholder={searchPlaceholder}
      initialEdge={openFrom} onChange={onChange} onDismiss={dismiss} />}
  </>;
}
