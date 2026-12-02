/**
 * طبقة الحفظ المحلية: كل البيانات بتتحفظ في متصفح الموبايل (localStorage).
 * الصفحات بتكلم "/api/..." زي ما كانت، وهنا بنرد عليها محلياً بنفس الشكل.
 */
import {
  AREA_MANAGERS,
  DEFAULT_WORKING_DAYS,
  ISO_DATE_RE,
  KPI_CATALOG,
  KPI_KEYS,
  SCHEMA_VERSION,
  YEAR_MONTH_RE,
  kpiWeight,
  type KpiKey,
  type Role,
} from "@/lib/constants";
import {
  achievementPercent,
  applyCompanyRules,
  spillNewWalletExcess,
  spillWalletEntries,
  type AchievedMap,
  buildWorkdayStats,
  catalogByKey,
  estimatedCommission,
  expectedToDate,
  formatPercent,
  newLinesDailyNeed,
  sumWeights,
} from "@/lib/calculations";
import { effectiveHolidayDates, cairoISODate, cairoYearMonth, listMonthDates, monthDateRange, monthLabelAr, shiftYearMonth } from "@/lib/dates";
import { validateQuantity } from "@/lib/quantity";
import { backupSummary, parseBackup, type BackupFile } from "@/lib/backup";
import { applyBackupToState, checkRestoreRequest } from "@/lib/restore";
import type { WorkingDays } from "@/lib/types";

const STORAGE_KEY = "trackYourSales.local.v1";

type Entry = {
  id: string;
  kpiKey: string;
  quantity: number;
  entryDate: string;
  note: string | null;
  createdAt: string;
};

type Article = {
  id: string;
  title: string;
  content: string;
  createdAt: string;
  updatedAt: string;
};

type KpiRow = {
  kpiKey: KpiKey;
  target: number;
  weight: number;
  unitAr: string;
  sortOrder: number;
};

type Holiday = { date: string; note: string | null };

/** الكواليتي = الـChecklist بس. الدرجات الرقمية القديمة بتتجاهل. */
type QualityScores = { checks: Record<QualityNumKey, boolean> };

type QualityNumKey = "kyc" | "visits" | "training" | "pos" | "csat";
const QUALITY_WEIGHTS: Record<QualityNumKey, number> = { kyc: 5, visits: 5, training: 2, pos: 1, csat: 2 };
const ZERO_QUALITY: QualityScores = { checks: { kyc: false, visits: false, training: false, pos: false, csat: false } };

// نسبة تحقيق الكواليتي (0-100) = مجموع (نسبة كل بند × وزنه) ÷ مجموع الأوزان (15)
function qualityPercent(q: QualityScores): number {
  // كل بند متعلّم عليه ✓ بيتحسب بوزنه كامل، والبند اللي مش متعلّم بيتحسب صفر.
  const total = (Object.keys(QUALITY_WEIGHTS) as QualityNumKey[]).reduce(
    (sum, key) => sum + (q.checks?.[key] ? QUALITY_WEIGHTS[key] : 0),
    0,
  );
  return (total / 15) * 100;
}

/** بيقبل الـchecks بس، والدرجات الرقمية القديمة (لو موجودة في بيانات محفوظة أو نسخة قديمة) بتتجاهل من غير خطأ. */
function qualityFromChecks(checks: unknown): QualityScores {
  const source = checks && typeof checks === "object" ? (checks as Record<string, unknown>) : {};
  return {
    checks: Object.fromEntries(
      (Object.keys(QUALITY_WEIGHTS) as QualityNumKey[]).map((key) => [key, source[key] === true]),
    ) as Record<QualityNumKey, boolean>,
  };
}

function requireQuality(value: unknown): QualityScores {
  const row = (value && typeof value === "object" ? value : {}) as Record<string, unknown>;
  return qualityFromChecks(row.checks);
}

type MonthRow = {
  fullCommission: number;
  workingDays: WorkingDays;
  kpis: KpiRow[];
  holidays: Holiday[];
  /** عدد الإجازات اللي الموظف كتبه للشهر (لو مش موجود، بيبقى عدد الأيام المعلّمة). */
  leaveCount?: number;
  quality?: QualityScores;
};

type Profile = { name: string; branch: string; role: string; areaManager?: string };

type State = {
  profile: Profile;
  entries: Entry[];
  months: Record<string, MonthRow>;
  articles: Article[];
};

type Bundle = {
  saved: boolean;
  yearMonth: string;
  fullCommission: number;
  workingDays: WorkingDays;
  kpis: KpiRow[];
  holidays: Holiday[];
  leaveCount: number;
  quality: QualityScores;
  monthSettingsId: null;
};

class LocalError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

function fail(status: number, message: string): never {
  throw new LocalError(status, message);
}

function emptyState(): State {
  return {
    profile: { name: "", branch: "", role: "", areaManager: "" },
    entries: [],
    months: {},
    articles: [],
  };
}

