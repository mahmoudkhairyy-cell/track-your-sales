"use client";

import { createPortal } from "react-dom";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type ReactNode,
} from "react";

/** بيقرا مدة الحركة من متغيرات CSS عشان الـ JS يفضل متزامن مع الـ CSS. */
export function cssMs(name: string, fallback: number): number {
  if (typeof window === "undefined") return fallback;
  const raw = window.getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  const value = Number.parseFloat(raw);
  if (!Number.isFinite(value)) return fallback;
  return raw.endsWith("ms") || raw === "" ? value : value * 1000;
}

/**
 * presence لحركة الخروج: بيفضل مرسوم بعد ما open يبقى false لحد ما حركة القفل تخلص،
 * وبيرجّع entered عشان كلاس الفتح يتضاف بعد أول إطار (فتح متحرك من أول مرة).
 */
export function usePresence(open: boolean, cssVar: string, fallbackMs: number) {
  const [closing, setClosing] = useState(false);
  const [entered, setEntered] = useState(false);
  const [prevOpen, setPrevOpen] = useState(open);
  // ضبط الحالة أثناء الرسم: أول ما open يبقى false بنعلّم closing في نفس الرسم،
  // عشان العنصر ميتشالش قبل ما حركة القفل تبدأ.
  /* eslint-disable react-hooks/set-state-in-effect */
  if (prevOpen !== open) {
    setPrevOpen(open);
    setClosing(!open);
  }
  useEffect(() => {
    if (open) {
      const id = window.requestAnimationFrame(() => setEntered(true));
      return () => window.cancelAnimationFrame(id);
    }
    setEntered(false);
    if (!closing) return;
    const id = window.setTimeout(() => setClosing(false), cssMs(cssVar, fallbackMs));
    return () => window.clearTimeout(id);
  }, [open, closing, cssVar, fallbackMs]);
  /* eslint-enable react-hooks/set-state-in-effect */
  return { render: open || closing, closing, entered };
}

export function Spinner({ label = "بيحمّل..." }: { label?: string }) {
  return (
    <div className="flex items-center justify-center gap-3 py-10 text-[#927b69]">
      <span className="h-5 w-5 animate-spin rounded-full border-2 border-[#bd4b0a] border-t-transparent" />
      <span>{label}</span>
    </div>
  );
}

/** هيكل تحميل للملاحظات: كروت بنفس شكل الملاحظة بدل الدوّارة. */
export function ListSkeleton({ label = "بيحمّل...", rows = 3 }: { label?: string; rows?: number }) {
  return (
    <div className="space-y-3" role="status" aria-label={label}>
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="rounded-[20px] border border-white bg-white p-4">
          <div className="skeleton-bone h-4 w-2/5 rounded-full" />
          <div className="skeleton-bone mt-3 h-3 w-full rounded-full" />
          <div className="skeleton-bone mt-2 h-3 w-3/4 rounded-full" />
        </div>
      ))}
      <span className="sr-only">{label}</span>
    </div>
  );
}

export function PageSkeleton({ label = "بيحمّل...", rows = 3 }: { label?: string; rows?: number }) {
  return (
    <div className="tys-page flex flex-col gap-4" role="status" aria-busy="true" aria-live="polite">
      <span className="sr-only">{label}</span>
      <section className="orn-rich-card rounded-[24px] border bg-white p-5">
        <div className="skeleton-bone h-3 w-24 rounded-full" />
        <div className="skeleton-bone mt-3 h-7 w-48 rounded-xl" />
        <div className="skeleton-bone mt-4 h-2 w-full rounded-full" />
      </section>
      {Array.from({ length: rows }).map((_, index) => (
        <section key={index} className="orn-rich-card rounded-[24px] border bg-white p-4">
          <div className="flex items-center gap-3">
            <div className="skeleton-bone h-11 w-11 shrink-0 rounded-2xl" />
            <div className="flex-1">
              <div className="skeleton-bone h-3.5 w-2/5 rounded-full" />
              <div className="skeleton-bone mt-2 h-3 w-1/4 rounded-full" />
            </div>
            <div className="skeleton-bone h-12 w-12 shrink-0 rounded-full" />
          </div>
          <div className="skeleton-bone mt-4 h-2 w-full rounded-full" />
        </section>
      ))}
    </div>
  );
}

export function EmptyState({
  title,
  text,
  action,
}: {
  title: string;
  text: string;
  action?: ReactNode;
}) {
  return (
    <div className="orn-rich-card rounded-[28px] border border-dashed border-[#edc6a8] bg-white px-5 py-10 text-center shadow-[0_1px_2px_rgba(43,20,0,.04)]">
      <p className="text-lg font-extrabold text-[#2d2119]">{title}</p>
      <p className="mx-auto mt-2 max-w-md text-sm leading-7 text-[#927b69]">{text}</p>
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  );
}

