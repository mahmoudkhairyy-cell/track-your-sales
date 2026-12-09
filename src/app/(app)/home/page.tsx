"use client";

import { useRouter } from "next/navigation";
import { useEffect, useLayoutEffect, useState } from "react";
import { useToast } from "@/components/ui";
import { ErrorState } from "@/components/ui/ErrorState";
import { EmptyState } from "@/components/ui/EmptyState";
import { haptic } from "@/lib/prefs";
import { HomeSkeleton } from "@/components/Skeleton";
import { ApiError, apiNow } from "@/lib/client";
import { formatMoney, formatPercent, formatQty } from "@/lib/calculations";
import { useMonth } from "@/components/AppShell";
import { KpiIcon } from "@/components/KpiIcon";
import { RobotMascot } from "@/components/robot-mascot";
import { ReminderBell } from "@/components/ReminderBell";
import { HeroLetters, HeroLine, HeroReveal, SwapLabel, TextShimmer, WordsReveal } from "@/components/motion-kit";
import { CountText, KpiRingSvg, MonthDiamond, TrackFill } from "@/components/motion";
import { pushReport, readSyncStatus, type SyncStatus } from "@/lib/sync";

type KpiRow = {
  kpiKey: string;
  nameEn: string;
  unitAr: string;
  target: number;
  weight: number;
  achieved: number;
  percent: number;
  contribution: number;
  expectedToDate: number;
  remaining: number;
  overTarget: boolean;
  series?: number[];
  previousToDate?: number | null;
};

type Dashboard = {
  profile: { name: string; branch: string };
  yearMonth: string;
  monthLabel: string;
  todaySummary: { kpiKey: string; quantity: number; count: number }[];
  settingsSaved: boolean;
  kpis: KpiRow[];
  overall: number;
  expectedOverall?: number | null;
  estimatedCommission: number;
  rules: { belowKpis: string[]; clawBacks: string[]; belowOverall: boolean; walletDone: boolean };
  fullCommission: number;
  weightSum: number;
  weightWarning: boolean;
  empty: boolean;
  entriesCount: number;
  work: { total: number; elapsed: number; elapsedBeforeToday?: number; remaining: number };
  pace: { remaining: number; remainingDays: number; perDay: number | null; message: string };
  projection?: { overall: number; commission: number; basisDays: number } | null;
};



function greeting() {
  const hour = Number(new Intl.DateTimeFormat("en-GB", { hour: "2-digit", hour12: false, timeZone: "Africa/Cairo" }).format(new Date()));
  if (hour >= 5 && hour < 12) return "Good morning,";
  if (hour >= 12 && hour < 18) return "Good afternoon,";
  return "Good evening,";
}