function loadState(): State {
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return emptyState();
    const parsed = JSON.parse(raw) as Partial<State>;
    return { ...emptyState(), ...parsed };
  } catch {
    // البيانات المحفوظة بايظة: منمسحهاش، ننسخها جنب الأصلية قبل ما أي حفظ جديد يكتب فوقها.
    // نسخة واحدة بس: loadState بيتنادى مع كل طلب، ولو كل مرة نكتب نسخة جديدة المساحة هتخلص.
    if (raw) {
      try {
        const copyKey = `${STORAGE_KEY}.corrupt`;
        if (localStorage.getItem(copyKey) === null) localStorage.setItem(copyKey, raw);
      } catch {
        // لو المساحة خلصت، مفيش أكتر من كده نعمله.
      }
    }
    return emptyState();
  }
}

/** بترجع false لو التخزين فشل فعلاً، عشان العملية تتبلّغ إنها ما اتحفظتش. */
function saveState(state: State): boolean {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    // Notify the app shell after every successful local mutation so the latest
    // complete report is queued for cloud sync.
    if (typeof window !== "undefined") {
      window.dispatchEvent(new Event("tys-data-changed"));
    }
    return true;
  } catch {
    // لو المتصفح منعنا من الحفظ، نبلغ المستخدم عشان ما يفتكرش إن الإنجاز اتحفظ.
    if (typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent("tys-storage-error"));
    }
    return false;
  }
}

function newId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

/* ---------- قراءة الملف الشخصي (بيستخدمه الشريط الجانبي) ---------- */

export function readProfile(): { name: string; branch: string; role: Role | ""; areaManager: string } {
  const state = loadState();
  const role = state.profile.role;
  return { name: state.profile.name, branch: state.profile.branch, areaManager: state.profile.areaManager ?? "", role: role === "manager" || role === "agent" || role === "team_leader" || role === "area_manager" ? role : "" };
}

/** تسجيل خروج الموظف أو التيم ليدر مع الاحتفاظ بكل الإنجازات والتارجت والنسخ الاحتياطية. */
export function logoutProfile(): boolean {
  const state = loadState();
  state.profile = { name: "", branch: "", role: "", areaManager: "" };
  return saveState(state);
}

/** تسجيل خروج مدير الفرع فقط مع الاحتفاظ بكل بيانات المبيعات والتقارير والإعدادات. */
export function logoutBranchManager(): boolean {
  const state = loadState();
  if (state.profile.role !== "manager") return true;
  state.profile = { name: "", branch: "", role: "", areaManager: "" };
  return saveState(state);
}

/* ---------- تحقق من المدخلات ---------- */

function requireYearMonth(value: unknown): string {
  if (typeof value !== "string" || !YEAR_MONTH_RE.test(value)) {
    fail(400, "اختار شهر بصيغة صحيحة زي 2026-03");
  }
  return value as string;
}

function requireKpiKey(value: unknown): KpiKey {
  if (typeof value !== "string" || !KPI_KEYS.includes(value as KpiKey)) {
    fail(400, "المؤشر المختار مش معروف");
  }
  return value as KpiKey;
}

function requireIsoDate(value: unknown, label = "التاريخ"): string {
  if (typeof value !== "string" || !ISO_DATE_RE.test(value)) {
    fail(400, `${label} مش تاريخ صالح`);
  }
  const text = value as string;
  const [year, month, day] = text.split("-").map(Number);
  const check = new Date(Date.UTC(year, month - 1, day));
  if (check.getUTCFullYear() !== year || check.getUTCMonth() !== month - 1 || check.getUTCDate() !== day) {
    fail(400, `${label} مش تاريخ موجود في التقويم`);
  }
  if (year < 2020 || year > 2040) {
    fail(400, `${label} خارج المدى المسموح`);
  }
  return text;
}

function requireQuantity(kpiKey: KpiKey, value: unknown): number {
  const result = validateQuantity(kpiKey, value);
  if (!result.ok) fail(400, result.message);
  return result.value;
}

function optionalNote(value: unknown): string | null {
  if (value === null || value === undefined || value === "") return null;
  if (typeof value !== "string") fail(400, "الملاحظة لازم تكون نص");
  const text = (value as string).trim();
  if (text.length > 500) fail(400, "الملاحظة أطول من 500 حرف");
  return text || null;
}

function trimText(value: unknown, field: string, min: number, max: number): string {
  if (typeof value !== "string") fail(400, `${field} مطلوب`);
  const text = (value as string).trim();
  if (text.length < min) fail(400, `${field} قصير جدًا`);
  if (text.length > max) fail(400, `${field} أطول من المسموح`);
  return text;
}

function requireWorkingDays(value: unknown): WorkingDays {
  if (!value || typeof value !== "object") fail(400, "أيام العمل ناقصة");
  const record = value as Record<string, unknown>;
  const keys: (keyof WorkingDays)[] = ["sat", "sun", "mon", "tue", "wed", "thu", "fri"];
  const result = {} as WorkingDays;
  for (const key of keys) {
    if (typeof record[key] !== "boolean") fail(400, "أيام العمل مش مكتملة");
    result[key] = record[key] as boolean;
  }
  return result;
}

/* ---------- بناء الشهر والسجلات ---------- */

function roleOf(state: State): Role {
  if (state.profile.role === "manager") return "manager";
  if (state.profile.role === "area_manager") return "area_manager";
  if (state.profile.role === "team_leader") return "team_leader";
  return "agent";
}