export function Banner({
  tone = "info",
  children,
}: {
  tone?: "info" | "error" | "success" | "warn";
  children: ReactNode;
}) {
  const tones = {
    info: "bg-[#fff0e2] text-[#bd4b0a] border-[#f2e4d8]",
    error: "bg-red-50 text-red-900 border-red-200",
    success: "bg-emerald-50 text-emerald-950 border-emerald-200",
    warn: "bg-amber-50 text-amber-950 border-amber-200",
  };
  return <div role={tone === "error" ? "alert" : "status"} aria-live={tone === "error" ? "assertive" : "polite"} className={`${tone === "error" ? "tys-shake" : "tys-rise-sm"} rounded-2xl border px-4 py-3 text-sm leading-7 ${tones[tone]}`}>{children}</div>;
}

export function PrimaryButton({
  children,
  className = "",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      {...props}
      className={`inline-flex min-h-12 w-full items-center justify-center rounded-full bg-gradient-to-br from-[#bd4b0a] to-[#e96812] px-4 text-base font-extrabold text-white shadow-[0_12px_28px_rgba(190,90,0,0.35)] transition duration-200 hover:-translate-y-0.5 hover:shadow-[0_15px_32px_rgba(190,90,0,0.28)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#e96812] enabled:active:translate-y-0 enabled:active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60 ${className}`}
    >
      {children}
    </button>
  );
}

/** زرار حفظ: كلمته -> دوّارة -> علامة صح خضرا -> يرجع لكلمته. من غير مكتبات. */
export function SaveButton({
  pending,
  failed = false,
  idleLabel,
  busyLabel = "بنحفظ",
  doneLabel = "اتحفظ",
  className = "",
  disabled,
  ...props
}: Omit<ButtonHTMLAttributes<HTMLButtonElement>, "children"> & {
  pending: boolean;
  failed?: boolean;
  idleLabel: ReactNode;
  busyLabel?: string;
  doneLabel?: string;
}) {
  const [phase, setPhase] = useState<"idle" | "busy" | "done">("idle");
  const was = useRef(false);
  const startedAt = useRef(0);
  const failedRef = useRef(failed);
  useEffect(() => { failedRef.current = failed; }, [failed]);
  /* eslint-disable react-hooks/set-state-in-effect */
  useEffect(() => {
    if (pending) {
      was.current = true;
      startedAt.current = Date.now();
      setPhase("busy");
      return;
    }
    if (!was.current) return;
    was.current = false;
    if (failedRef.current) { setPhase("idle"); return; }
    // الحفظ المحلي بيخلص في لحظة: بنسيب الدوّارة 500ms على الأقل عشان العين تلحقها.
    const wait = Math.max(0, 500 - (Date.now() - startedAt.current));
    let back = 0;
    const toDone = window.setTimeout(() => {
      setPhase("done");
      back = window.setTimeout(() => setPhase("idle"), 1300);
    }, wait);
    return () => { window.clearTimeout(toDone); window.clearTimeout(back); };
  }, [pending]);
  /* eslint-enable react-hooks/set-state-in-effect */
  return (
    <PrimaryButton
      {...props}
      disabled={disabled || phase !== "idle"}
      data-phase={phase}
      aria-busy={phase === "busy"}
      className={`tys-sb ${className}`}
    >
      <span className="tys-sb-slot tys-sb-idle">{idleLabel}</span>
      <span className="tys-sb-slot tys-sb-busy" aria-hidden={phase !== "busy"}>
        <i className="tys-sb-spin" aria-hidden="true" />
        <span>{busyLabel}</span>
      </span>
      <span className="tys-sb-slot tys-sb-done" aria-hidden={phase !== "done"}>
        <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" /></svg>
        <span>{doneLabel}</span>
      </span>
      <span className="sr-only" role="status">{phase === "done" ? doneLabel : ""}</span>
    </PrimaryButton>
  );
}

/** سهم الأكورديون (Fluent): بيلف 180 درجة بحركة هادية لما data-open بتبقى true على أي أب فيه .t-acc. */
export function FluentChevron({ open, className = "" }: { open?: boolean; className?: string }) {
  return (
    <span className={`t-acc-chevron h-5 w-5 shrink-0 ${className}`} data-open-self={open === undefined ? undefined : open ? "true" : "false"} aria-hidden="true">
      <svg viewBox="0 0 16 16" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M4 6.5L8 10.5L12 6.5" />
      </svg>
    </span>
  );
}

