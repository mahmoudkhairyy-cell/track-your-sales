"use client";

import { FormEvent, useEffect, useState } from "react";
import Link from "next/link";
import { KPI_CATALOG, kpiEmoji, unitEn } from "@/lib/constants";
import { sumWeights } from "@/lib/calculations";
import { Banner, Field, PageSkeleton, SaveButton, inputClass, useToast } from "@/components/ui";
import { ApiError, api } from "@/lib/client";
import { readProfile } from "@/lib/local-api";
import type { WorkingDays } from "@/lib/types";
import type { KpiKey } from "@/lib/constants";
import { useMonth } from "@/components/AppShell";
import { KpiIcon } from "@/components/KpiIcon";
import { effectiveHolidayDates, workingDatesInMonth } from "@/lib/dates";
import { Bounce } from "@/components/motion";

type KpiForm = {
  kpiKey: KpiKey;
  target: number;
  weight: number;
  unitAr: string;
  sortOrder: number;
};

type Holiday = { date: string; note: string | null };
type QualityKey = "kyc" | "visits" | "training" | "pos" | "csat";
/** الكواليتي = الـChecklist بس، بأوزانه المعتمدة. */
type Quality = { checks?: Partial<Record<QualityKey, boolean>> };
const ZERO_QUALITY_FORM: Quality = { checks: {} };


function settingsSnapshot(v: { fullCommission: number; workingDays: unknown; kpis: unknown; holidays: unknown; leaveCount: number | null; quality: unknown }) {
  return JSON.stringify({ fullCommission: v.fullCommission, workingDays: v.workingDays, kpis: v.kpis, holidays: v.holidays, leaveCount: v.leaveCount, quality: v.quality });
}