function defaultBundle(yearMonth: string, role: Role): Bundle {
  return {
    saved: false,
    yearMonth,
    fullCommission: 0,
    workingDays: { ...DEFAULT_WORKING_DAYS },
    kpis: KPI_CATALOG.map((kpi, index) => ({
      kpiKey: kpi.key,
      target: 0,
      weight: kpiWeight(kpi.key, role),
      unitAr: kpi.unitAr,
      sortOrder: index,
    })),
    holidays: [],
    leaveCount: 0,
    quality: { checks: { ...ZERO_QUALITY.checks } },
    monthSettingsId: null,
  };
}

/** شهر جديد: بنعتمد تارجت وأوزان وكومشن آخر شهر اتحفظ قبله، والموظف يقدر يغيّر بعدين. الإجازات والكواليتي بتبدأ فاضية. */
function prefillBundle(state: State, yearMonth: string, role: Role): Bundle {
  const base = defaultBundle(yearMonth, role);
  // أدوار الإدارة للمتابعة فقط؛ لا ترث تارجت أو أوزانًا شخصية من شهر سابق.
  if (role === "manager" || role === "area_manager") return base;
  const previous = Object.keys(state.months)
    .filter((key) => key < yearMonth)
    .sort()
    .pop();
  const prev = previous ? state.months[previous] : undefined;
  if (!prev) return base;
  const prevMap = new Map((prev.kpis ?? []).map((item) => [item.kpiKey, item]));
  // الإجازات بتبدأ فاضية كل شهر، والموظف بيكتب عددها بإيده.
  return {
    ...base,
    fullCommission: prev.fullCommission,
    kpis: base.kpis.map((kpi) => {
      const old = prevMap.get(kpi.kpiKey);
      return old && kpi.kpiKey !== "new_orange_cash" ? { ...kpi, target: old.target } : kpi;
    }),
  };
}

function loadBundle(state: State, yearMonth: string): Bundle {
  const row = state.months[yearMonth];
  const role = roleOf(state);
  if (!row) return prefillBundle(state, yearMonth, role);

  const savedMap = new Map((row.kpis ?? []).map((item) => [item.kpiKey, item]));
  const kpis = KPI_CATALOG.map((kpi, index) => {
    const saved = savedMap.get(kpi.key);
    // تارجت المحافظ الجديدة بيدخله الموظف بإيده.
    const target = saved?.target ?? 0;
    return {
      kpiKey: kpi.key,
      target,
      // الأوزان ثابتة من الكود بس، مش بتتغير من التطبيق.
      weight: kpiWeight(kpi.key, role),
      unitAr: saved?.unitAr ?? kpi.unitAr,
      sortOrder: saved?.sortOrder ?? index,
    };
  }).sort((a, b) => a.sortOrder - b.sortOrder);

  return {
    saved: true,
    yearMonth,
    fullCommission: row.fullCommission,
    workingDays: { ...(row.workingDays ?? DEFAULT_WORKING_DAYS) },
    kpis,
    holidays: [...(row.holidays ?? [])].sort((a, b) => a.date.localeCompare(b.date)),
    leaveCount: Math.max(row.leaveCount ?? 0, (row.holidays ?? []).length),
    quality: row.quality ? qualityFromChecks(row.quality.checks) : { checks: { ...ZERO_QUALITY.checks } },
    monthSettingsId: null,
  };
}

function enrichEntry(entry: Entry) {
  const catalog = catalogByKey(entry.kpiKey);
  return {
    ...entry,
    nameEn: catalog?.nameEn ?? entry.kpiKey,
    nameAr: catalog?.nameEn ?? entry.kpiKey,
    unitAr: catalog?.unitAr ?? "",
  };
}

function entriesInMonth(state: State, yearMonth: string): Entry[] {
  const { start, end } = monthDateRange(yearMonth);
  return state.entries
    .filter((entry) => entry.entryDate >= start && entry.entryDate <= end)
    .sort((a, b) => {
      if (a.entryDate !== b.entryDate) return a.entryDate < b.entryDate ? 1 : -1;
      return a.createdAt < b.createdAt ? 1 : -1;
    });
}

/* ---------- المسارات ---------- */

function getEntries(state: State, params: URLSearchParams) {
  const raw = params.get("month");
  const yearMonth = requireYearMonth(raw || cairoYearMonth());
  const rows = entriesInMonth(state, yearMonth);
  return {
    yearMonth,
    entries: rows.map(enrichEntry),
    count: rows.length,
  };
}

function createEntry(state: State, data: Record<string, unknown>) {
  const kpiKey = requireKpiKey(data.kpiKey);
  const quantity = requireQuantity(kpiKey, data.quantity);
  const entryDate = requireIsoDate(data.entryDate, "تاريخ الإنجاز");
  const note = optionalNote(data.note);
  const entry: Entry = {
    id: newId(),
    kpiKey,
    quantity,
    entryDate,
    note,
    createdAt: new Date().toISOString(),
  };
  state.entries.push(entry);
  return { message: "✅ اتسجل! عاش يا بطل", entry: enrichEntry(entry) };
}