/** بديل <details>: نفس الاستخدام، بس بيفتح ويقفل بحركة Fluent وسهم بيلف. من غير مكتبات. */
export function FluentDetails({
  summary,
  children,
  defaultOpen = false,
  className = "",
  summaryClassName = "",
}: {
  summary: ReactNode;
  children: ReactNode;
  defaultOpen?: boolean;
  className?: string;
  summaryClassName?: string;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const id = useId();
  return (
    <div className={`t-acc ${className}`} data-open={open ? "true" : "false"}>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen((v) => !v)}
        className={`t-acc-head flex w-full items-center justify-between gap-3 text-right ${summaryClassName}`}
      >
        <span className="min-w-0 flex-1">{summary}</span>
        <FluentChevron className="text-[var(--color-primary-700)]" />
      </button>
      <div className="t-acc-panel" id={id}>
        <div className="t-acc-panel-inner">{children}</div>
      </div>
    </div>
  );
}

export function SecondaryButton({
  children,
  className = "",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      {...props}
      className={`inline-flex min-h-12 items-center justify-center rounded-full border border-[#f0dfd2] bg-white px-4 text-base font-bold text-[#514238] shadow-[0_4px_12px_rgba(115,58,20,0.04)] transition duration-200 hover:-translate-y-0.5 hover:border-[#e8b48e] hover:bg-[#fffaf5] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#e96812] disabled:opacity-60 ${className}`}
    >
      {children}
    </button>
  );
}


export function Field({
  label,
  children,
  hint,
}: {
  label: string;
  children: ReactNode;
  hint?: string;
}) {
  return (
    <label className="block">
      <span className="mb-2 block text-sm font-bold text-[#5f4939]">{label}</span>
      {children}
      {hint ? <span className="mt-1 block text-xs leading-6 text-neutral-500">{hint}</span> : null}
    </label>
  );
}

export const inputClass =
  "min-h-12 w-full rounded-2xl border border-[#f2e4d8] bg-white px-4 text-base text-[#241f1b] shadow-[0_2px_8px_rgba(115,58,20,0.025)] outline-none ring-[#bd4b0a] transition duration-150 placeholder:text-[#b5a69b] focus:border-[#e96812] focus:ring-2 focus:ring-[#e96812]/15";

type ToastAction = { label: string; onClick: () => void };
type Toast = { id: number; type: "success" | "error" | "info"; text: string; action?: ToastAction; closing?: boolean; open?: boolean };

const ToastContext = createContext<{
  push: (type: Toast["type"], text: string, action?: ToastAction) => void;
} | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  // القفل بيعلّم التوست closing الأول، وبعد ما حركة الخروج تخلص بيتشال من القايمة.
  const dismiss = useCallback((id: number) => {
    setToasts((current) => current.map((toast) => (toast.id === id ? { ...toast, closing: true } : toast)));
    window.setTimeout(() => {
      setToasts((current) => current.filter((toast) => toast.id !== id));
    }, cssMs("--toast-close", 250));
  }, []);
  const push = useCallback((type: Toast["type"], text: string, action?: ToastAction) => {
    const id = Date.now() + Math.random();
    setToasts((current) => [...current, { id, type, text, action, open: false }]);
    // الفتح بيحصل بعد أول إطار، عشان حركة الدخول تبان بدل ما التوست يظهر فجأة.
    window.requestAnimationFrame(() => {
      setToasts((current) => current.map((toast) => (toast.id === id ? { ...toast, open: true } : toast)));
    });
    window.setTimeout(() => dismiss(id), action ? 7000 : 4200);
  }, [dismiss]);
  const value = useMemo(() => ({ push }), [push]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div role="status" aria-live="polite" aria-atomic="false" className="pointer-events-none fixed top-4 left-1/2 z-[70] flex w-[min(92vw,420px)] -translate-x-1/2 flex-col gap-2">
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className={`t-toast ${toast.open && !toast.closing ? "is-open" : ""} rounded-2xl px-4 py-3 text-sm font-bold shadow-lg ${
              toast.type === "success"
                ? "bg-[#bd4b0a] text-white"
                : toast.type === "error"
                  ? "bg-red-600 text-white"
                  : "bg-[#fff0e2] text-[#8b3d0a] ring-1 ring-[#f1d7c2]"
            }`}
          >
            <div className="flex items-center justify-between gap-3">
              <span>{toast.text}</span>
              {toast.action ? (
                <button
                  type="button"
                  onClick={() => {
                    toast.action?.onClick();
                    dismiss(toast.id);
                  }}
                  className={`pointer-events-auto shrink-0 rounded-full border px-3 py-1 text-xs font-extrabold transition ${
                    toast.type === "info"
                      ? "border-[#8b3d0a]/40 text-[#8b3d0a] hover:bg-[#8b3d0a]/10"
                      : "border-white/70 text-white hover:bg-white/15"
                  }`}
                >
                  {toast.action.label}
                </button>
              ) : null}
            </div>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error("ToastProvider missing");
  return ctx;
}