export default function HomePage() {
  const router = useRouter();


  const [sync, setSync] = useState<SyncStatus | null>(null);
  const [retryState, setRetryState] = useState<"idle" | "busy" | "done">("idle");
  useEffect(() => {
    const refresh = () => setSync(readSyncStatus());
    refresh();
    window.addEventListener("tys-sync-status", refresh);
    return () => window.removeEventListener("tys-sync-status", refresh);
  }, []);
  const month = useMonth();
  const toast = useToast();
  // بنخزّن الشهر مع البيانات عشان نعرف إن اللي معروض يخص الشهر الحالي من غير setState متزامن جوه الـ effect.
  const [state, setState] = useState<{ month: string; data: Dashboard | null; error: string }>({
    month: "",
    data: null,
    error: "",
  });

  // البيانات محلية (localStorage) فبنقراها قبل أول رسم بعد التحميل: الشاشة تظهر بالأرقام مباشرة بدل هيكل تحميل لحظة.
  useLayoutEffect(() => {
    try {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- بيانات محلية متزامنة: لازم تتقري قبل أول رسم
      setState({ month, data: apiNow<Dashboard>(`/api/dashboard?month=${month}`), error: "" });
    } catch (err) {
      setState({
        month,
        data: null,
        error: err instanceof ApiError || err instanceof Error ? err.message : "ماقدرناش نحمّل البيانات. اتأكد من النت وحاول تاني.",
      });
    }
  }, [month]);

  const loading = state.month !== month;
  const { data, error } = state;

  // Count-up خفيف: تحديث DOM مباشرة لتجنب إعادة رسم الصفحة في كل frame.

  // احتفال هادي مرة واحدة في الشهر لما الإجمالي يوصل 100%.
  useEffect(() => {
    if (!data || loading || data.overall < 100) return;
    const key = `tys.celebrated.${data.yearMonth}`;
    try {
      if (window.localStorage.getItem(key)) return;
      window.localStorage.setItem(key, "1");
    } catch {
      return;
    }
    haptic([30, 50, 30]);
    toast.push("success", "وصلت التارجت الشهري. عاش يا بطل 👏");
  }, [data, loading, toast]);

  if (loading) return <HomeSkeleton />;
  if (error) return <div className="tys-shake-once"><ErrorState title="حصلت مشكلة في تحميل البيانات" description={error} onRetry={() => window.location.reload()} /></div>;
  if (!data) return <div className="tys-empty-in"><EmptyState title="لسه مفيش بيانات" description="ابدأ بتسجيل أول بيعة ليك، وهتظهر مؤشرات أدائك هنا." actionLabel="تسجيل أول إنجاز" onAction={() => router.push(`/log?month=${month}`)} /></div>;

  // اون تراك: الإجمالي وصل لنسبة الأيام اللي عدّت من الشهر (أيام الشغل). لو مفيش أيام، مبنحكمش.
  // النهارده مش محسوب في الأيام اللي عدّت.
  // نفس منطق شاشة المدير بالظبط: الإجمالي الفعلي مقابل نسبة الوقت المنقضي من الشهر (أيام الشغل اللي خلصت قبل النهارده).
  const doneDays = data.work.elapsedBeforeToday ?? data.work.elapsed;
  // نفس حساب صفحة المدير بالظبط: متوسط نسب المؤشرات بأوزانها (من غير الكواليتي) مقابل نسبة الأيام اللي عدّت.
  // كده لو كل مؤشراتك On Track ما يطلعش "Behind" بسبب بند الكواليتي أو قواعد الكوميشن.
  const tracked = data.kpis.filter((k) => k.kpiKey !== "quality" && !k.nameEn.trim().toLowerCase().startsWith("kyc") && k.weight > 0);
  const trackedWeight = tracked.reduce((sum, k) => sum + k.weight, 0);
  const trackPercent = trackedWeight > 0 ? tracked.reduce((sum, k) => sum + k.percent * k.weight, 0) / trackedWeight : data.overall;
  const onTrack: boolean | null = data.work.total > 0 ? trackPercent >= (doneDays / data.work.total) * 100 : null;
  return (
    <div className="tys-page tys-no-enter orn-home mx-auto flex min-h-screen w-full max-w-6xl translate-y-0 flex-col gap-4 pb-28 opacity-100 transition-all duration-500 ease-out">
      {sync ? (
        <p data-i={0} className={`tys-stagger-item text-xs font-bold transition-colors duration-300 ${sync.ok ? "text-emerald-700" : "text-red-600"}`} dir="rtl">
          {sync.ok ? (
            <>
              ☁️ اتبعت للمدير{" "}
              <SwapLabel text={new Date(sync.at).toLocaleTimeString("en-US", { timeZone: "Africa/Cairo", hour: "2-digit", minute: "2-digit", hour12: false })} />
            </>
          ) : (
            <span key={sync.error ?? ""} className="tys-in">{`⚠️ مااتبعتش للمدير: ${sync.error ?? ""}. `}</span>
          )}
          {sync.ok ? null : (
            <button
              type="button"
              disabled={retryState === "busy"}
              onClick={async () => {
                setRetryState("busy");
                const ok = await pushReport();
                setRetryState(ok ? "done" : "idle");
                if (ok) window.setTimeout(() => setRetryState("idle"), 1200);
              }}
              className="min-h-8 rounded-lg px-2 font-black underline"
            >
              {retryState === "busy" ? (
                <span className="tys-spin mr-1 inline-block h-3 w-3 rounded-full border-2 border-current border-t-transparent align-[-1px]" aria-hidden="true" />
              ) : retryState === "done" ? (
                <span className="tys-check-in mr-1 inline-block" aria-hidden="true">✓</span>
              ) : null}
              جرّب تبعت تاني
            </button>
          )}
        </p>
      ) : null}

      <section data-i={1} className="tys-stagger-item orn-greeting orn-card" dir="rtl">
        <HeroReveal><HeroLine><h1 dir="ltr">{greeting()} <HeroLetters text={data.profile.name.trim().split(/\s+/)[0]} /></h1></HeroLine><HeroLine><p><span className="orn-pin" /> <bdi>{data.profile.branch}</bdi></p></HeroLine></HeroReveal>
        <span className="flex shrink-0 items-center gap-2">
          <ReminderBell kpis={data.kpis} remainingDays={data.work.remaining} paceMessage={data.pace.message} />
          <span className="orn-avatar" aria-hidden="true">{data.profile.name.trim().charAt(0).toUpperCase() || "M"}</span>
        </span>
      </section>
      <section data-i={2} className="tys-stagger-item orn-monthly orn-card" aria-label="الأداء الشهري">
        <div className="orn-month-ring" role="img" aria-label={`إجمالي تحقيق التارجت ${formatPercent(data.overall)}%`}>
          <MonthDiamond value={data.overall} />
          <div className="orn-month-center"><span className="tys-in tys-d1">إجمالي تحقيق التارجت</span><strong dir="ltr"><CountText value={data.overall} format={formatPercent} ms={1900} delay={150} swap /><small className="tys-in tys-d5">%</small></strong></div>
        </div>
        <RobotMascot size={54} className="orn-mascot-home" progress={data.overall} greetOnMount />
        <div className="orn-month-side"><TextShimmer className={`orn-status ${onTrack === false ? "is-behind" : ""}`}><SwapLabel text={onTrack === null ? "مستني بيانات" : onTrack ? "On track" : "Behind"} /></TextShimmer><div className="orn-commission"><p className="tys-in tys-d2">الكوميشن اللي حققته</p><strong dir="ltr"><CountText value={data.estimatedCommission} format={formatMoney} ms={1900} delay={150} swap /></strong><small className="tys-in tys-d6">جنيه</small></div></div>
      </section>

      {/* المطلوب */}
      <section data-i={3} className="tys-stagger-item orn-daily orn-card">
        <div className="mb-3 flex items-center justify-between gap-2">
          <div>
            <h2 className="tys-in mt-0.5 text-sm font-extrabold text-[var(--color-text-primary)]">المطلوب النهارده</h2>
          </div>
          <span className="tys-in tys-d1 shrink-0 rounded-full bg-[var(--color-primary-50)] px-2.5 py-1 text-xs font-extrabold text-[var(--color-primary-700)]">
            فاضل {formatQty(data.work.remaining)} يوم عمل
          </span>
        </div>
        <div className="orn-daily-grid">
          {data.kpis.filter((k) => k.kpiKey !== "quality" && k.remaining > 0).map((k, idx) => {
            const dailyRequired = data.work.remaining > 0 ? Math.ceil(k.remaining / data.work.remaining) : k.remaining;
            return (
              <div
                key={k.kpiKey}
                data-i={idx}
                className="tys-stagger-item orn-daily-tile"
              >
                <span className="tys-in tys-d2 min-w-0 truncate text-[17px] font-extrabold tracking-wide text-orange-800" dir="ltr">{k.kpiKey === "new_orange_cash" ? "Wallets" : k.nameEn}</span>
                <strong data-i={idx} className="tys-box-expand shrink-0 rounded-md border border-white bg-orange-50 px-2 py-1 text-base font-black leading-none tabular-nums text-orange-800">
                  <span className="tys-in tys-d3">{formatQty(dailyRequired)}</span>
                </strong>
              </div>
            );
          })}
          {data.kpis.filter((k) => k.kpiKey !== "quality").every((k) => k.remaining <= 0) ? (
            <p className="tys-in col-span-full rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-center text-xs font-extrabold text-emerald-700">كل المؤشرات مكتملة ✓</p>
          ) : null}
        </div>
      </section>

      <section data-i={4} className="tys-stagger-item orn-kpis">
        <h2 className="orn-section-title">مؤشرات الأداء</h2>
        <div className="orn-kpi-grid">
          {data.kpis.map((kpi, idx) => {
            const onTrackKpi = kpi.achieved >= kpi.expectedToDate;
            const pct = Math.min(100, Math.max(0, kpi.percent));
            return <article key={kpi.kpiKey} data-i={idx} className={`orn-kpi orn-card tys-rise ${kpi.percent >= 100 ? "is-win" : ""}`} style={{ animationDelay: `${idx * 60}ms` }}>
              <span className="orn-watermark"><KpiIcon kpiKey={kpi.kpiKey}/></span>
              <div className="orn-kpi-head"><div className="orn-kpi-identity"><span className="orn-kpi-icon"><KpiIcon kpiKey={kpi.kpiKey}/></span><span dir="ltr">{kpi.nameEn}</span></div><span className={`orn-status ${onTrackKpi ? "" : "is-behind"}`}><SwapLabel text={onTrackKpi ? "On track" : `ناقص ${formatQty(Math.max(0, Math.ceil(kpi.expectedToDate-kpi.achieved)))}`} /></span></div>
              <div className="orn-kpi-body"><div className="orn-kpi-numbers" dir="ltr"><strong><CountText value={kpi.achieved} format={formatQty} ms={1300} delay={idx * 60} swap /></strong><span>/ {formatQty(kpi.target)}</span></div><div className="orn-kpi-ring"><KpiRingSvg pct={pct} delay={idx * 60} /><b><CountText value={Math.round(kpi.percent)} format={String} ms={1300} delay={idx * 60} swap />%</b></div></div>
              <div className="orn-track" role="progressbar" aria-label={kpi.nameEn} aria-valuenow={Math.round(kpi.percent)} aria-valuemin={0} aria-valuemax={Math.max(100,Math.round(kpi.percent))}><TrackFill pct={pct} delay={idx * 60} /></div>
              <p className="orn-kpi-foot">{kpi.percent >= 100 ? <><span>✦</span> {kpi.percent > 100 ? "عدّيت التارجت، عاش!" : "حققت التارجت، عاش!"}</> : kpi.remaining > 0 && data.work.remaining > 0 ? <>محتاج <b>{formatQty(Math.ceil(kpi.remaining/data.work.remaining))}</b> يوميًا</> : <>المتبقي {formatQty(kpi.remaining)} {kpi.unitAr}</>}</p>
            </article>;
          })}
        </div>
      </section>

      {/* المساعد الذكي */}
      <section
        data-i={5}
        className="tys-stagger-item orn-assistant-card orn-card flex cursor-pointer items-center gap-3 p-4"
        role="link"
        tabIndex={0}
        onClick={() => { haptic(); router.push("/assistant"); }}
        onKeyDown={(e) => { if (e.key === "Enter") { haptic(); router.push("/assistant"); } }}
      >
        <span className="tys-pop-lg flex h-11 w-11 shrink-0 items-center justify-center rounded-[13px] bg-[var(--color-primary-50)] text-xl" aria-hidden="true">🤖</span>
        <span className="min-w-0 flex-1">
          <span className="tys-in block text-sm font-extrabold text-[var(--color-text-primary)]">المساعد الذكي</span>
          <WordsReveal className="mt-0.5 block text-xs leading-5 text-[var(--color-text-secondary)]" text="عندك سؤال عن باقة أو عرض أو إجراء؟ اسأل هنا وخد إجابة فورية." />
        </span>
        <span className="orn-assistant-chev tys-in tys-d4 text-lg text-[var(--color-text-muted)]" aria-hidden="true">‹</span>
      </section>
    </div>
  );
}