function updateEntry(state: State, id: string, data: Record<string, unknown>) {
  const index = state.entries.findIndex((item) => item.id === id);
  if (index === -1) fail(404, "السجل مش موجود أو مش من حسابك");
  const current = state.entries[index];

  const kpiKey = data.kpiKey === undefined ? requireKpiKey(current.kpiKey) : requireKpiKey(data.kpiKey);
  const quantity = requireQuantity(kpiKey, data.quantity === undefined ? current.quantity : data.quantity);
  const entryDate =
    data.entryDate === undefined ? current.entryDate : requireIsoDate(data.entryDate, "تاريخ الإنجاز");
  const note = data.note === undefined ? current.note : optionalNote(data.note);

  const updated: Entry = { ...current, kpiKey, quantity, entryDate, note };
  state.entries[index] = updated;
  return { message: "✏️ السجل اتعدل", entry: enrichEntry(updated) };
}

function deleteEntry(state: State, id: string) {
  const before = state.entries.length;
  state.entries = state.entries.filter((item) => item.id !== id);
  if (state.entries.length === before) fail(404, "السجل مش موجود أو مش من حسابك");
  return { message: "🗑️ السجل اتشال", id };
}

function getMonth(state: State, yearMonth: string) {
  const bundle = loadBundle(state, yearMonth);
  return { settings: bundle, weightSum: sumWeights(bundle.kpis) };
}

function putMonth(state: State, yearMonth: string, data: Record<string, unknown>) {
  const fullCommission = Number(data.fullCommission);
  if (!Number.isFinite(fullCommission) || fullCommission < 0) {
    fail(400, "الكوميشن الكامل لازم يكون رقم صفر أو أكبر");
  }
  const workingDays = requireWorkingDays(data.workingDays);
  if (!Array.isArray(data.kpis)) fail(400, "الإيتمز ناقصة");
  if (!Array.isArray(data.holidays)) fail(400, "قائمة الإجازات ناقصة");

  const kpis: KpiRow[] = (data.kpis as unknown[]).map((item, index) => {
    if (!item || typeof item !== "object") fail(400, `مؤشر رقم ${index + 1} شكله غلط`);
    const row = item as Record<string, unknown>;
    const kpiKey = row.kpiKey;
    if (typeof kpiKey !== "string" || !KPI_CATALOG.some((kpi) => kpi.key === kpiKey)) {
      fail(400, "فيه إيتم مش معروف");
    }
    // الـ Quality تارجته ثابت 100% (بيتحسب من البنود المتعلمة)، فمايتطلبش من الموظف.
    const target = kpiKey === "quality" ? 100 : Number(row.target);
    if (!Number.isFinite(target) || target < 0) fail(400, `تارجت ${kpiKey} غير صالح`);
    const catalog = KPI_CATALOG.find((kpi) => kpi.key === kpiKey)!;
    const weight = kpiWeight(kpiKey as KpiKey, roleOf(state));
    if (weight > 0 && target <= 0) fail(400, `لازم تدخل تارجت ${catalog.nameEn}`);
    return {
      kpiKey: kpiKey as KpiKey,
      target,
      // الوزن ثابت من الكود حسب الدور، أي قيمة جاية من الواجهة بتتجاهل.
      weight,
      unitAr: typeof row.unitAr === "string" && row.unitAr.trim() ? row.unitAr.trim() : catalog.unitAr,
      sortOrder: index,
    };
  });
  if (kpis.length !== KPI_CATALOG.length) fail(400, "لازم تحفظ كل الإيتمز");

  const { start, end } = monthDateRange(yearMonth);
  const holidays: Holiday[] = (data.holidays as unknown[]).map((item, index) => {
    if (!item || typeof item !== "object") fail(400, `إجازة رقم ${index + 1} شكلها غلط`);
    const row = item as Record<string, unknown>;
    const date = requireIsoDate(row.date, "تاريخ الإجازة");
    if (date < start || date > end) fail(400, `الإجازة ${date} مش في الشهر المختار`);
    return { date, note: optionalNote(row.note) };
  });
  if (new Set(holidays.map((item) => item.date)).size !== holidays.length) {
    fail(400, "فيه تاريخ إجازة متكرر");
  }

  // لو الطلب ما بعتش كواليتي، بنحتفظ بالقديم. ولو بعت، بنقبل الـchecks بس.
  const quality =
    data.quality === undefined
      ? state.months[yearMonth]?.quality ?? qualityFromChecks(undefined)
      : requireQuality(data.quality);
  // قفل الترتيب: الكواليتي ماتتعلمش قبل ما التارجت الشهري يتحفظ أول مرة.
  // حفظ التارجت نفسه (من غير أي بند متعلّم) مسموح، وده اللي بيعمل الحفظ الأول.
  const hasChecks = Object.values(quality.checks).some(Boolean);
  if (!state.months[yearMonth] && hasChecks) {
    fail(409, "احفظ تارجت الشهر الأول قبل ما تعلّم بنود الكواليتي");
  }
  const rawLeave = data.leaveCount === undefined || data.leaveCount === null || data.leaveCount === "" ? holidays.length : Number(data.leaveCount);
  if (!Number.isInteger(rawLeave) || rawLeave < 0) fail(400, "عدد الإجازات لازم يكون رقم صحيح صفر أو أكبر");
  const monthLength = new Date(Date.UTC(Number(yearMonth.slice(0, 4)), Number(yearMonth.slice(5, 7)), 0)).getUTCDate();
  if (rawLeave > monthLength) fail(400, `عدد الإجازات مايزيدش عن ${monthLength} يوم`);
  if (rawLeave < holidays.length) fail(400, `عدد الإجازات (${rawLeave}) أقل من الأيام المعلّمة في التقويم (${holidays.length})`);
  state.months[yearMonth] = { fullCommission, workingDays, kpis, holidays, leaveCount: rawLeave, quality };
  const bundle = loadBundle(state, yearMonth);
  return {
    message: "✅ إعدادات الشهر اتحفظت",
    settings: bundle,
    weightSum: sumWeights(bundle.kpis),
    id: yearMonth,
  };
}