export default function TargetPage() {
  const toast = useToast();
  const month = useMonth();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [fullCommission, setFullCommission] = useState(6000);
  const [workingDays, setWorkingDays] = useState<WorkingDays>({
    sat: true,
    sun: true,
    mon: true,
    tue: true,
    wed: true,
    thu: true,
    fri: false,
  });
  const [kpis, setKpis] = useState<KpiForm[]>([]);
  const [holidays, setHolidays] = useState<Holiday[]>([]);
  // عدد الإجازات بيكتبه الموظف بإيده لكل شهر (null = لسه ما كتبوش).
  const [leaveCount, setLeaveCount] = useState<number | null>(null);
  const [quality, setQuality] = useState<Quality>(ZERO_QUALITY_FORM);
  const [yy, mm] = month.split("-").map(Number);
  const monthDays = Array.from({ length: new Date(Date.UTC(yy, mm, 0)).getUTCDate() }, (_, i) => `${month}-${String(i + 1).padStart(2, "0")}`);
  const firstWeekdayOffset = (new Date(Date.UTC(yy, mm - 1, 1)).getUTCDay() + 1) % 7;
  const [saved, setSaved] = useState(false);
  const [baseline, setBaseline] = useState<string | null>(null);
  // تيم ليدر فرع OB: عنده صفحة متابعة فريق جنب صفحة التارجت.
  const [isObTeamLeader, setIsObTeamLeader] = useState(false);
  useEffect(() => {
    const id = setTimeout(() => {
      const profile = readProfile();
      setIsObTeamLeader(profile.role === "team_leader" && profile.branch.startsWith("OB."));
    }, 0);
    return () => clearTimeout(id);
  }, []);
  useEffect(() => {
    let cancelled = false;
    queueMicrotask(() => {
      if (!cancelled) {
        setLoading(true);
        setError("");
      }
    });
    api<{ settings: { saved: boolean; fullCommission: number; workingDays: WorkingDays; kpis: KpiForm[]; holidays: Holiday[]; leaveCount?: number; quality: Quality } }>(
      `/api/months/${month}`,
    )
      .then((result) => {
        if (cancelled) return;
        setSaved(result.settings.saved);
        setFullCommission(result.settings.fullCommission);
        setWorkingDays(result.settings.workingDays);
        setKpis(result.settings.kpis);
        setHolidays(result.settings.holidays);
        const loadedLeave = result.settings.saved ? Math.max(result.settings.leaveCount ?? 0, result.settings.holidays.length) : null;
        setLeaveCount(loadedLeave);
        setQuality(result.settings.quality ?? ZERO_QUALITY_FORM);
        setBaseline(
          settingsSnapshot({
            fullCommission: result.settings.fullCommission,
            workingDays: result.settings.workingDays,
            kpis: result.settings.kpis,
            holidays: result.settings.holidays,
            leaveCount: loadedLeave,
            quality: result.settings.quality ?? ZERO_QUALITY_FORM,
          }),
        );
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof ApiError || err instanceof Error ? err.message : "ماقدرناش نحمّل الإعدادات. اتأكد من النت وحاول تاني.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [month]);

  const weightSum = sumWeights(kpis);

  const snapshot = settingsSnapshot({ fullCommission, workingDays, kpis, holidays, leaveCount, quality });
  const dirty = baseline !== null && snapshot !== baseline;
  const saveState = saving
    ? { label: "⏳ جارٍ الحفظ", tone: "bg-amber-50 text-amber-800 ring-1 ring-amber-200" }
    : error && !dirty
      ? { label: "⚠️ تعذر الحفظ", tone: "bg-red-50 text-red-700 ring-1 ring-red-200" }
      : dirty
        ? { label: "● تغييرات غير محفوظة", tone: "bg-[var(--color-primary-50)] text-[var(--color-primary-700)] ring-1 ring-[#f3d6c0]" }
        : saved
          ? { label: "✓ محفوظ", tone: "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-100" }
          : { label: "● محتاجة حفظ", tone: "bg-[var(--color-primary-50)] text-[var(--color-primary-700)] ring-1 ring-[#f3d6c0]" };

  async function onSave(event: FormEvent) {
    event.preventDefault();
    setError("");
    if (leaveCount === null) {
      const message = "اكتب عدد إجازاتك للشهر ده الأول (اكتب 0 لو مفيش) قبل ما تحفظ.";
      setError(message);
      document.getElementById("holidays-confirm")?.scrollIntoView({ behavior: "smooth", block: "center" });
      toast.push("error", message);
      return;
    }
    if (Math.abs(sumWeights(kpis) - 100) > 0.01) {
      const message = `مجموع الأوزان لازم يبقى 100%. دلوقتي ${sumWeights(kpis)}%`;
      setError(message);
      toast.push("error", message);
      return;
    }
    const submitted = settingsSnapshot({ fullCommission, workingDays, kpis, holidays, leaveCount, quality });
    setSaving(true);
    try {
      await api<{ message: string; settings: { saved: boolean } }>(`/api/months/${month}`, {
        method: "PUT",
        body: JSON.stringify({
          fullCommission,
          workingDays,
          kpis,
          holidays,
          leaveCount,
          quality,
        }),
      });
      setSaved(true);
      setBaseline(submitted);
      window.dispatchEvent(new Event("tys-settings-saved"));
      toast.push("success", "✅ تمام! إعدادات الشهر اتحفظت");
    } catch (err) {
      const message = err instanceof ApiError || err instanceof Error ? err.message : "ماقدرناش نحفظ الإعدادات. اتأكد من النت وحاول تاني.";
      setError(message);
      toast.push("error", message);
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <PageSkeleton label="ثواني… بنحمّل إعدادات التارجت" rows={3} />;

  return (
    <form className="tys-page tys-page-target mx-auto max-w-6xl space-y-5 pb-4" onSubmit={onSave}>
      <section className="orn-rich-card relative isolate overflow-hidden rounded-[28px] border border-white bg-white p-5 shadow-[0_1px_2px_rgba(43,20,0,.04)] sm:p-6">
        <div className="relative">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[11px] font-black text-[var(--color-primary-700)]">إعداد الشهر</p>
              <h1 className="mt-1 text-2xl font-black tracking-tight text-[var(--color-text-primary)] sm:text-3xl">التارجت</h1>
              <p className="mt-1.5 max-w-md text-xs leading-6 text-[var(--color-text-secondary)]">كل إعدادات الشهر في مكان واحد — راجع أهدافك قبل الحفظ.</p>
            </div>
            <span role="status" aria-live="polite" className={`shrink-0 rounded-full px-3 py-1.5 text-[11px] font-extrabold ${saveState.tone}`}>
              <Bounce value={saveState.label}>{saveState.label}</Bounce>
            </span>
          </div>
        </div>
      </section>

      {isObTeamLeader ? (
        <Link href="/team" className="flex items-center justify-between gap-3 rounded-[24px] border border-white bg-white p-4 shadow-[0_1px_2px_rgba(43,20,0,.04)] transition hover:border-[#e5b58e]">
          <span className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[var(--color-primary-50)] text-lg">👥</span>
            <span>
              <span className="block text-sm font-black text-[var(--color-text-primary)]">متابعة الفريق</span>
              <span className="mt-0.5 block text-[11px] font-semibold text-[var(--color-text-secondary)]">تابع إنجاز فريق فرعك (فروع OB)</span>
            </span>
          </span>
          <span className="text-lg text-[var(--color-primary-700)]" aria-hidden="true">‹</span>
        </Link>
      ) : null}

      <section id="holidays-confirm" className="orn-rich-card rounded-[24px] border-2 border-[var(--color-primary-700)] bg-[var(--color-primary-50)] p-4 text-[var(--color-primary-700)]">
        <p className="text-sm font-black">📅 عدد إجازاتك الشهر ده</p>
        <p className="mt-1 text-xs leading-6">اكتب عدد أيام الإجازة بتاعتك لهذا الشهر بإيدك (اكتب 0 لو مفيش). تقدر كمان تعلّم أيام معينة في التقويم تحت.</p>
        <input
          aria-label="عدد الإجازات"
          className={`${inputClass} mt-3 w-28 text-center text-xl font-black`}
          type="number"
          inputMode="numeric"
          min={0}
          max={monthDays.length}
          step="1"
          value={leaveCount === null ? "" : leaveCount}
          placeholder="0"
          onChange={(e) => {
            if (e.target.value === "") { setLeaveCount(null); return; }
            setLeaveCount(Math.min(monthDays.length, Math.max(0, Math.floor(Number(e.target.value) || 0))));
          }}
        />
        {leaveCount !== null && leaveCount < holidays.length ? (
          <p className="mt-2 text-xs font-bold">عندك {holidays.length} يوم معلّم في التقويم، فالعدد هيبقى {holidays.length} على الأقل.</p>
        ) : null}
      </section>

      <section className="orn-rich-card overflow-hidden rounded-[28px] border border-white bg-white p-4 shadow-[0_1px_2px_rgba(43,20,0,.04)]">
        <div className="grid grid-cols-3 gap-2 text-center">
          <div className="orn-rich-card rounded-2xl border border-white bg-white px-2 py-3 shadow-[0_1px_2px_rgba(43,20,0,.04)]"><p className="text-2xl font-black tabular-nums text-[var(--color-text-primary)]">{monthDays.length}</p><p className="text-[11px] text-[var(--color-text-secondary)]">أيام الشهر</p></div>
          <div className="orn-rich-card rounded-2xl border border-white bg-white px-2 py-3 shadow-[0_1px_2px_rgba(43,20,0,.04)]"><p className="text-2xl font-black tabular-nums text-[var(--color-text-primary)]">{Math.max(leaveCount ?? 0, holidays.length)}</p><p className="text-[11px] text-[var(--color-text-secondary)]">إجازات</p></div>
          <div className="orn-rich-card rounded-2xl border border-white bg-white px-2 py-3 shadow-[0_1px_2px_rgba(43,20,0,.04)]"><p className="text-2xl font-black tabular-nums text-[var(--color-text-primary)]">{workingDatesInMonth(month, workingDays, effectiveHolidayDates(month, workingDays, holidays.map((item) => item.date), leaveCount)).length}</p><p className="text-[11px] text-[var(--color-text-secondary)]">أيام شغل</p></div>
        </div>
      </section>

      {kpis.some((k) => k.weight > 0) ? (
        <section className="orn-rich-card rounded-[28px] border border-white bg-white p-4 shadow-[0_1px_2px_rgba(43,20,0,.04)]">
          <p className="text-sm font-black text-[var(--color-text-primary)]">توزيع الأوزان</p>
          <div className="mt-3 flex h-3 w-full overflow-hidden rounded-full bg-[var(--color-surface-cream)]">
            {kpis.filter((k) => k.weight > 0).map((k, i) => (
              <span key={k.kpiKey} className="tys-bar-seg" style={{ width: `${k.weight}%`, background: ["var(--color-primary-600)", "var(--color-primary-500)", "var(--color-primary-700)", "#e7a06a", "#f2c49f"][i % 5] }} />
            ))}
          </div>
          <ul className="mt-3 grid grid-cols-2 gap-2 text-xs font-bold text-[var(--color-text-secondary)]">
            {kpis.filter((k) => k.weight > 0).map((k, i) => (
              <li key={k.kpiKey} className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-full" style={{ background: ["var(--color-primary-600)", "var(--color-primary-500)", "var(--color-primary-700)", "#e7a06a", "#f2c49f"][i % 5] }} />
                <span className="truncate">{kpiEmoji(k.kpiKey)} {KPI_CATALOG.find((c) => c.key === k.kpiKey)?.nameEn ?? k.kpiKey}</span>
                <span className="mr-auto tabular-nums text-[var(--color-text-primary)]">{k.weight}%</span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section className="orn-rich-card rounded-[28px] border border-white bg-white p-4 shadow-[0_1px_2px_rgba(43,20,0,.04)] sm:p-5">
        <div className="mb-4 flex items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-black text-[var(--color-text-primary)]">تقويم الإجازات</h2>
            <p className="mt-1 text-[11px] text-[#7a6552]">اختار الأيام اللي مش هتشتغل فيها</p>
          </div>
          <span className="rounded-xl bg-[var(--color-primary-50)] px-3 py-2 text-xs font-black text-[var(--color-primary-700)]">{month}</span>
        </div>
        <p className="mb-2 text-xs font-bold text-[var(--color-text-secondary)]">اختيار تاريخ الإجازة</p>
        <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-bold text-[#7a6552]">
          {["سبت", "أحد", "اتنين", "تلات", "أربع", "خميس", "جمعة"].map((d) => (
            <span key={d} className="py-1">{d}</span>
          ))}
        </div>
        <div className="mt-1 grid grid-cols-7 gap-1">
          {Array.from({ length: firstWeekdayOffset }).map((_, i) => (
            <span key={`pad-${i}`} />
          ))}
          {monthDays.map((date) => {
            const isHoliday = holidays.some((item) => item.date === date);
            return (
              <button
                key={date}
                type="button"
                aria-pressed={isHoliday}
                aria-label={`${date}${isHoliday ? " — إجازة" : ""}`}
                onClick={() => {
                  const next = holidays.some((item) => item.date === date)
                    ? holidays.filter((row) => row.date !== date)
                    : [...holidays, { date, note: null }].sort((a, b) => a.date.localeCompare(b.date));
                  setHolidays(next);
                  setLeaveCount((current) => Math.max(current ?? 0, next.length));
                }}
                className={`flex aspect-square items-center justify-center rounded-xl text-sm font-extrabold transition duration-200 hover:scale-[1.04] active:scale-95 ${
                  isHoliday ? "bg-gradient-to-br from-[var(--color-primary-600)] to-[var(--color-primary-500)] text-white shadow-sm" : "border border-[#f3e6dc] bg-[#fff8f1] text-[var(--color-text-primary)]"
                }`}
              >
                {Number(date.slice(8, 10))}
              </button>
            );
          })}
        </div>
        <p className="mt-3 text-center text-xs text-[var(--color-text-secondary)]">اختياري: اضغط يوم لتعليمه كإجازة (العدد فوق هو اللي بيتحسب)</p>
      </section>

      {error ? <Banner tone="error">❌ {error}</Banner> : null}

      <p className={`px-1 text-xs font-bold ${Math.abs(weightSum - 100) > 0.01 ? "text-amber-700" : "text-emerald-700"}`}>
        {Math.abs(weightSum - 100) > 0.01 ? `⚠️ الأوزان ${weightSum}%: ${weightSum < 100 ? `ناقص ${Math.round((100 - weightSum) * 100) / 100}%` : `زيادة ${Math.round((weightSum - 100) * 100) / 100}%`} (لازم 100% عشان تتحفظ)` : "✓ الأوزان 100%"}
      </p>

      <section className="orn-rich-card rounded-[28px] border border-white bg-white p-4 shadow-[0_1px_2px_rgba(43,20,0,.04)] sm:p-5">
        <Field label="الكوميشن الكامل (جنيه)">
          <input
            className={`${inputClass} text-xl font-black`}
            type="number"
            min={0}
            step="1"
            value={fullCommission || ""}
            placeholder="0"
            onChange={(e) => setFullCommission(Math.max(0, Number(e.target.value) || 0))}
          />
        </Field>
      </section>

      <section className="orn-rich-card rounded-[28px] border border-white bg-white p-4 shadow-[0_1px_2px_rgba(43,20,0,.04)]">
        <div className="mb-1 flex items-center justify-between">
          <h2 className="text-lg font-black">المؤشرات والأوزان</h2>
        </div>
        <p className="mb-2 rounded-xl bg-[var(--color-primary-50)] px-3 py-2 text-[11px] font-bold leading-5 text-[var(--color-primary-700)]">
          📌 الأوزان مختلفة للموظف والمدير. ده وزن {kpis.some((k) => k.kpiKey === "productivity" && k.weight > 0) ? "المدير" : "الموظف"}، وبيتحدد أوتوماتيك حسب اختيارك في أول مرة، ومش بيتعدل من التطبيق.
        </p>
        <div className="grid grid-cols-[minmax(0,1fr)_68px_60px] gap-1.5 border-b sm:grid-cols-[minmax(0,1fr)_74px_74px] sm:gap-2 border-dashed border-[var(--color-border)]/70 pb-2 text-[11px] font-bold text-[var(--color-text-secondary)]">
          <span>البند</span>
          <span className="text-center">الهدف</span>
          <span className="text-center">الوزن %</span>
        </div>
        {kpis.map((kpi, index) => {
          // الكواليتي بتتدخل في قسم الكواليتي تحت بس، ووزنها بيفضل محسوب في المجموع.
          if (kpi.kpiKey === "quality") return null;
          // الإنتاجية للمدير بس (وزنها صفر للموظف).
          if (kpi.kpiKey === "productivity" && kpi.weight === 0) return null;
          const catalog = KPI_CATALOG.find((item) => item.key === kpi.kpiKey);
          return (
            <div key={kpi.kpiKey} className="grid grid-cols-[minmax(0,1fr)_68px_60px] items-center gap-1.5 border-b sm:grid-cols-[minmax(0,1fr)_74px_74px] sm:gap-2 border-dashed border-[var(--color-border)]/70 py-2.5 last:border-0">
              <div className="flex min-w-0 items-center gap-2">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[var(--color-primary-50)] text-[var(--color-primary-700)]"><KpiIcon kpiKey={kpi.kpiKey} className="h-4 w-4" /></span>
                <div className="min-w-0">
                  <p className="truncate text-sm font-extrabold" dir="ltr">{catalog?.nameEn}</p>
                  {kpi.kpiKey === "new_orange_cash" ? (
                    <p className="text-[11px] font-bold text-[var(--color-primary-700)]">هدف بتحدده إنت، وسقفه 100% والزيادة بتتحسب Exist</p>
                  ) : (
                    <p className="text-[11px] text-[var(--color-text-secondary)]">{unitEn(kpi.unitAr)}</p>
                  )}
                </div>
              </div>
              <input
                aria-label={`تارجت ${catalog?.nameEn}`}
                className={`${inputClass} px-2 py-2 text-center text-sm font-black`}
                type="number"
                min={0}
                step="0.01"
                value={kpi.target || ""}
                placeholder="0"
                onChange={(e) => {
                  const target = Math.max(0, Number(e.target.value) || 0);
                  setKpis((current) => current.map((row, rowIndex) => (rowIndex === index ? { ...row, target } : row)));
                }}
              />
              <p aria-label={`وزن ${catalog?.nameEn}`} className="py-2 text-center text-sm font-black text-[var(--color-text-secondary)]">{kpi.weight}%</p>
            </div>
          );
        })}
      </section>

      <div className="sticky bottom-[calc(76px+env(safe-area-inset-bottom))] z-20 rounded-[24px] border border-white bg-[var(--color-surface-cream)]/95 p-2 shadow-[0_12px_30px_rgba(100,55,25,0.12)] backdrop-blur-xl lg:bottom-4">
      {error ? <p role="alert" className="mb-2 rounded-2xl bg-red-50 px-3 py-2 text-xs font-bold leading-5 text-red-700">❌ {error}</p> : null}
      <SaveButton type="submit" pending={saving} failed={!!error} disabled={saved && !dirty} idleLabel="💾 احفظ إعدادات الشهر" busyLabel="بنحفظ على السيرفر" doneLabel="اتحفظت" />
      </div>
    </form>
  );
}