export function Modal({
  open,
  title,
  children,
  onClose,
}: {
  open: boolean;
  title: string;
  children: ReactNode;
  onClose: () => void;
}) {
  const titleId = useId();
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);
  const dialogRef = useRef<HTMLDivElement>(null);
  const overlayRef = useRef<HTMLDivElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const presence = usePresence(open, "--modal-close-dur", 150);
  // إدارة التركيز داخل النافذة: نقل التركيز عند الفتح، وحصر Tab، وإعادته بعد الإغلاق.
  useEffect(() => {
    if (!open) return;
    previousFocusRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const dialog = dialogRef.current;
    const getFocusable = () => dialog?.querySelectorAll<HTMLElement>(
      'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
    ) ?? [];
    const first = getFocusable()[0];
    (first ?? dialog)?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onCloseRef.current();
        return;
      }
      if (event.key !== "Tab") return;
      const items = getFocusable();
      if (!items.length) {
        event.preventDefault();
        dialog?.focus();
        return;
      }
      const firstItem = items[0];
      const lastItem = items[items.length - 1];
      if (event.shiftKey && (document.activeElement === firstItem || document.activeElement === dialog)) {
        event.preventDefault();
        lastItem.focus();
      } else if (!event.shiftKey && document.activeElement === lastItem) {
        event.preventDefault();
        firstItem.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      const previousFocus = previousFocusRef.current;
      previousFocusRef.current = null;
      window.setTimeout(() => previousFocus?.focus(), 0);
    };
  }, [open]);
  // عزل بقية الصفحة عن قارئات الشاشة ولوحة المفاتيح أثناء فتح النافذة.
  useEffect(() => {
    if (!open || !overlayRef.current) return;
    const siblings = Array.from(document.body.children).filter(
      (element): element is HTMLElement => element instanceof HTMLElement && element !== overlayRef.current,
    );
    const previous = siblings.map((element) => ({
      element,
      inert: element.inert,
      ariaHidden: element.getAttribute("aria-hidden"),
    }));
    siblings.forEach((element) => {
      element.inert = true;
      element.setAttribute("aria-hidden", "true");
    });
    return () => {
      previous.forEach(({ element, inert, ariaHidden }) => {
        element.inert = inert;
        if (ariaHidden === null) element.removeAttribute("aria-hidden");
        else element.setAttribute("aria-hidden", ariaHidden);
      });
    };
  }, [open]);
  // زرار الرجوع في الموبايل بيقفل النافذة الأول، بدل ما يسيبها مفتوحة ويرجّعك لصفحة قبلها.
  useEffect(() => {
    if (!open) return;
    const current = (window.history.state ?? {}) as Record<string, unknown>;
    window.history.pushState({ ...current, tysModal: true }, "");
    let closedByBack = false;
    const onPop = () => {
      closedByBack = true;
      onCloseRef.current();
    };
    window.addEventListener("popstate", onPop);
    return () => {
      window.removeEventListener("popstate", onPop);
      // لو اتقفلت من الزرار (مش من الرجوع)، نشيل الخطوة اللي ضفناها.
      if (!closedByBack && (window.history.state as { tysModal?: boolean } | null)?.tysModal) {
        window.history.back();
      }
    };
  }, [open]);
  if (!presence.render) return null;
  // بنرسم النافذة على الـ body مباشرة، عشان أي transform في الصفحة ما يحبسهاش جوه المحتوى.
  return createPortal(
    <div ref={overlayRef} className={`t-modal-veil ${presence.entered && !presence.closing ? "is-open" : ""} ${presence.closing ? "is-closing" : ""} fixed inset-0 z-[9999] flex items-center justify-center bg-[#4b3024]/45 p-3 backdrop-blur-[3px]`}>
      <button className="absolute inset-0" aria-label="إغلاق" tabIndex={-1} onClick={onClose} />
      <div ref={dialogRef} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby={titleId} className={`t-modal ${presence.entered && !presence.closing ? "is-open" : ""} ${presence.closing ? "is-closing" : ""} orn-rich-card relative z-[1] max-h-[min(90dvh,760px)] w-full max-w-lg overflow-y-auto overscroll-contain rounded-[28px] border border-[#f1dfd0] bg-white p-5 text-[#38291f] shadow-[0_24px_70px_rgba(77,44,25,0.20)]`}>
        <div className="mb-4 flex items-start justify-between gap-3">
          <h2 id={titleId} className="text-lg font-extrabold text-neutral-900">{title}</h2>
          <button type="button" onClick={onClose} aria-label="إغلاق" className="min-h-10 min-w-10 rounded-full text-xl text-neutral-500">
            ×
          </button>
        </div>
        {children}
      </div>
    </div>,
    document.body,
  );
}