function clearMonth(state: State, yearMonth: string, data: Record<string, unknown>) {
  const confirmMonth = typeof data.confirmMonth === "string" ? data.confirmMonth : "";
  if (confirmMonth !== yearMonth) fail(400, `للتأكيد اكتب رمز الشهر ${yearMonth}`);
  const inMonth = entriesInMonth(state, yearMonth);
  const ids = new Set(inMonth.map((item) => item.id));
  state.entries = state.entries.filter((item) => !ids.has(item.id));
  return {
    message: `تم مسح ${ids.size} سجل من ${monthLabelAr(yearMonth)}`,
    deleted: ids.size,
    expected: inMonth.length,
    yearMonth,
  };
}

function listArticles(state: State) {
  const rows = [...state.articles].sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : -1));
  return { articles: rows, count: rows.length, empty: rows.length === 0 };
}

function createArticle(state: State, data: Record<string, unknown>) {
  const title = trimText(data.title, "عنوان المقال", 2, 160);
  const content = trimText(data.content, "محتوى المقال", 2, 8000);
  const now = new Date().toISOString();
  const article: Article = { id: newId(), title, content, createdAt: now, updatedAt: now };
  state.articles.push(article);
  return { message: "✅ الملاحظة اتضافت", article };
}

function updateArticle(state: State, id: string, data: Record<string, unknown>) {
  const index = state.articles.findIndex((item) => item.id === id);
  if (index === -1) fail(404, "الملاحظة مش موجودة أو مش من حسابك");
  const title = trimText(data.title, "عنوان المقال", 2, 160);
  const content = trimText(data.content, "محتوى المقال", 2, 8000);
  const updated: Article = { ...state.articles[index], title, content, updatedAt: new Date().toISOString() };
  state.articles[index] = updated;
  return { message: "✅ الملاحظة اتعدلت", article: updated };
}

function deleteArticle(state: State, id: string) {
  const before = state.articles.length;
  state.articles = state.articles.filter((item) => item.id !== id);
  if (state.articles.length === before) fail(404, "الملاحظة مش موجودة أو مش من حسابك");
  return { message: "🗑️ الملاحظة اتشالت", id };
}

function updateProfile(state: State, data: Record<string, unknown>) {
  const has = (key: string) => Object.prototype.hasOwnProperty.call(data, key);
  const managerOnly = has("areaManager") && !has("name") && !has("branch") && !has("role");

  // الاسم والفرع والوظيفة بيتقفلوا بعد التسجيل، لكن نسمح بتعيين مدير المنطقة مرة واحدة للملفات القديمة.
  if (state.profile.name && state.profile.role) {
    if (!managerOnly) throw new Error("بياناتك اتسجلت قبل كده ومينفعش تتغير");
    const areaManager = typeof data.areaManager === "string" ? data.areaManager.trim() : "";
    if (!AREA_MANAGERS.includes(areaManager as (typeof AREA_MANAGERS)[number])) {
      fail(400, "اختار مدير المنطقة من القائمة");
    }
    if (state.profile.areaManager && state.profile.areaManager !== areaManager) {
      fail(409, "مدير المنطقة متحدد بالفعل. تغيير المدير يحتاج مراجعة عشان التقارير القديمة ما تنتقلش تلقائيًا.");
    }
    state.profile.areaManager = areaManager;
    return {
      user: { id: "local", ...state.profile, areaManager },
      message: "✅ تم حفظ مدير المنطقة. المزامنة هتبدأ مع التحديث القادم.",
    };
  }

  const name = trimText(data.name, "اسم الموظف", 2, 80);
  const branch = typeof data.branch === "string" ? data.branch.trim().slice(0, 80) : "";
  const role = data.role === "manager" || data.role === "agent" || data.role === "team_leader" || data.role === "area_manager" ? data.role : state.profile.role;
  const areaManager = typeof data.areaManager === "string" ? data.areaManager.trim() : "";
  const requiresAreaManager = role === "agent" || role === "team_leader";
  if (requiresAreaManager && branch !== "خارج الفروع" && !AREA_MANAGERS.includes(areaManager as (typeof AREA_MANAGERS)[number])) {
    fail(400, "اختار مدير المنطقة قبل حفظ بياناتك");
  }
  state.profile = { ...state.profile, name, branch, role, areaManager };
  return { user: { id: "local", name, branch, role, areaManager }, message: "✅ بياناتك اتحدثت" };
}

/** مجموع تراكمي يومي لكل مؤشر، للرسم الصغير في كروت الصفحة الرئيسية. */
function cumulativeSeries(entries: Entry[], yearMonth: string, today: string): Record<string, number[]> {
  const dates = listMonthDates(yearMonth).filter((date) => date <= today);
  const perKeyDay = new Map<string, Map<string, number>>();
  for (const entry of entries) {
    const days = perKeyDay.get(entry.kpiKey) ?? new Map<string, number>();
    days.set(entry.entryDate, (days.get(entry.entryDate) ?? 0) + entry.quantity);
    perKeyDay.set(entry.kpiKey, days);
  }
  const result: Record<string, number[]> = {};
  for (const [key, days] of perKeyDay) {
    let sum = 0;
    result[key] = dates.map((date) => {
      sum += days.get(date) ?? 0;
      return sum;
    });
  }
  return result;
}

/** إجمالي كل مؤشر في الشهر اللي فات لحد نفس رقم اليوم (مقارنة عادلة). */
function previousMonthToDate(state: State, yearMonth: string, today: string): Record<string, number> {
  const previous = shiftYearMonth(yearMonth, -1);
  const isCurrent = yearMonth === cairoYearMonth();
  const dayLimit = isCurrent ? Number(today.slice(8, 10)) : 31;
  const totals: Record<string, number> = {};
  for (const entry of entriesInMonth(state, previous)) {
    if (Number(entry.entryDate.slice(8, 10)) > dayLimit) continue;
    totals[entry.kpiKey] = (totals[entry.kpiKey] ?? 0) + entry.quantity;
  }
  return totals;
}

function getDashboard(state: State, params: URLSearchParams) {
  const raw = params.get("month");
  const yearMonth = raw ? requireYearMonth(raw) : cairoYearMonth();
  const today = cairoISODate();
  const bundle = loadBundle(state, yearMonth);
  const monthEntries = entriesInMonth(state, yearMonth);

  const achieved: Record<string, number> = {};
  for (const kpi of KPI_CATALOG) achieved[kpi.key] = 0;
  for (const entry of monthEntries) {
    achieved[entry.kpiKey] = (achieved[entry.kpiKey] ?? 0) + entry.quantity;
  }
  // المحافظ الجديدة سقفها 100% من التارجت، والزيادة بتتحسب Exist (بتتبعت كده في التقارير كمان).
  const walletTarget = bundle.kpis.find((kpi) => kpi.kpiKey === "new_orange_cash")?.target ?? 0;
  const effectiveEntries = spillWalletEntries(monthEntries, walletTarget);
  const spilled = spillNewWalletExcess(achieved as AchievedMap, walletTarget);
  Object.assign(achieved, spilled);
  achieved.quality = qualityPercent(bundle.quality);
  const achievedTyped = achieved as Record<KpiKey, number>;

  const holidayDates = effectiveHolidayDates(yearMonth, bundle.workingDays, bundle.holidays.map((item) => item.date), bundle.leaveCount);
  const work = buildWorkdayStats(yearMonth, bundle.workingDays, holidayDates, today);
  const companyRuleOptions = { newLinesNeedWallets: roleOf(state) !== "manager" };
  const rules = applyCompanyRules(
    bundle.kpis.map((kpi) => ({ ...kpi, achieved: achievedTyped[kpi.kpiKey] ?? 0 })),
    companyRuleOptions,
  );
  // نفس قواعد الكوميشن بس بالإنجاز "المفروض لحد النهارده": عشان نقارن الإجمالي بالإجمالي (تفاح بتفاح).
  const doneBefore = Math.max(0, work.elapsedBeforeToday ?? work.elapsed);
  const expectedRules = work.total > 0
    ? applyCompanyRules(bundle.kpis.map((kpi) => ({ ...kpi, achieved: expectedToDate(kpi.target, doneBefore, work.total) })), companyRuleOptions)
    : null;
  const expectedOverall = expectedRules ? expectedRules.total : null;
  const overall = rules.total; // سقف 200% على الإجمالي بس، والمؤشرات الفردية بدون سقف
  // المحافظ الجديدة وزنها صفر، لكنها شرط استحقاق مستقل بجانب حد الـ80% للإجمالي.
  // الكوميشن بيظهر دايمًا (حتى تحت 80%)، والمعادلة نفسها ما اتغيرتش. شرط المحافظ مش مرتبط بالكوميشن، ومرتبط بالنيو لاين بس.
  const commission = estimatedCommission(bundle.fullCommission, overall);
  const weightSum = sumWeights(bundle.kpis);
  const newLines = bundle.kpis.find((kpi) => kpi.kpiKey === "new_lines");
  const pace = newLinesDailyNeed(newLines?.target ?? 175, achieved.new_lines ?? 0, work.remaining);

  const seriesByKpi = cumulativeSeries(effectiveEntries, yearMonth, today);
  const prevToDate = previousMonthToDate(state, yearMonth, today);

  // توقّع نهاية الشهر: بنفترض نفس معدل الأيام اللي عدّت. بنعرضه بس لو فيه 3 أيام شغل على الأقل وفاضل أيام.
  let projection: { overall: number; commission: number; basisDays: number } | null = null;
  if (yearMonth === cairoYearMonth() && work.elapsed >= 3 && work.remaining > 0 && work.total > 0) {
    const factor = work.total / work.elapsed;
    const projected = bundle.kpis.map((kpi) => ({
      ...kpi,
      achieved: kpi.kpiKey === "quality" ? (achievedTyped[kpi.kpiKey] ?? 0) : (achievedTyped[kpi.kpiKey] ?? 0) * factor,
    }));
    const projectedRules = applyCompanyRules(projected, companyRuleOptions);
    projection = {
      overall: projectedRules.total,
      commission: estimatedCommission(bundle.fullCommission, projectedRules.total),
      basisDays: work.elapsed,
    };
  }

  const todayEntries = effectiveEntries.filter((entry) => entry.entryDate === today);
  const todaySummary = KPI_CATALOG.map((kpi) => {
    const rows = todayEntries.filter((entry) => entry.kpiKey === kpi.key);
    return {
      kpiKey: kpi.key,
      nameEn: kpi.nameEn,
      nameAr: kpi.nameEn,
      unitAr: kpi.unitAr,
      quantity: rows.reduce((sum, entry) => sum + entry.quantity, 0),
      count: rows.length,
    };
  });

  const kpis = bundle.kpis
    .filter((kpi) => !(kpi.kpiKey === "productivity" && kpi.weight === 0))
    .map((kpi) => {
    const catalog = KPI_CATALOG.find((item) => item.key === kpi.kpiKey)!;
    const value = achieved[kpi.kpiKey] ?? 0;
    return {
      ...kpi,
      nameEn: catalog.nameEn,
      nameAr: catalog.nameEn,
      achieved: value,
      percent: achievementPercent(value, kpi.target),
      contribution: rules.counted.find((row) => row.kpiKey === kpi.kpiKey)?.contribution ?? 0,
      gated: rules.belowKpis.includes(kpi.kpiKey),
      clawBack: rules.clawBacks.includes(kpi.kpiKey),
      expectedToDate: expectedToDate(kpi.target, work.elapsedBeforeToday, work.total),
      remaining: Math.max(0, kpi.target - value),
      overTarget: value > kpi.target,
      series: seriesByKpi[kpi.kpiKey] ?? [],
      previousToDate: kpi.kpiKey === "quality" ? null : (prevToDate[kpi.kpiKey] ?? 0),
    };
  });

  return {
    rawOverall: rules.rawTotal,
    profile: { name: state.profile.name, branch: state.profile.branch, role: state.profile.role, areaManager: state.profile.areaManager ?? "" },
    yearMonth,
    monthLabel: monthLabelAr(yearMonth),
    today,
    settingsSaved: bundle.saved,
    fullCommission: bundle.fullCommission,
    workingDays: bundle.workingDays,
    holidays: bundle.holidays,
    leaveCount: bundle.leaveCount,
    quality: bundle.quality,
    work,
    kpis,
    overall,
    expectedOverall,
    overallLabel: formatPercent(overall),
    estimatedCommission: commission,
    rules: { belowKpis: rules.belowKpis, clawBacks: rules.clawBacks, belowOverall: rules.belowOverall, walletDone: rules.walletDone },
    weightSum,
    weightWarning: Math.abs(weightSum - 100) > 0.01,
    pace,
    projection,
    todaySummary,
    entriesCount: monthEntries.length,
    empty: monthEntries.length === 0,
    hasAnySavedData: bundle.saved || monthEntries.length > 0,
  };
}

function exportBackup(state: State) {
  const months = Object.entries(state.months).map(([yearMonth, row]) => ({
    yearMonth,
    fullCommission: row.fullCommission,
    workingDays: { ...(row.workingDays ?? DEFAULT_WORKING_DAYS) },
    kpis: loadBundle(state, yearMonth).kpis,
    holidays: (row.holidays ?? []).map((item) => ({ date: item.date, note: item.note })),
    leaveCount: Math.max(row.leaveCount ?? 0, (row.holidays ?? []).length),
    quality: row.quality ? { checks: { ...row.quality.checks } } : undefined,
  }));
  const isEmpty = months.length === 0 && state.entries.length === 0 && state.articles.length === 0;
  const backup = {
    schemaVersion: SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    isEmpty,
    emptyReason: isEmpty ? "لا توجد سجلات إنجاز ولا إعدادات شهور محفوظة ولا مقالات" : null,
    profile: { name: state.profile.name, branch: state.profile.branch },
    months,
    entries: state.entries.map((row) => ({
      id: row.id,
      kpiKey: row.kpiKey as KpiKey,
      quantity: row.quantity,
      entryDate: row.entryDate,
      note: row.note,
      createdAt: row.createdAt,
    })),
    articles: state.articles.map((row) => ({
      id: row.id,
      title: row.title,
      content: row.content,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    })),
  } as unknown as BackupFile;

  return {
    backup,
    summary: backupSummary(backup),
    message: isEmpty
      ? "الملف اتنزّل وفيه الملف الشخصي فقط من غير سجلات محفوظة"
      : "تم تجهيز النسخة الاحتياطية",
  };
}

function restoreBackup(state: State, data: Record<string, unknown>) {
  let backup: BackupFile;
  try {
    backup = parseBackup(data.backup);
  } catch (error) {
    fail(400, error instanceof Error ? error.message : "ملف الاستعادة غير صالح");
  }
  const summary = backupSummary(backup);
  if (Boolean(data.dryRun)) {
    return { summary, message: "الملف مطابق للمخطط. مفيش أي تعديل اتعمل لسه." };
  }

  const request = checkRestoreRequest(data);
  if (!request.ok) fail(400, request.message);
  const { mode } = request;

  const result = applyBackupToState(state, backup, mode, {
    newId,
    now: () => new Date().toISOString(),
    qualityFromChecks,
    beforeReplace: (snapshot) => {
      // قبل الاستبدال بنحفظ نسخة من البيانات القديمة جنب الأصلية، عشان لو حصل خطأ ترجع منها.
      try {
        localStorage.setItem(`${STORAGE_KEY}.beforeRestore`, snapshot);
      } catch {
        // لو المساحة خلصت، نكمّل بالنسخة اللي اتنزلت للجهاز قبل الاستبدال (من الواجهة).
      }
    },
  });

  return {
    summary,
    entriesInserted: result.entriesInserted,
    entriesSkipped: result.entriesSkipped,
    monthsSkipped: result.monthsSkipped,
    articlesSkipped: result.articlesSkipped,
    message: `✅ تمت الاستعادة. سجلات مضافة: ${result.entriesInserted}، متخطاة: ${result.entriesSkipped}، شهور موجودة متخطاة: ${result.monthsSkipped}، مقالات مكررة متخطاة: ${result.articlesSkipped}`,
  };
}

/* ---------- نقطة الدخول ---------- */

export type LocalResult =
  | { ok: true; data: Record<string, unknown> }
  | { ok: false; status: number; message: string };

export function runLocalApi(url: string, method: string, body: unknown): LocalResult {
  const [pathname, query = ""] = url.split("?");
  const params = new URLSearchParams(query);
  const data = (body && typeof body === "object" ? body : {}) as Record<string, unknown>;
  const verb = method.toUpperCase();
  const state = loadState();

  try {
    let result: Record<string, unknown>;
    let changed = false;

    if (pathname === "/api/health") {
      result = { ok: true };
    } else if (pathname === "/api/entries") {
      if (verb === "GET") {
        result = getEntries(state, params);
      } else if (verb === "POST") {
        result = createEntry(state, data);
        changed = true;
      } else fail(405, "الطريقة دي مش مدعومة");
    } else if (pathname.startsWith("/api/entries/")) {
      const id = pathname.slice("/api/entries/".length);
      if (verb === "PATCH") {
        result = updateEntry(state, id, data);
        changed = true;
      } else if (verb === "DELETE") {
        result = deleteEntry(state, id);
        changed = true;
      } else fail(405, "الطريقة دي مش مدعومة");
    } else if (pathname.startsWith("/api/months/")) {
      const rest = pathname.slice("/api/months/".length).split("/");
      const yearMonth = requireYearMonth(rest[0]);
      if (rest[1] === "clear") {
        result = clearMonth(state, yearMonth, data);
        changed = true;
      } else if (verb === "GET") {
        result = getMonth(state, yearMonth);
      } else if (verb === "PUT") {
        result = putMonth(state, yearMonth, data);
        changed = true;
      } else fail(405, "الطريقة دي مش مدعومة");
    } else if (pathname === "/api/wiki") {
      if (verb === "GET") {
        result = listArticles(state);
      } else if (verb === "POST") {
        result = createArticle(state, data);
        changed = true;
      } else fail(405, "الطريقة دي مش مدعومة");
    } else if (pathname.startsWith("/api/wiki/")) {
      const id = pathname.slice("/api/wiki/".length);
      if (verb === "PATCH") {
        result = updateArticle(state, id, data);
        changed = true;
      } else if (verb === "DELETE") {
        result = deleteArticle(state, id);
        changed = true;
      } else fail(405, "الطريقة دي مش مدعومة");
    } else if (pathname === "/api/profile") {
      if (verb !== "PATCH") fail(405, "الطريقة دي مش مدعومة");
      result = updateProfile(state, data);
      changed = true;
    } else if (pathname === "/api/dashboard") {
      result = getDashboard(state, params);
    } else if (pathname === "/api/backup/export") {
      result = exportBackup(state);
    } else if (pathname === "/api/backup/restore") {
      result = restoreBackup(state, data);
      changed = true;
    } else {
      fail(404, "المسار ده مش موجود");
    }

    if (changed && !saveState(state)) {
      return { ok: false, status: 507, message: "المتصفح مانعش الحفظ، فالعملية ما اتحفظتش. فضّي مساحة وجرّب تاني." };
    }
    return { ok: true, data: { ok: true, ...result } };
  } catch (error) {
    if (error instanceof LocalError) {
      return { ok: false, status: error.status, message: error.message };
    }
    return { ok: false, status: 500, message: "حصل خطأ غير متوقع" };
  }
}
