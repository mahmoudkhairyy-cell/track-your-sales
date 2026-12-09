"use client";

import { CountText } from "@/components/motion";
import { BrandLogo, brandKeysFrom } from "@/components/BrandLogo";
import { useHistoryView } from "@/lib/use-history-view";
import { Fragment, FormEvent, createContext, useContext, useEffect, useId, useMemo, useRef, useState, type ReactNode } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import {
  Banner,
  EmptyState,
  Field,
  Modal,
  PrimaryButton,
  SecondaryButton,
  PageSkeleton,
  ListSkeleton,
  FluentChevron,
  FluentDetails,
  inputClass,
  useToast,
} from "@/components/ui";
import { ApiError, api } from "@/lib/client";
import type { SrItem } from "@/data";

type WikiData = typeof import("@/data");
import { BookIcon, CallIcon, CardIcon, CheckIcon, PhoneIcon, StarIcon, WalletIcon, WifiIcon } from "@/components/icons";
import { matchesQuery } from "@/lib/search";

type Article = { id: string; title: string; content: string; updatedAt: string };
type SectionId = "dsltech" | "hub" | "tahweesha" | "capsule" | "sr" | "premier" | "freemax" | "go" | "educational" | "hunts" | "home" | "dsl" | "docs" | "emails" | "notes";

const CAPSULE: { title: string; body: string }[] = [
  { title: "Qmatic & Facade", body: "الياقطة منورة + ضبط التاريخ والوقت والشاشة" },
  { title: "المظهر", body: "Uniform + Name tag" },
  { title: "Scripts (Welcome / Upsell)", body: "صباح/مساء الخير، أقدر أساعد حضرتك أزاي؟ + Mandatory Scripts للـ upselling (MNP / DSL / OC / My Orange)" },
  { title: "Free Max", body: "New Free Max chit chat متاح في كل الفروع، اشرح للعميل اللي محتاجه" },
  { title: "Postpaid Premier", body: "New Postpaid chitchat وعروض في كل فرع، اشرح للعميل اللي محتاجه (Wtour، YouTube Premium، Egypt Air)" },
  { title: "Super Max 290", body: "باقة Postpaid جديدة 14500 وحدة (مكالمات ونت)" },
  { title: "Max IT", body: "نزّل تطبيق الـ app، ولينك حياتي للعميل SR 60619" },
  { title: "Kazyon", body: "بداية من Freemax 80، قسيمة شراء عن طريق Max it بداية من 50 جنيه لحد 150 جنيه، وعن طريق أكواد الخصم" },
  { title: "OC Offer", body: "10000 وحدة لمدة 5 أيام" },
  { title: "H4G و 5G", body: "عملاء جداد: خصم 50% من سعر الجهاز (كاش يبدأ من 140) ما عدا باقة 1000 GB. تقسيط: 105 جنيه/شهر لمدة 24 شهر (Premier وOgold). نت زيادة بلاش 50% لعملاء 4G وَ 5G على باقة 140 فما فوق، وللعملاء الحاليين عند التجديد أو الترقية من Max it" },
  { title: "DSL", body: "Router High End: العملاء الجداد خصم 50% (855 جنيه)، والحاليين 1710 جنيه. نت زيادة بلاش 50%. قسط 57 جنيه للعملاء الحاليين والجداد" },
  { title: "Data (GO)", body: "تجديد GO وFreemax: 100% وحدات زيادة من أورنج كاش. تجديد GO وOC: 70% ميجابايتس زيادة من أورنج كاش" },
  { title: "Cash Out", body: "اسأل العميل على المبلغ المطلوب، ولو عايز يدفع كاش: فلوس الإيداعات، ولو ATM: وجّه العميل لأقرب فرع بعد التأكد من وجود المبلغ" },
  { title: "Visa", body: "لازم تستخدم Visa، ولو عميل عايز يدفع بـ Visa + الـ visa في مكان متشاف للعميل" },
  { title: "ESIM", body: "دايماً موجود، لو stock zero اعمل له طلب عن طريق Max it" },
  { title: "Sim Swap", body: "أول مرة من 3G لـ 4G مجاناً، ومن 4G لـ 4G بـ 20 جنيه" },
  { title: "Wi-Fi Calling / شكاوى الشبكة", body: "لو العميل عنده ضعف أو شكوى من الشبكة: استخدم #0123# وفعّل Wi-Fi calling، وانشئ SR 31001 لشكاوى الشبكة" },
  { title: "CNAM", body: "لو العميل مستلم رسالة تسويقية: نضيف الخدمة ونعمل Unbar بـ SR 11309، ولو الخط عليه barring نعمل SR 11102" },
  { title: "VAS", body: "الغاء Gameloft وTPAY من خلال Siebel، ومش طالب إن يفضل لينكات زي دي" },
  { title: "E-Shop", body: "اعرض أجهزة من E-Shop لو مش عنده جهاز، بسعر SR 1160" },
  { title: "Closing Script", body: "أقدر أساعد حضرتك بحاجة تانية؟" },
  { title: "CSAT Script", body: "حياتك مكالمة من 400 دي تقييم ليا، ولو قدرت أساعد حضرتك تدوس 5 شرفت" },
  { title: "Display", body: "اعرض كل المخزون مع المواصفات الصح" },
];

const HUB: { id: SectionId; title: string; desc: string; count: string; icon: ReactNode; href?: string }[] = [
  { id: "sr", title: "مرجع الـ SR", desc: "أكواد Service Request", count: "أكواد SR", icon: <BookIcon className="text-[var(--color-primary-700)]" /> },
  { id: "dsltech", title: "DSL Technical SRs", desc: "شكاوى DSL الفنية + SR Note", count: "8 أكواد", icon: <WifiIcon className="text-[var(--color-primary-700)]" />, href: "/dsl-tech" },
  { id: "freemax", title: "FREEmax", desc: "باقات فري ماكس والأسعار", count: "باقات وأسعار", icon: <StarIcon className="text-[var(--color-primary-700)]" /> },
  { id: "tahweesha", title: "تحويشة", desc: "طرق الحصول على تحويشة", count: "7 طرق", icon: <WalletIcon className="text-[var(--color-primary-700)]" /> },
  { id: "go", title: "Go", desc: "باقات Go Monthly و Extra", count: "باقات شهرية", icon: <PhoneIcon className="text-[var(--color-primary-700)]" /> },
  { id: "educational", title: "Educational GO", desc: "المواقع المشمولة وتفعيل الباقة", count: "مواقع + Siebel و Wincash", icon: <PhoneIcon className="text-[var(--color-primary-700)]" /> },
  { id: "premier", title: "Premier", desc: "Premier و Super Max", count: "باقات بوست بايد", icon: <StarIcon className="text-[var(--color-primary-700)]" /> },
  { id: "home", title: "Home Wireless", desc: "باقات الإنترنت اللاسلكي", count: "باقات الإنترنت", icon: <WifiIcon className="text-[var(--color-primary-700)]" /> },
  { id: "dsl", title: "Home Internet", desc: "باقات DSL والراوتر", count: "باقات DSL", icon: <WifiIcon className="text-[var(--color-primary-700)]" /> },
  { id: "capsule", title: "الكبسولة", desc: "سكربتات وعروض الشيفت", count: `${CAPSULE.length} بند`, icon: <BookIcon className="text-[var(--color-primary-700)]" /> },
  { id: "hunts", title: "أرقام Hunts", desc: "جهات للتواصل السريع", count: "أرقام التواصل", icon: <CallIcon className="text-[var(--color-primary-700)]" /> },
  { id: "notes", title: "ملاحظاتي", desc: "مرجع شخصي بتضيفه بنفسك", count: "", icon: <CheckIcon className="text-[var(--color-primary-700)]" /> },
  { id: "docs", title: "أهم المستندات", desc: "نماذج ومستندات", count: "نماذج ومستندات", icon: <CardIcon className="text-[var(--color-primary-700)]" /> },
  { id: "emails", title: "E-Mails", desc: "إيميلات للتواصل", count: "جهات التواصل", icon: <WalletIcon className="text-[var(--color-primary-700)]" /> },
];

const TAHWEESHA_WAYS = [
  "تجديد باقات فري ماكس",
  "شحن كارت الكبير من 26 من Orange Cash فقط",
  "الاشتراك في باقات GO",
  "باقات فري ماكس الإضافية",
  "فتح محفظة أورنچ كاش",
  "إيداع وتحويل على أورنچ كاش",
  "التحويل لباقات فرى ماكس",
];

function copyText(value: string, toast: { push: (t: "success" | "error" | "info", m: string) => void }, ok: string) {
  navigator.clipboard
    .writeText(value)
    .then(() => toast.push("success", ok))
    .catch(() => toast.push("error", "ماقدرناش ننسخ. حاول تاني."));
}

function money(value: number) {
  return value.toLocaleString("en-EG", { maximumFractionDigits: 2 });
}

function SearchBox({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder: string }) {
  return (
    <div className="relative">
      <label htmlFor="wiki-search-field" className="sr-only">البحث في الموسوعة</label>
      <input id="wiki-search-field" className={`${inputClass} rounded-full bg-white pr-4 pl-12`} value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} />
      <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[var(--color-text-secondary)]">⌕</span>
    </div>
  );
}

const NavCtx = createContext<{ section: SectionId; go: (s: SectionId) => void } | null>(null);

const HUB_GROUPS: { title: string; ids: SectionId[] }[] = [
  { title: "أساسيات الشيفت", ids: ["sr", "dsltech", "capsule", "hunts"] },
  { title: "الباقات والأسعار", ids: ["freemax", "tahweesha", "go", "educational", "premier", "home", "dsl"] },
  { title: "مستندات وأدوات", ids: ["docs", "emails", "notes"] },
];

/** شريط أقسام أفقي: تنتقل بين الأقسام من غير ما ترجع للقائمة. */
function SectionTabs() {
  const nav = useContext(NavCtx);
  const ref = useRef<HTMLDivElement>(null);
  const current = nav?.section;
  useEffect(() => {
    const active = ref.current?.querySelector('[aria-current="true"]');
    if (active instanceof HTMLElement) active.scrollIntoView({ inline: "center", block: "nearest" });
  }, [current]);
  if (!nav) return null;
  return (
    <nav aria-label="أقسام المرجع" className="-mx-1 overflow-x-auto px-1 pb-1">
      <div ref={ref} className="flex w-max min-w-full gap-2">
        {HUB_GROUPS.flatMap((g) => g.ids).map((id) => {
          const card = HUB.find((c) => c.id === id);
          if (!card || card.href) return null;
          const active = id === nav.section;
          return (
            <button
              key={id}
              type="button"
              aria-current={active ? "true" : undefined}
              onClick={() => nav.go(id)}
              className={`shrink-0 rounded-full border px-3.5 py-2 text-xs font-extrabold transition ${active ? "border-transparent bg-[var(--color-primary-600)] text-white shadow-sm" : "border-[var(--color-border)] bg-white text-[var(--color-text-secondary)]"}`}
            >
              {card.title}
            </button>
          );
        })}
      </div>
    </nav>
  );
}

function Back({ onClick, title }: { onClick: () => void; title: string }) {
  const nav = useContext(NavCtx);
  const card = nav ? HUB.find((c) => c.id === nav.section) : undefined;
  const group = nav ? HUB_GROUPS.find((g) => g.ids.includes(nav.section))?.title : undefined;
  return (
    <>
      <div className="orn-rich-card flex items-center justify-between gap-3 rounded-[24px] border border-white bg-white px-4 py-3 shadow-[0_1px_2px_rgba(43,20,0,.04)]">
        <div className="flex min-w-0 items-center gap-3">
          {card ? <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-[#f6e5d7] bg-[var(--color-primary-50)]">{card.icon}</span> : null}
          <div className="min-w-0">
            {group ? <p className="text-[11px] font-bold text-[var(--color-text-secondary)]">{group}</p> : null}
            <h1 className="truncate text-lg font-black tracking-tight text-[var(--color-text-primary)]">{title}</h1>
          </div>
        </div>
        <button type="button" onClick={onClick} className="flex min-h-10 shrink-0 items-center gap-2 rounded-full border border-[#f0d9c7] bg-white px-3 text-xs font-extrabold text-[var(--color-primary-700)] shadow-sm">
          <span>القائمة</span><span aria-hidden="true">‹</span>
        </button>
      </div>
      <SectionTabs />
    </>
  );
}

/** صف الاشتراكات الترفيهية بلوجوهاتها بس. */
function EntertainRow({ keys }: { keys: string[] }) {
  if (!keys.length) return null;
  return (
    <div className="mb-3 flex flex-wrap items-center gap-2">
      <span className="text-[11px] font-bold text-[var(--color-primary-700)]">اشتراكات ترفيهية</span>
      {keys.map((id) => <BrandLogo key={id} id={id} size={26} />)}
    </div>
  );
}

/** هيدر كارت الباقة بنفس ألوان وشكل الموقع: برتقالي. */
function PlanBand({ title, big }: { title: string; big?: string }) {
  return (
    <div className="-mx-4 -mt-4 mb-2 flex items-center justify-between gap-2 rounded-t-[24px] bg-gradient-to-br from-[var(--color-primary-500)] via-[var(--color-primary-600)] to-[var(--color-primary-500)] px-3 py-1.5 text-white">
      <p className="min-w-0 truncate text-[11px] font-bold opacity-90">{title}</p>
      <p className="shrink-0 truncate text-sm font-black tabular-nums">{big ?? title}</p>
    </div>
  );
}

const EDU_SITE_GROUPS: { category: string; sites: string[] }[] = [
  { category: "منصات التعليم والتعلم الإلكتروني", sites: ["EKB", "EKB LMS", "Coursera", "edX", "Udemy", "Khan Academy", "Edraak", "Academic Earth", "Brightstorm", "CosmoLearning", "Discovery Education", "EthraaDL", "IKNITO", "Made in Me", "Learnosity"] },
  { category: "منصات التعليم المدرسي والاختبارات والتقييم", sites: ["Ministry of Education (Egypt)", "EMIS", "EKB Assessment", "EKB Marking", "SPRIX Portal", "SPRIX EJS", "TOFAS Programming", "TOFAS Programming Retake", "TOFAS Mock Exam", "TOFAS Programming Results", "TOFAS EJS Visual Coding", "QUREO"] },
  { category: "البحث العلمي وقواعد البيانات الأكاديمية", sites: ["JSTOR", "ProQuest", "EBSCOhost", "Gale", "Scopus", "Web of Knowledge", "Web of Science", "InCites", "East View", "Emerald Insight", "Engineering Village", "ZBMath", "Thomson Reuters", "Thomson Innovation", "CABI"] },
  { category: "المكتبات الرقمية والمراجع والمصادر العلمية", sites: ["Nature", "Cell", "Springer", "Springer Protocols", "Wiley", "ScienceDirect", "SAGE Journals", "Palgrave Journals", "Taylor & Francis", "Archive Editions", "Archives Direct", "Kortext", "OneClickdigital", "RBdigital", "iPublishCentral", "Internet Archive", "Encyclopaedia Britannica (EB)", "LexisNexis", "Doctrinal Plus", "Mou3jam"] },
  { category: "العلوم والهندسة والتكنولوجيا والرياضيات", sites: ["IEEE", "Engineering Village", "The IET", "Royal Society of Chemistry (RSC)", "ChemSpider", "Wolfram", "Wolfram Alpha", "Wolfram Cloud", "Scientific American"] },
  { category: "الطب والعلوم الصحية", sites: ["ClinicalKey", "Ovid"] },
  { category: "خدمات ومواقع أساسية إضافية", sites: ["Kaspersky", "Kaspersky Labs", "Orange", "Amazon S3", "Amazon Compute", "AWS", "Google Analytics", "Google Tag Manager", "New Relic", "jQuery", "DataTables", "PEGQA", "PEG Cloud", "EKB Assessment Local", "Learnosity Reports", "BAM", "API York-e"] },
];

const EDU_SIEBEL_STEPS = [
  "Service Type: Data",
  "Term Type: Prepaid",
  "Bucket: GO Education",
];

const EDU_WINCASH_LINES = [
  { code: "711094", name: "EDUCATION LINE", price: "300.00", note: "" },
  { code: "727623", name: "Document State Development Fees", price: "3.57", note: "خصم 100% = 0" },
];

const SR_PRIORITY_IDS = [
  "31319", "31427", "31001", "31005", "31006", "31007", "31014",
  "11102", "1121", "1650", "1651", "1652", "5010", "5011",
  "1004", "1008", "1019", "1120",
] as const;

const SR_TOPIC_FILTERS = [
  { id: "الأكثر استخدامًا", label: "الأكثر استخدامًا", icon: "⭐" },
  { id: "الكل", label: "كل الأكواد", icon: "▦" },
  { id: "Orange Cash", label: "Orange Cash", icon: "🟠" },
  { id: "DSL", label: "DSL", icon: "🌐" },
  { id: "MNP", label: "MNP", icon: "🔁" },
  { id: "FREEmax", label: "FREEmax", icon: "✨" },
  { id: "Network", label: "الشبكة", icon: "📶" },
  { id: "New Line", label: "الخطوط الجديدة", icon: "📱" },
  { id: "VAS", label: "VAS", icon: "🧩" },
  { id: "Billing", label: "الفواتير", icon: "🧾" },
] as const;

function srTopicMatches(item: SrItem, topic: string) {
  if (topic === "الأكثر استخدامًا") return (SR_PRIORITY_IDS as readonly string[]).includes(item.id);
  const value = `${item.title} ${item.titleAr} ${item.description} ${item.steps}`.toLowerCase();
  const rules: Record<string, RegExp> = {
    DSL: /\bdsl\b|landline|broadband/,
    "Orange Cash": /orange cash|\boc\b|wallet/,
    MNP: /\bmnp\b|mobile number portability|port.?in|port.?out/,
    FREEmax: /free\s*max|freemax/,
    VAS: /\bvas\b|value added|subscription service/,
    Billing: /billing|invoice|payment|bill amount|charges/,
    Network: /network|coverage|signal|connectivity/,
    "New Line": /new line|line activation|new activation/,
  };
  return rules[topic]?.test(value) ?? false;
}

function srArabicSummary(item: SrItem) {
  if (item.id === "31319") return "اكتب الشكوى في Notes واعمل رن للفريق المختص لمتابعة حلها؛ مناسب لشكاوى الشبكة وخصم الرصيد ومشكلات حساب الفاتورة.";
  if (item.id === "1030") return "بداية إجراء Reallocation؛ افتح الكود ثم تواصل مع Activation Team واختار Option 2.";
  const value = `${item.title} ${item.description}`.toLowerCase();
  if (/\bmnp\b|port.?in|port.?out|number portability/.test(value)) return "خاص بطلبات نقل الرقم ومتابعة إجراءات النقل";
  if (/orange cash|\boc\b|wallet/.test(value)) return "خاص بمحفظة أورنج كاش: التفعيل أو المعاملات أو حل المشكلات";
  if (/\bdsl\b|landline|broadband/.test(value)) return "خاص بخدمات الإنترنت الأرضي والخط والراوتر";
  if (/free\s*max|freemax/.test(value)) return "خاص بباقات Free Max ومميزاتها وطلباتها";
  if (/\bvas\b|value added/.test(value)) return "خاص بخدمات القيمة المضافة والاشتراكات";
  if (/billing|invoice|payment|bill amount|charges/.test(value)) return "خاص بالفواتير والمدفوعات ومراجعة المبالغ";
  if (/network|coverage|signal|connectivity/.test(value)) return "خاص بأعطال الشبكة والتغطية والاتصال";
  if (/new line|line activation/.test(value)) return "خاص بطلبات الخطوط الجديدة والتفعيل";
  const kind = item.category === "عطل" ? "عطل أو مشكلة" : item.category === "تعديل" ? "طلب تعديل" : "استعلام";
  return `${kind} متعلق بالخدمة الموضحة في اسم الكود`;
}

function SrCard({ item }: { item: SrItem }) {
  const toast = useToast();
  const [open, setOpen] = useState(false);
  // المحتوى بيتزرع أول مرة بس، وبعدها بيفضل موجود عشان حركة القفل تشتغل.
  const [mounted, setMounted] = useState(false);
  const [visible, setVisible] = useState(false);
  const cardId = useId();
  // أكورديون Fluent: فتح كارت بيقفل اللي قبله.
  useEffect(() => {
    const onOpen = (e: Event) => {
      if ((e as CustomEvent<string>).detail === cardId) return;
      setOpen(false);
      setVisible(false);
    };
    window.addEventListener("tys-acc-open", onOpen);
    return () => window.removeEventListener("tys-acc-open", onOpen);
  }, [cardId]);
  return (
    <div className={`t-acc orn-rich-card w-full rounded-[24px] border border-white bg-white p-4 text-right shadow-sm transition duration-300 hover:-translate-y-0.5 hover:shadow-md`} data-open={visible ? "true" : "false"}>
      <button type="button" onClick={() => {
          const next = !open;
          setOpen(next);
          if (next) {
            window.dispatchEvent(new CustomEvent("tys-acc-open", { detail: cardId }));
            // المحتوى بيتزرع الأول، وبعد أول إطار بنفتح عشان حركة الطول تشتغل.
            setMounted(true);
            window.requestAnimationFrame(() => setVisible(true));
          } else {
            setVisible(false);
          }
        }} aria-expanded={open} className="t-acc-head flex w-full items-start justify-between gap-3 text-right">
        <span className="min-w-0 flex-1">
          <span className="block text-xs font-extrabold text-[var(--color-primary-700)]">{item.id}</span>
          <span className="block font-extrabold">{item.titleAr || item.title}</span>
          {!open ? <span className="mt-1 line-clamp-2 block text-xs leading-6 text-[var(--color-text-secondary)]">{item.description}</span> : null}
        </span>
        <FluentChevron className="mt-1 text-[var(--color-primary-700)]" />
      </button>
      <div className="t-acc-panel">
        <div className="t-acc-panel-inner">
          {mounted ? (
            <div className="mt-3 border-t border-[var(--color-border)] pt-3">
          <p className="mb-2 text-xs font-bold text-[#8b796b]" dir="ltr">SR {item.id}</p>
      <div className="space-y-3 text-sm leading-7">
        <div className="rounded-xl bg-[var(--color-primary-50)] px-3 py-2">
          <p className="font-black text-[var(--color-primary-700)]" dir="ltr">SR {item.id}</p>
          <p className="mt-1 text-xs font-bold text-[#8b796b]">{item.category || "مرجع SR"}</p>
        </div>
        <p className="font-bold text-[#4d3829]">{srArabicSummary(item)}</p>
        <p className="text-[#665448]">{item.id === "31319" ? "اكتب تفاصيل شكوى العميل في Notes، ثم اعمل رن للفريق المختص. يُستخدم لشكاوى الشبكة وخصم الرصيد بدون سبب ومشكلات حساب الفاتورة." : item.id === "1030" ? "ابدأ طلب Reallocation من هنا، ثم اتصل بـ Activation Team واختار Option 2، وبعدها افتح SR 10841." : item.description || "لا يوجد وصف إضافي مسجل لهذا الكود."}</p>
        <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-cream)] p-3">
          <p className="mb-1 text-xs font-black text-[var(--color-primary-700)]">تفاصيل الإجراء</p>
          <p className="whitespace-pre-wrap text-[#665448]">{item.id === "31319" ? "1. اكتب الشكوى في Notes.\n2. اعمل رن للفريق المختص لمتابعة حل المشكلة." : item.id === "1030" ? "1. افتح SR 1030.\n2. اتصل بـ Activation Team واختار Option 2.\n3. افتح SR 10841.\n4. املأ عقدًا فاضيًا ببيانات العميل وارفع البطاقة عبر Live Capture." : item.steps || item.description || "لا توجد خطوات إضافية مسجلة."}</p>
        </div>
        <SecondaryButton type="button" className="w-full" onClick={() => copyText(`${item.id} — ${item.id === "31319" ? "رن الشكوى للفريق المختص" : item.id === "1030" ? "بداية إجراء Reallocation" : item.titleAr || item.title}\n${item.id === "31319" ? "اكتب الشكوى في Notes ثم اعمل رن للفريق المختص." : item.id === "1030" ? "ابدأ Reallocation ثم اتصل بـ Activation Team واختار Option 2، وبعدها افتح SR 10841." : item.steps || item.description || ""}`, toast, "📋 تفاصيل الـ SR اتنسخت")}>
          نسخ التفاصيل
        </SecondaryButton>
      </div>
        </div>
                ) : null}
        </div>
      </div>
    </div>
  );
}

export default function WikiPage() {
  const toast = useToast();
  const searchParams = useSearchParams();
  const sectionParam = searchParams.get("section") as SectionId | null;
  const validSections: SectionId[] = ["hub", "tahweesha", "capsule", "sr", "premier", "freemax", "go", "educational", "hunts", "home", "dsl", "docs", "emails", "notes"];
  const initialSection = sectionParam && validSections.includes(sectionParam) ? sectionParam : "hub";
  const [section, setSection] = useHistoryView<SectionId>("hub", initialSection);
  const [query, setQuery] = useState(() => searchParams.get("q") ?? "");
  // المرجع بيفتح على الأكواد الأكثر استخدامًا، والمستخدم يقدر يفتح "كل الأكواد" من الفلتر.
  const [srTopic, setSrTopic] = useState("الأكثر استخدامًا");
  const [articles, setArticles] = useState<Article[]>([]);
  const [loadingNotes, setLoadingNotes] = useState(false);
  const [notesError, setNotesError] = useState("");
  const [noteOpen, setNoteOpen] = useState(false);
  const [editing, setEditing] = useState<Article | null>(null);
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [pending, setPending] = useState(false);
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [wikiData, setWikiData] = useState<WikiData | null>(null);

  const DOCS = wikiData?.DOCS ?? [];
  const DSL = wikiData?.DSL ?? { plans: [], addons: [], routers: [] };
  const EMAILS = wikiData?.EMAILS ?? [];
  const FREEMAX = wikiData?.FREEMAX ?? { tagline: "", highlights: [], simPrice: 0, plans: [], weekly: { name: "", nameAr: "", units: "", renewalPrice: 0, tagline: "", channels: [], hasPerks: false } };
  const HUNTS = wikiData?.HUNTS ?? [];
  const PLAN_GROUPS = wikiData?.PLAN_GROUPS ?? [];
  const PREMIER_GUIDE = wikiData?.PREMIER_GUIDE ?? { steps: [], secondIds: [] };
  const PREMIER_PERKS = wikiData?.PREMIER_PERKS ?? [];
  const SR_ITEMS = wikiData?.SR_ITEMS ?? [];

  useEffect(() => {
    const syncQueryFromHistory = () => {
      setQuery(new URLSearchParams(window.location.search).get("q") ?? "");
    };
    window.addEventListener("popstate", syncQueryFromHistory);
    return () => window.removeEventListener("popstate", syncQueryFromHistory);
  }, []);
  useEffect(() => {
    const url = new URL(window.location.href);
    if (section === "hub") url.searchParams.delete("section");
    else url.searchParams.set("section", section);
    if (query.trim()) url.searchParams.set("q", query.trim());
    else url.searchParams.delete("q");
    const currentState = (window.history.state ?? {}) as Record<string, unknown>;
    window.history.replaceState({ ...currentState, tysView: section }, "", url);
  }, [section, query]);

  const q = query.trim();
  const needsWikiData = (section !== "hub" && section !== "notes" && section !== "capsule" && section !== "tahweesha") || Boolean(q);

  useEffect(() => {
    if (!needsWikiData || wikiData) return;
    let cancelled = false;
    import("@/data")
      .then((data) => {
        if (!cancelled) setWikiData(data);
      })
      .catch(() => {
        if (!cancelled) toast.push("error", "تعذر تحميل بيانات المرجع، جرّب تفتح القسم تاني");
      });
    return () => {
      cancelled = true;
    };
  }, [needsWikiData, wikiData, toast]);

  async function loadNotes() {
    setLoadingNotes(true);
    setNotesError("");
    try {
      const result = await api<{ articles: Article[] }>("/api/wiki");
      setArticles(result.articles);
    } catch (err) {
      // لو الحمل فشل، منعرضش "مفيش ملاحظات" كأنها فاضية فعلاً.
      setArticles([]);
      setNotesError(err instanceof Error ? err.message : "ماقدرناش نحمّل الملاحظات. اتأكد من النت وحاول تاني.");
    } finally {
      setLoadingNotes(false);
    }
  }

  useEffect(() => {
    if (section === "notes") queueMicrotask(() => { void loadNotes(); });
  }, [section]);

  const filteredSr = useMemo(() => SR_ITEMS.filter((item) => {
    if (srTopic !== "الكل" && !srTopicMatches(item, srTopic)) return false;
    if (!q) return true;
    return matchesQuery([item.id, item.title, item.titleAr, item.description, item.steps, item.category].join(" "), q);
  }).sort((a, b) => Number((SR_PRIORITY_IDS as readonly string[]).includes(b.id)) - Number((SR_PRIORITY_IDS as readonly string[]).includes(a.id))), [q, srTopic, wikiData]);

  const globalHits = useMemo(() => {
    if (!q || !wikiData) return null;
    const sr = SR_ITEMS.filter((item) => matchesQuery([item.id, item.title, item.titleAr, item.description, item.category, item.steps].join(" "), q)).slice(0, 12);
    const hunts = HUNTS.filter((item) => matchesQuery(`${item.name} ${item.number}`, q));
    const emails = EMAILS.filter((item) => matchesQuery(`${item.name} ${item.email} ${item.description}`, q));
    const docs = DOCS.filter((item) => matchesQuery(`${item.title} ${item.description}`, q));
    const plans = PLAN_GROUPS.flatMap((g) => g.plans.filter((p) => matchesQuery(`${g.category} ${String(p.name)}`, q)).map((p) => ({ ...p, group: g.category })));
    const fm = FREEMAX.plans.filter((p) => matchesQuery(`${p.name} ${p.nameAr}`, q));
    const dsl = DSL.plans.filter((p) => matchesQuery(p.name, q));
    return { sr, hunts, emails, docs, plans, fm, dsl };
  }, [q, wikiData]);

  async function saveNote(event: FormEvent) {
    event.preventDefault();
    setPending(true);
    try {
      if (editing) {
        await api(`/api/wiki/${editing.id}`, { method: "PATCH", body: JSON.stringify({ title, content }) });
        toast.push("success", "✅ الملاحظة اتعدلت");
      } else {
        await api("/api/wiki", { method: "POST", body: JSON.stringify({ title, content }) });
        toast.push("success", "✅ الملاحظة اتضافت");
      }
      setNoteOpen(false);
      await loadNotes();
    } catch (err) {
      toast.push("error", err instanceof ApiError || err instanceof Error ? err.message : "فشل الحفظ");
    } finally {
      setPending(false);
    }
  }

  async function deleteNote() {
    if (!confirmId) return;
    setPending(true);
    try {
      await api(`/api/wiki/${confirmId}`, { method: "DELETE" });
      toast.push("success", "🗑️ الملاحظة اتشالت");
      setConfirmId(null);
      await loadNotes();
    } catch (err) {
      toast.push("error", err instanceof Error ? err.message : "فشل الحذف");
    } finally {
      setPending(false);
    }
  }

  const premierPlans = PLAN_GROUPS.filter((g) => g.category === "Super Max");
  const goPlans = PLAN_GROUPS.filter((g) => g.category.startsWith("Go"));
  const homePlans = PLAN_GROUPS.find((g) => g.category === "Home Wireless");

  if (needsWikiData && !wikiData) {
    return (
      <div className="tys-page tys-page-wiki mx-auto max-w-6xl space-y-4">
        <Back onClick={() => setSection("hub")} title="مركز المعرفة" />
        <PageSkeleton label="بنحمّل بيانات المرجع..." rows={4} />
      </div>
    );
  }

  return (
    <NavCtx.Provider value={{ section, go: (next) => { setSection(next, { replace: section !== "hub" }); setQuery(""); } }}>
    <div className="tys-page tys-page-wiki mx-auto max-w-6xl space-y-4">
      {section === "hub" ? (
        <>
          <section className="orn-rich-card orn-ref-header rounded-[28px] border border-white bg-white p-4 shadow-[0_1px_2px_rgba(43,20,0,.04)] sm:p-5">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h1 className="text-2xl font-black tracking-tight text-[var(--color-text-primary)] sm:text-3xl">مرجع أورانج</h1>
              </div>
              <span className="orn-ref-book" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M5 3h14v18H6a3 3 0 0 1-3-3V6a3 3 0 0 1 3-3ZM3 17h16M8 7h7M8 10h7"/></svg></span>
            </div>
            <div className="orn-ref-search mt-3">
              <SearchBox value={query} onChange={setQuery} placeholder="ابحث بالكود أو الاسم أو الرقم..." />
            </div>
          </section>

          {globalHits ? (
            <div className="space-y-3">
              <p className="text-sm font-bold text-[var(--color-text-secondary)]">نتائج البحث</p>
              {globalHits.sr.length + globalHits.hunts.length + globalHits.emails.length + globalHits.fm.length + globalHits.plans.length + globalHits.dsl.length + globalHits.docs.length === 0 ? (
                <p className="rounded-[24px] border border-white bg-white p-4 text-center text-sm font-bold text-[var(--color-text-secondary)]">مفيش نتايج للبحث ده. جرّب كود SR أو اسم باقة أو رقم.</p>
              ) : null}
              {globalHits.sr.length > 0 ? <p className="text-xs font-black text-[#b84700]">أكواد SR</p> : null}
              {globalHits.sr.map((item) => (
                <SrCard key={item.id + item.title} item={item} />
              ))}
              {globalHits.hunts.length > 0 ? <p className="text-xs font-black text-[#b84700]">أرقام</p> : null}
              {globalHits.hunts.map((item) => (
                <div key={item.number + item.name} className="orn-rich-card flex items-center justify-between gap-3 rounded-[24px] bg-white p-4 border border-[var(--color-border)] shadow-sm">
                  <div className="min-w-0">
                    <p className="font-extrabold">{item.name}</p>
                    <p className="text-[var(--color-primary-700)]" dir="ltr">{item.number}</p>
                  </div>
                  <div className="flex shrink-0 gap-2">
                    <button type="button" onClick={() => copyText(item.number, toast, "📋 الرقم اتنسخ")} className="rounded-full bg-[var(--color-surface-cream)] px-3 py-2 text-xs font-extrabold">نسخ</button>
                    <a href={`tel:${item.number}`} className="rounded-full bg-[var(--color-primary-50)] px-3 py-2 text-xs font-extrabold text-[var(--color-primary-700)]">اتصال</a>
                  </div>
                </div>
              ))}
              {globalHits.emails.length > 0 ? <p className="text-xs font-black text-[#b84700]">إيميلات</p> : null}
              {globalHits.emails.map((item) => (
                <button key={item.email} type="button" onClick={() => copyText(item.email, toast, "📋 الإيميل اتنسخ")} className="w-full rounded-[24px] border border-white bg-white p-4 text-right shadow-sm">
                  <p className="font-extrabold">{item.name}</p>
                  <p className="text-sm text-[var(--color-primary-700)]">{item.email}</p>
                </button>
              ))}
              {globalHits.fm.length > 0 ? <p className="text-xs font-black text-[#b84700]">FREEmax</p> : null}
              {globalHits.fm.map((item) => (
                <article key={item.name} className="orn-rich-card rounded-[24px] bg-white p-4 border border-[var(--color-border)] shadow-sm">
                  <p className="font-extrabold">{item.nameAr}</p>
                  <p className="text-sm text-[var(--color-text-secondary)]">{item.units} وحدة · تجديد {money(item.renewalPrice)} ج</p>
                </article>
              ))}
              {globalHits.plans.length > 0 ? <p className="text-xs font-black text-[#b84700]">باقات</p> : null}
              {globalHits.plans.map((item) => (
                <article key={item.group + item.name} className="orn-rich-card rounded-[24px] bg-white p-4 border border-[var(--color-border)] shadow-sm">
                  <p className="text-xs text-[var(--color-primary-700)]">{item.group}</p>
                  <p className="font-extrabold">{item.name}</p>
                  <p className="text-sm text-[var(--color-text-secondary)]">{item.fees || item.data}</p>
                </article>
              ))}
              {globalHits.dsl.length > 0 ? <p className="text-xs font-black text-[#b84700]">Home Internet</p> : null}
              {globalHits.dsl.map((item) => (
                <article key={item.name} className="orn-rich-card rounded-[24px] bg-white p-4 border border-[var(--color-border)] shadow-sm">
                  <p className="font-extrabold">{item.name}</p>
                  <p className="text-sm text-[var(--color-text-secondary)]">{item.speed} Mbps · {item.quota} GB · {money(item.price)} ج</p>
                </article>
              ))}
              {globalHits.docs.length > 0 ? <p className="text-xs font-black text-[#b84700]">مستندات</p> : null}
              {globalHits.docs.map((item) => (
                <a key={item.title} href={item.url} target="_blank" rel="noreferrer" className="block rounded-[24px] bg-white p-4 border border-[var(--color-border)] shadow-sm">
                  <p className="font-extrabold">{item.title}</p>
                  <p className="text-sm text-[var(--color-text-secondary)]">{item.description}</p>
                </a>
              ))}
              {!globalHits.sr.length && !globalHits.hunts.length && !globalHits.emails.length && !globalHits.fm.length && !globalHits.plans.length && !globalHits.dsl.length && !globalHits.docs.length ? (
                <EmptyState title="مفيش نتايج" text="جرّب كلمة تانية: كود SR، اسم باقة، رقم، أو إيميل." />
              ) : null}
            </div>
          ) : (
            <>
              {HUB_GROUPS.map((group) => (
                <section key={group.title} className="space-y-2">
                  <h2 className="px-1 text-sm font-black text-[var(--color-text-primary)]">{group.title}</h2>
                  <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 xl:grid-cols-4">
                    {group.ids.map((id) => {
                      const card = HUB.find((c) => c.id === id);
                      if (!card) return null;
                      const cardClass = "group flex min-h-[112px] w-full flex-col items-start gap-2 rounded-[22px] border border-white bg-white p-3.5 text-right shadow-[0_1px_2px_rgba(43,20,0,.04)] transition duration-200 hover:-translate-y-0.5 hover:border-[#edc4a4]";
                      const cardInner = (
                        <>
                          <span className="orn-hub-watermark" aria-hidden="true">{card.icon}</span><span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-[#f6e5d7] bg-gradient-to-br from-[var(--color-surface-cream)] to-[var(--color-primary-50)]">{card.icon}</span>
                          <span className="block w-full min-w-0">
                            <span className="block font-black text-[var(--color-text-primary)]">{card.title}</span>
                            <span className="mt-0.5 block text-[11px] leading-5 text-[var(--color-text-secondary)]">{card.desc}</span>
                          </span>
                        </>
                      );
                      if (card.href) {
                        return (
                          <Link key={card.id} href={card.href} prefetch={false} className={cardClass}>{cardInner}</Link>
                        );
                      }
                      return (
                        <button key={card.id} type="button" onClick={() => { setSection(card.id); setQuery(""); }} className={cardClass}>{cardInner}</button>
                      );
                    })}
                  </div>
                </section>
              ))}
            </>
          )}
        </>
      ) : null}

      {section === "sr" ? (
        <div className="space-y-3">
          <Back onClick={() => setSection("hub")} title="مرجع الـ SR" />
          <SearchBox value={query} onChange={setQuery} placeholder="ابحث بكود SR أو اسم الإجراء..." />
          <div className="-mx-1 overflow-x-auto px-1 pb-1">
            <div className="flex w-max min-w-full gap-2">
              {SR_TOPIC_FILTERS.map((filter) => {
                const count = filter.id === "الكل" ? SR_ITEMS.length : SR_ITEMS.filter((item) => srTopicMatches(item, filter.id)).length;
                const active = srTopic === filter.id;
                return (
                  <button key={filter.id} type="button" onClick={() => setSrTopic(filter.id)} aria-pressed={active}
                    className={`shrink-0 rounded-full border px-3.5 py-2 text-xs font-extrabold transition ${active ? "border-[#df6b1b] bg-[#e96f1d] !text-white shadow-sm" : "border-[var(--color-border)] bg-white text-[#70513c] hover:border-[#e7b58f]"}`}>
                    <span className="ml-1">{filter.icon}</span>{filter.label}
                    <span className={`mr-1.5 text-[11px] ${active ? "text-white/80" : "text-[var(--color-text-secondary)]"}`}>{count}</span>
                  </button>
                );
              })}
            </div>
          </div>
          {srTopic === "الأكثر استخدامًا" || srTopic === "الكل" ? (
            <FluentDetails key={srTopic} defaultOpen={srTopic === "الأكثر استخدامًا"} className="orn-rich-card rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface-cream)] text-xs leading-6 text-[#70513c]" summaryClassName="select-none p-3 text-sm font-black text-[var(--color-primary-700)]" summary="أهم أكواد وإجراءات الفرع">
              <div className="grid gap-3 px-3 pb-3">
              <div className="orn-rich-card rounded-xl border border-[#f0d8c5] bg-white p-3">
                <p className="font-black text-[var(--color-primary-700)]">SR 31319 — رن الشكوى للفريق المختص <span className="text-[11px] text-[#c45a13]">• أولوية قصوى</span></p>
                <p>اكتب تفاصيل الشكوى في Notes، وبعدها اعمل رن للفريق المختص. مناسب لشكاوى الشبكة، وخصم الرصيد بدون سبب، ومشكلات حساب الفاتورة.</p>
              </div>
              <div className="orn-rich-card rounded-xl border border-[#f0d8c5] bg-white p-3">
                <p className="font-black text-[var(--color-primary-700)]">SR 11189 — فك بلوك محفظة Orange Cash</p>
                <p>لو محفظة العميل عليها Block، ارفع في الـ Attachments عقد أورنج كاش وصورة بطاقة العميل.</p>
              </div>
              <div className="orn-rich-card rounded-xl border border-[#f0d8c5] bg-white p-3">
                <p className="font-black text-[var(--color-primary-700)]">DSL</p>
                <p><b>14032:</b> رفع استمارة مشترك جديد في DSL.</p>
                <p><b>19005:</b> تعديل بيانات عميل DSL، مثل رقم العميل أو الرقم القومي أو العنوان.</p>
              </div>
              <div className="orn-rich-card rounded-xl border border-[#f0d8c5] bg-white p-3">
                <p className="font-black text-[var(--color-primary-700)]">Reallocation</p>
                <ol className="list-decimal pr-5">
                  <li>افتح SR 1030.</li>
                  <li>اتصل بـ Activation Team واختار Option 2.</li>
                  <li>افتح SR 10841.</li>
                  <li>املأ عقدًا فاضيًا ببيانات العميل وارفع البطاقة عن طريق Live Capture.</li>
                </ol>
              </div>
              <div className="orn-rich-card rounded-xl border border-[#f0d8c5] bg-white p-3">
                <p className="font-black text-[var(--color-primary-700)]">MNP</p>
                <p><b>421002:</b> MNP.</p>
                <p><b>421003:</b> إلغاء MNP.</p>
              </div>
              <div className="orn-rich-card rounded-xl border border-[#f0d8c5] bg-white p-3">
                <p className="font-black text-[var(--color-primary-700)]">إلغاء الفاتورة — SR 10758</p>
                <ol className="list-decimal pr-5">
                  <li>افتح حاسبة إلغاء الفاتورة الموجودة في المستندات لمعرفة المبلغ المتبقي على العميل.</li>
                  <li>العميل يسدد المبلغ، وبعدها استكمل الـ SR.</li>
                  <li>املأ عقدًا فاضيًا واكتب نوع الـ Migration، مثال: من X إلى FREEmax 115.</li>
                </ol>
              </div>
              <div className="orn-rich-card rounded-xl border border-[#f0d8c5] bg-white p-3">
                <p className="font-black text-[var(--color-primary-700)]">SR 60619</p>
                <p>تحميل تطبيق Max it.</p>
              </div>
              <p className="text-[11px] text-[#9a7c66]">الأكواد التي لم تتوفر لها سجلات في قاعدة الأكواد معروضة هنا كمرجع مؤكد من إجراءات الفرع، وليست سجلات رسمية مضافة إلى قاعدة SR.</p>
              </div>
            </FluentDetails>
          ) : null}
          <div className="flex items-center justify-between px-1">
            <p className="text-sm font-black text-[#4d3829]">{q ? "نتائج البحث" : srTopic === "الكل" ? "كل أكواد الخدمة" : `أكواد ${srTopic}`}</p>
            <p className="text-xs text-[var(--color-text-secondary)]">{filteredSr.length} من {SR_ITEMS.length} كود</p>
          </div>
          {filteredSr.length ? (
            <div className="grid gap-2 sm:grid-cols-2">
              {filteredSr.map((item) => (
                <SrCard key={item.id + item.title} item={item} />
              ))}
            </div>
          ) : <EmptyState title="مفيش أكواد في التصنيف ده" text="جرّب تصنيف تاني أو غيّر كلمة البحث." />}
        </div>
      ) : null}

      {section === "premier" ? (
        <div className="space-y-3">
          <Back onClick={() => setSection("hub")} title="Premier" />
          {PREMIER_GUIDE.steps.map((step) => (
            <article key={step.title} className="orn-rich-card rounded-[24px] bg-white p-4 border border-[var(--color-border)] shadow-sm">
              <p className="font-extrabold text-[var(--color-primary-700)]">{step.title}</p>
              <p className="mt-2 text-sm leading-7 text-[var(--color-text-secondary)]">{step.text}</p>
            </article>
          ))}
          <article className="orn-rich-card rounded-[24px] bg-[var(--color-primary-50)] p-4">
            <p className="font-extrabold">مستندات القدرة على الدفع (Second ID)</p>
            <ul className="mt-2 grid gap-1 text-sm leading-7 text-[var(--color-text-secondary)]">
              {PREMIER_GUIDE.secondIds.map((item) => (
                <li key={item}>• {item}</li>
              ))}
            </ul>
          </article>
          <div className="space-y-4">
            {PREMIER_PERKS.map((pkg, i) => (
              <article key={pkg.name} style={{ animationDelay: `${i * 70}ms` }} className="tys-rise tys-pkg orn-rich-card rounded-[24px] border border-white bg-white p-4 shadow-sm">
                <div className="flex items-center justify-between gap-3">
                  <p className="text-lg font-black">{pkg.name}</p>
                  <p className="rounded-xl bg-gradient-to-br from-[var(--color-primary-500)] to-[var(--color-primary-600)] px-3 py-1.5 text-center text-sm font-extrabold leading-5 text-white">
                    <CountText value={pkg.price} ms={900} format={(n) => n.toLocaleString("en-US")} /> جنيه
                    <span className="block text-[11px] font-bold opacity-90">اشتراك شهري</span>
                  </p>
                </div>
                <div className="mt-4 grid grid-cols-3 gap-2 text-center">
                  {[
                    [`${pkg.gb}`, "جيجابايت موبايل انترنت"],
                    [pkg.minutes, "دقائق لكل الشبكات"],
                    [String(pkg.lines), "خطوط العيلة"],
                  ].map(([num, label]) => (
                    <div key={label} className="tys-pkg-stat">
                      <p className="text-2xl font-black text-[var(--color-primary-700)]">{num}</p>
                      <p className="text-[11px] leading-4 text-[var(--color-text-secondary)]">{label}</p>
                    </div>
                  ))}
                </div>
                <p className="my-3 text-center text-lg font-black text-[var(--color-text-secondary)]">+</p>
                <ul className="space-y-2 text-sm leading-6 text-[var(--color-text-secondary)]">
                  {pkg.discounts.map((d) => (
                    <li key={d.label}>• <span className="font-black text-[var(--color-primary-700)]">{d.amount} جنيه</span> {d.label}</li>
                  ))}
                  <li>• <span className="font-black text-[var(--color-primary-700)]">{pkg.roaming}</span></li>
                  {pkg.intl ? <li>• <span className="font-black text-[var(--color-primary-700)]">{pkg.intl}</span></li> : null}
                  <li>• رسائل لكل الشبكات: <span className="font-black text-[var(--color-primary-700)]">{pkg.sms}</span></li>
                  {pkg.callsOut ? <li>• دقائق الجوال الصادرة في التجوال: <span className="font-black text-[var(--color-primary-700)]">{pkg.callsOut}</span></li> : null}
                  {pkg.callsIn ? <li>• دقائق استقبال التجوال: <span className="font-black text-[var(--color-primary-700)]">{pkg.callsIn}</span></li> : null}
                  <li>• Roaming Discount: <span className="font-black text-[var(--color-primary-700)]">{pkg.roamingRate}</span></li>
                  {pkg.subs.includes("Gourmet") ? <li>• Gourmet: خصم يصل إلى <span className="font-black text-[var(--color-primary-700)]">30%</span> على المنتجات الخاصة والمنتجة من Gourmet طول السنة، والإستمتاع بمزايا Gourmet Gold مجاناً</li> : null}
                  <li>• نظام تقسيط: يصل إلى <span className="font-black text-[var(--color-primary-700)]">{pkg.installment} جنيه</span></li>
                </ul>
                <p className="mt-4 text-xs text-[var(--color-text-secondary)]">اشتراكات</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {pkg.subs.map((sub) => {
                    const [name, note] = sub.split("|");
                    return (
                      <span key={sub} className="flex flex-col items-center gap-1">
                        <span className="flex h-11 w-11 items-center justify-center overflow-hidden rounded-xl bg-neutral-900">
                          {name === "Spotify" ? (
                            <svg viewBox="0 0 24 24" className="h-7 w-7" aria-label="Spotify"><circle cx="12" cy="12" r="11" fill="#1DB954" /><path d="M6 9.2c3.8-1.1 8.3-.8 11.7 1.2" stroke="#000" strokeWidth="2" fill="none" strokeLinecap="round" /><path d="M6.6 12.6c3.2-.9 6.9-.6 9.7 1" stroke="#000" strokeWidth="1.9" fill="none" strokeLinecap="round" /><path d="M7.2 15.8c2.6-.7 5.5-.5 7.8.8" stroke="#000" strokeWidth="1.7" fill="none" strokeLinecap="round" /></svg>
                          ) : name === "prime" ? (
                            <span className="text-[13px] font-bold leading-none text-[#00a8e1]">prime<span className="block text-center text-[7px] text-white">⌣</span></span>
                          ) : name === "TOD" ? (
                            <span className="text-[15px] font-black leading-none text-[#f5b800]">TOD</span>
                          ) : name === "YouTube" ? (
                            <span className="rounded-md bg-white px-1 text-[11px] font-black leading-none text-[#e00000]">▶ YouTube</span>
                          ) : name === "EgyptAir" ? (
                            <span className="text-[11px] font-black leading-none text-[#0b3d91]">EgyptAir</span>
                          ) : name === "WTour" ? (
                            <span className="text-[11px] font-black leading-none text-[#c8a165]">W Tour</span>
                          ) : (
                            <span className="text-[7px] font-bold leading-[1.1] tracking-tight text-white">GOURMET</span>
                          )}
                        </span>
                        {note ? <span className="text-[11px] font-bold text-[var(--color-text-secondary)]">{note}</span> : null}
                      </span>
                    );
                  })}
                </div>
              </article>
            ))}
          </div>
          {premierPlans.map((group) => (
            <div key={group.category} className="space-y-2">
              <h2 className="pt-2 text-lg font-black tracking-tight">{group.category}</h2>
              {group.plans.map((plan) => (
                <article key={plan.name} className="orn-rich-card overflow-hidden rounded-[24px] bg-white p-4 border border-[var(--color-border)] shadow-sm">
                  <PlanBand title={plan.name} big={plan.data ? String(plan.data) : undefined} />
                  <EntertainRow keys={brandKeysFrom(String(plan.subscriptions ?? ""))} />
                  <div className="flex items-start justify-between gap-3">
                    <p className="font-black">{plan.name}</p>
                    <p className="font-extrabold text-[var(--color-primary-700)]">{String(plan.fees ?? "")}</p>
                  </div>
                  <div className="mt-3 grid grid-cols-2 gap-2 text-xs leading-6 text-[var(--color-text-secondary)]">
                    {plan.minutes ? <p>دقائق: {String(plan.minutes)}</p> : null}
                    {plan.data ? <p>إنترنت: {String(plan.data)}</p> : null}
                    {plan.units ? <p>وحدات: {String(plan.units)}</p> : null}
                    {plan.familyLines ? <p>خطوط عائلية: {String(plan.familyLines)}</p> : null}
                    {plan.intlMinutes ? <p>دولي: {String(plan.intlMinutes)}</p> : null}
                    {plan.installment ? <p>تقسيط: {String(plan.installment)}</p> : null}
                    {plan.adslDiscount ? <p>خصم DSL: {String(plan.adslDiscount)}</p> : null}
                    {plan.hwDiscount ? <p>خصم HW: {String(plan.hwDiscount)}</p> : null}
                  </div>
                  {Array.isArray(plan.subscriptions) ? <p className="mt-2 text-xs text-[var(--color-text-secondary)]">{plan.subscriptions.join(" · ")}</p> : null}
                </article>
              ))}
            </div>
          ))}
        </div>
      ) : null}

      {section === "freemax" ? (
        <div className="space-y-3">
          <Back onClick={() => setSection("hub")} title="FREEmax" />
          <p className="text-sm leading-7 text-[var(--color-text-secondary)]">{FREEMAX.tagline}</p>
          <div className="grid gap-2">
            {FREEMAX.highlights.map((item) => (
              <p key={item} className="rounded-2xl bg-[var(--color-primary-50)] px-3 py-2 text-sm font-bold text-[#b84700]">
                {item}
              </p>
            ))}
          </div>
          {FREEMAX.plans.map((plan) => {
            const kazeon = plan.perks.find((perk) => perk.includes("كازيون"));
            return (
              <article key={plan.name} className="orn-rich-card overflow-hidden rounded-[24px] border border-white bg-white p-4 shadow-sm">
                <PlanBand title={plan.nameAr} big={`${plan.units} وحدة`} />
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-lg font-black">{plan.nameAr}</p>
                    <p className="text-xs text-[var(--color-text-secondary)]">اشتراك شهري <CountText value={plan.price} ms={900} format={money} /> جنيه رصيد</p>
                  </div>
                  <p className="rounded-xl bg-gradient-to-br from-[var(--color-primary-500)] to-[var(--color-primary-600)] px-3 py-1.5 text-center text-sm font-extrabold leading-5 text-white">
                    <CountText value={plan.renewalPrice} ms={900} format={money} /> جنيه
                    <span className="block text-[11px] font-bold opacity-90">تجديد</span>
                  </p>
                </div>
                <div className="mt-3 divide-y divide-[var(--color-border)] text-sm">
                  <div className="py-2">
                    <p className="font-black text-[var(--color-primary-700)]">{plan.units} وحدة</p>
                    <p className="text-[11px] text-[var(--color-text-secondary)]">من ضمنهم فيسبوك وواتساب ميجابايتس</p>
                  </div>
                  <div className="py-2">
                    <p className="font-black text-[var(--color-primary-700)]">50 ميجا</p>
                    <p className="text-[11px] text-[var(--color-text-secondary)]">فيسبوك ميجابايتس</p>
                  </div>
                  {kazeon ? (
                    <div className="py-2">
                      <p className="font-black text-[var(--color-primary-700)]">كازيون</p>
                      <p className="text-[11px] text-[var(--color-text-secondary)]">خصم على كل المنتجات لما تجدد باقتك</p>
                    </div>
                  ) : null}
                  <div className="py-2">
                    <p className="font-black text-[var(--color-primary-700)]">تحويشة</p>
                    <p className="text-[11px] text-[var(--color-text-secondary)]">مع كل تجديد</p>
                  </div>
                  <div className="py-2">
                    <p className="font-black text-[var(--color-primary-700)]">50 ميجا</p>
                    <p className="text-[11px] text-[var(--color-text-secondary)]">واتساب ميجابايتس</p>
                  </div>
                  <EntertainRow keys={brandKeysFrom(plan.perks.join(" "))} />
                </div>
                <FluentDetails className="mt-3 text-sm text-[var(--color-text-secondary)]" summaryClassName="py-1 text-xs font-bold text-[var(--color-text-secondary)]" summary="تفاصيل التفعيل والمزايا">
                  <ul className="mt-2 space-y-2 leading-6">
                    <li>• سعر الخط بالباقة: <span className="font-black text-[var(--color-primary-700)]"><CountText value={plan.customerPrice} ms={900} format={money} /> جنيه</span></li>
                    <li>• تفعيل بضريبة: <span className="font-black text-[var(--color-primary-700)]"><CountText value={plan.activationWithTax} ms={900} format={money} /> جنيه</span></li>
                    <li>• اشحن ع الخط عشان يوصله <span className="font-black text-[var(--color-primary-700)]"><CountText value={plan.activationNoTax} ms={900} format={money} /> جنيه</span></li>
                    <li>• التجديد: <span className="font-black text-[var(--color-primary-700)]"><CountText value={plan.renewalPrice} ms={900} format={money} /> جنيه</span></li>
                    {plan.perks.map((perk) => (
                      <li key={perk}>• <span className="font-black text-[var(--color-primary-700)]">{perk}</span></li>
                    ))}
                  </ul>
                </FluentDetails>
              </article>
            );
          })}
          <article className="orn-rich-card rounded-[24px] bg-white p-4 border border-[var(--color-border)] shadow-sm">
            <p className="font-black">{FREEMAX.weekly.nameAr}</p>
            <p className="text-sm text-[var(--color-text-secondary)]">{FREEMAX.weekly.units} وحدة · تجديد {FREEMAX.weekly.renewalPrice} ج</p>
            <p className="mt-2 text-xs leading-6 text-[var(--color-text-secondary)]">{FREEMAX.weekly.channels.join(" · ")}</p>
          </article>
          <article className="orn-rich-card rounded-[24px] bg-[var(--color-primary-50)] p-4 text-sm leading-7">
            الرصيد بعد الشحن = قيمة الشحن × 0.70 (خصم 30% ضريبة ومصاريف). سعر الشريحة {FREEMAX.simPrice} ج.
          </article>
        </div>
      ) : null}

      {section === "educational" ? (
        <div className="space-y-3">
          <Back onClick={() => setSection("hub")} title="Educational GO" />
          <article className="orn-rich-card rounded-[24px] border border-white bg-white p-4 shadow-sm">
            <h2 className="mb-2 text-lg font-black tracking-tight">المواقع المشمولة</h2>
            <p className="mb-3 text-xs text-[var(--color-text-secondary)]">الباقة بتشمل المواقع دي فقط، والباقة الشهرية 2 جيجا مخصصة للمواقع التعليمية.</p>
            <p className="mb-3 text-xs font-extrabold text-[var(--color-primary-700)]">لمدة 3 سنين</p>
            <div className="space-y-4">
              {EDU_SITE_GROUPS.map((group) => (
                <div key={group.category}>
                  <p className="mb-1.5 text-sm font-black text-[var(--color-primary-700)]">{group.category}</p>
                  <p className="text-xs leading-6 text-[#4d3829]">{group.sites.join("، ")}</p>
                </div>
              ))}
            </div>
          </article>
          <article className="orn-rich-card rounded-[24px] border border-white bg-white p-4 shadow-sm">
            <h2 className="mb-2 text-lg font-black tracking-tight">Siebel</h2>
            <ul className="list-disc space-y-1 pr-5 text-sm text-[#4d3829]">
              {EDU_SIEBEL_STEPS.map((step) => <li key={step}>{step}</li>)}
            </ul>
          </article>
          <article className="orn-rich-card rounded-[24px] border border-white bg-white p-4 shadow-sm">
            <h2 className="mb-2 text-lg font-black tracking-tight">Wincash</h2>
            <div className="space-y-2">
              {EDU_WINCASH_LINES.map((line) => (
                <div key={line.code} className="flex items-center justify-between gap-3 text-sm">
                  <span className="font-bold text-[#4d3829]">{line.code} · {line.name}{line.note ? <span className="block text-[11px] text-[var(--color-text-secondary)]">{line.note}</span> : null}</span>
                  <span className="shrink-0 font-black tabular-nums text-[var(--color-primary-700)]">{line.price} EGP</span>
                </div>
              ))}
              <p className="border-t border-[var(--color-border)] pt-2 text-right text-sm font-black">الإجمالي: 300.00 EGP</p>
            </div>
          </article>
        </div>
      ) : null}

      {section === "go" ? (
        <div className="space-y-4">
          <Back onClick={() => setSection("hub")} title="Go" />
          <section className="orn-rich-card relative overflow-hidden rounded-[26px] border border-white bg-white p-4 shadow-[0_1px_2px_rgba(43,20,0,.04)]">
            <div className="absolute -left-8 -top-10 h-28 w-28 rounded-full bg-[var(--color-primary-500)]/15 blur-2xl" />
            <div className="relative flex items-center gap-3">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#ff8a24] to-[#e85d0b] text-xl font-black text-white shadow-md shadow-orange-200">GO</div>
              <div className="min-w-0">
                <h2 className="text-lg font-black tracking-tight text-[var(--color-text-primary)]">باقات Go</h2>
                <p className="mt-0.5 text-xs leading-5 text-[#8b796b]">تفاصيل الباقات والأسعار في مكان واحد</p>
              </div>
            </div>
          </section>
          {goPlans.map((group) => (
            <section key={group.category} className="space-y-3">
              <div className="flex items-center justify-between gap-3 px-1">
                <h3 className="text-base font-black tracking-tight text-[#71370f]">{group.category}</h3>
                <span className="rounded-full border border-white bg-[#fff5ec] px-2.5 py-1 text-[11px] font-extrabold text-[#a45a27]">{group.plans.length} باقة</span>
              </div>
              {group.plans.map((plan) => {
                const after = Number.parseFloat(String(plan.fees ?? ""));
                return (
                  <article key={plan.name} className="orn-rich-card overflow-hidden rounded-[24px] bg-white p-4 border border-[var(--color-border)] shadow-sm">
                    <PlanBand title={plan.name} big={String(plan.data ?? "")} />
                    <div className="flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="font-black">{plan.name}</p>
                        <p className="text-xs text-[var(--color-text-secondary)]">{String(plan.data ?? "")}</p>
                      </div>
                      <p className="shrink-0 font-extrabold text-[var(--color-primary-700)]">{Number.isFinite(after) ? after.toFixed(2) + " ج" : String(plan.fees ?? "—")}</p>
                    </div>
                  </article>
                );
              })}
            </section>
          ))}
        </div>
      ) : null}

      {section === "home" ? (
        <div className="space-y-3">
          <Back onClick={() => setSection("hub")} title="Home Wireless" />
          {homePlans?.plans.map((plan) => (
            <article key={plan.name} className="orn-rich-card overflow-hidden rounded-[24px] bg-white p-4 border border-[var(--color-border)] shadow-sm">
              <PlanBand title={plan.name} big={String(plan.data ?? "")} />
              <div className="flex items-center justify-between">
              <div>
                <p className="font-black">{plan.name}</p>
                <p className="text-xs text-[var(--color-text-secondary)]">{String(plan.data ?? "")}</p>
              </div>
              <p className="font-extrabold text-[var(--color-primary-700)]">{String(plan.fees ?? "")}</p>
              </div>
            </article>
          ))}
        </div>
      ) : null}

      {section === "dsl" ? (
        <div className="space-y-3">
          <Back onClick={() => setSection("hub")} title="Home Internet DSL" />
          {DSL.plans.map((plan, i) => (
            <Fragment key={plan.name}>
            {i > 0 && DSL.plans[i - 1].speed !== plan.speed ? <div className="my-1 flex items-center gap-3 text-[11px] font-black text-[var(--color-primary-700)]"><span className="h-px flex-1 bg-[var(--color-border)]" />{plan.speed} Mbps<span className="h-px flex-1 bg-[var(--color-border)]" /></div> : null}
            <article key={plan.name} className="orn-rich-card overflow-hidden rounded-[24px] bg-white p-4 border border-[var(--color-border)] shadow-sm">
              <PlanBand title={plan.name} big={`${plan.speed} Mbps`} />
              <div className="flex items-start justify-between">
                <p className="font-black">{plan.name}</p>
                <p className="font-extrabold text-[var(--color-primary-700)]">{money(plan.price)} ج</p>
              </div>
              <p className="mt-1 text-sm text-[var(--color-text-secondary)]">
                {plan.quota} GB
              </p>
            </article>
            </Fragment>
          ))}
          <h2 className="pt-2 text-lg font-black tracking-tight">إضافات الكوتا</h2>
          {DSL.addons.map((item) => (
            <article key={item.quota} className="orn-rich-card flex items-center justify-between rounded-[24px] bg-white p-4 border border-[var(--color-border)] shadow-sm">
              <p className="font-bold">{item.quota}</p>
              <p className="font-extrabold text-[var(--color-primary-700)]">{money(item.price)} ج</p>
            </article>
          ))}
          <h2 className="pt-2 text-lg font-black tracking-tight">الراوتر</h2>
          {DSL.routers.map((item) => (
            <article key={item.name} className="orn-rich-card rounded-[24px] bg-white p-4 border border-[var(--color-border)] shadow-sm">
              <p className="text-xs font-extrabold text-[var(--color-primary-700)]">{item.tag}</p>
              <p className="font-black">{item.name}</p>
              <p className="mt-1 text-sm text-[var(--color-text-secondary)]">{item.desc}</p>
              <p className="mt-2 text-sm">كاش {money(item.cash)} ج · تقسيط {item.installment} ج × {item.months} شهر</p>
            </article>
          ))}
        </div>
      ) : null}

      {section === "hunts" ? (
        <div className="space-y-3">
          <Back onClick={() => setSection("hub")} title="أرقام Hunts" />
          <SearchBox value={query} onChange={setQuery} placeholder="ابحث باسم الفريق أو الرقم..." />
          {["Orange", "ADSL"].map((type) => {
            const rows = HUNTS.filter((item) => item.type === type && (!q || matchesQuery(`${item.name} ${item.number}`, q)));
            if (!rows.length) return null;
            return (
              <div key={type}>
                <h2 className="mb-2 text-lg font-black tracking-tight">{type === "ADSL" ? "ADSL / Fixed" : "موبايل"}</h2>
                {rows.map((item) => (
                  <article key={item.name + item.number} className="orn-rich-card mb-2 flex items-center justify-between rounded-[24px] bg-white p-4 border border-[var(--color-border)] shadow-sm">
                    <div>
                      <p className="font-black">{item.name}</p>
                      <p className="text-sm text-[var(--color-primary-700)]">{item.number}</p>
                    </div>
                    <div className="flex gap-2">
                      <a href={`tel:${item.number}`} className="rounded-full bg-[var(--color-primary-50)] px-3 py-2 text-xs font-extrabold text-[var(--color-primary-700)]">
                        اتصال
                      </a>
                      <button type="button" className="rounded-full bg-[var(--color-surface-cream)] px-3 py-2 text-xs font-extrabold" onClick={() => copyText(item.number, toast, "📋 الرقم اتنسخ")}>
                        نسخ
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            );
          })}
        </div>
      ) : null}

      {section === "emails" ? (
        <div className="space-y-2">
          <Back onClick={() => setSection("hub")} title="E-Mails" />
          <SearchBox value={query} onChange={setQuery} placeholder="ابحث باسم الفريق أو الإيميل..." />
          {EMAILS.filter((item) => !q || matchesQuery(`${item.name} ${item.email} ${item.description}`, q)).map((item) => (
            <article key={item.email} className="orn-rich-card rounded-[24px] bg-white p-4 border border-[var(--color-border)] shadow-sm">
              <p className="font-black">{item.name}</p>
              <p className="text-xs text-[var(--color-text-secondary)]">{item.description}</p>
              <p className="mt-1 break-all text-sm text-[var(--color-primary-700)]">{item.email}</p>
              <div className="mt-3 flex gap-2">
                <a href={`mailto:${item.email}`} className="rounded-full bg-[var(--color-primary-50)] px-3 py-2 text-xs font-extrabold text-[var(--color-primary-700)]">
                  إيميل
                </a>
                <button type="button" className="rounded-full bg-[var(--color-surface-cream)] px-3 py-2 text-xs font-extrabold" onClick={() => copyText(item.email, toast, "📋 الإيميل اتنسخ")}>
                  نسخ
                </button>
              </div>
            </article>
          ))}
        </div>
      ) : null}

      {section === "tahweesha" ? (
        <div className="space-y-3">
          <Back onClick={() => setSection("hub")} title="تحويشة" />
          <article className="orn-rich-card rounded-[24px] border border-white bg-white p-4 shadow-sm">
            <h2 className="mb-1 text-lg font-black tracking-tight text-[var(--color-primary-700)]">تحويشة:</h2>
            <p className="text-sm leading-7">
              برنامج <span className="font-black text-[var(--color-primary-700)]">مكافئات</span> لعملات الكارت <span className="font-black text-[var(--color-primary-700)]">مع كل معاملة</span> على الخط وصلاحيتها 3 شهور من تاريخ الإضافة وتستبدلها من خلال تطبيق <span className="font-black text-[var(--color-primary-700)]">Max it</span>
            </p>
          </article>
          <article className="orn-rich-card overflow-hidden rounded-[24px] border border-white bg-white p-4 shadow-sm">
            <PlanBand title="تحويشة" big="7 طرق" />
            <h2 className="mb-2 text-lg font-black tracking-tight">طرق الحصول على تحويشة</h2>
            <ol className="divide-y divide-[var(--color-border)] text-sm">
              {TAHWEESHA_WAYS.map((way, i) => (
                <li key={way} className="flex items-start gap-3 py-2.5">
                  <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[var(--color-primary-50)] text-xs font-black tabular-nums text-[var(--color-primary-700)]">{i + 1}</span>
                  <span className="font-bold leading-7">{way}</span>
                </li>
              ))}
            </ol>
          </article>
          <article className="orn-rich-card rounded-[24px] border border-white bg-white p-4 shadow-sm">
            <h2 className="mb-2 text-lg font-black tracking-tight">التحويشة بكام؟</h2>
            <p className="rounded-2xl bg-[var(--color-primary-50)] px-3 py-2 text-center text-sm font-black text-[#b84700]">1 جنيه = واحد تحويشة لحد 3 تحويشة</p>
            <div className="mt-2 grid grid-cols-2 gap-2">
              <div className="rounded-2xl border border-[var(--color-border)] p-3 text-center">
                <p className="text-sm font-black">فري ماكس 80</p>
                <p className="mt-1 text-sm font-black text-[var(--color-primary-700)]">= 240 تحويشة</p>
              </div>
              <div className="rounded-2xl border border-[var(--color-border)] p-3 text-center">
                <p className="text-sm font-black">كارت الكبير 44</p>
                <p className="mt-1 text-sm font-black text-[var(--color-primary-700)]">= 132 تحويشة</p>
              </div>
            </div>
          </article>
          <article className="orn-rich-card rounded-[24px] border border-white bg-white p-4 shadow-sm">
            <h2 className="mb-2 text-lg font-black tracking-tight">الهدايا</h2>
            <p className="text-sm font-black text-[var(--color-primary-700)]">Telco</p>
            <ul className="mb-3 mt-1 space-y-1 text-sm font-bold leading-7">
              <li>• ميجابايت</li>
              <li>• دقائق لكل الشبكات</li>
              <li>• وحدات</li>
            </ul>
            <p className="-mt-2 mb-3 text-[11px] text-[var(--color-text-secondary)]">*صلاحية يوم</p>
            <p className="text-sm font-black text-[var(--color-primary-700)]">Non-Telco</p>
            <ul className="mt-1 space-y-1 text-sm font-bold leading-7">
              <li>• كاش باك على المحفظة لحد <span className="text-[var(--color-primary-700)]">500</span> جنيه</li>
              <li>• استبدال نقاط تحويشة بقسيمة شراء من Amazon</li>
            </ul>
          </article>
          <article className="orn-rich-card rounded-[24px] bg-gradient-to-br from-[var(--color-primary-500)] to-[var(--color-primary-600)] p-4 text-center text-white shadow-sm">
            <p className="text-base font-black">اشحن وادخل على تحويشة</p>
            <p className="mt-2 text-sm font-bold">واستبدل العملات بهدايا</p>
            <p className="mt-2 text-sm font-bold">من خلال</p>
            <p className="mt-1 text-xl font-black">Max it</p>
          </article>
        </div>
      ) : null}

      {section === "capsule" ? (
        <div className="space-y-2">
          <Back onClick={() => setSection("hub")} title="الكبسولة" />
          {CAPSULE.map((item) => (
            <div key={item.title} className="orn-rich-card rounded-[22px] border border-white bg-white p-4 shadow-sm">
              <p className="text-sm font-black text-[var(--color-text-primary)]">{item.title}</p>
              <p className="mt-1 text-sm leading-7 text-[var(--color-text-secondary)]">{item.body}</p>
            </div>
          ))}
        </div>
      ) : null}

      {section === "docs" ? (
        <div className="space-y-2">
          <Back onClick={() => setSection("hub")} title="أهم المستندات" />
          {DOCS.map((item) => (
            <a key={item.title} href={item.url} target="_blank" rel="noreferrer" className="block rounded-[24px] bg-white p-4 border border-[var(--color-border)] shadow-sm">
              <p className="font-black">{item.title}</p>
              <p className="mt-1 text-sm leading-7 text-[var(--color-text-secondary)]">{item.description}</p>
              <p className="mt-2 text-xs font-extrabold text-[var(--color-primary-700)]">فتح الملف</p>
            </a>
          ))}
        </div>
      ) : null}

      {section === "notes" ? (
        <div className="space-y-3">
          <Back onClick={() => setSection("hub")} title="ملاحظاتي" />
          <p className="text-sm leading-7 text-[var(--color-text-secondary)]">مرجع شخصي بتضيفه بنفسك. مش هيخترع سياسات رسمية عن الشركة.</p>
          <PrimaryButton
            type="button"
            onClick={() => {
              setEditing(null);
              setTitle("");
              setContent("");
              setNoteOpen(true);
            }}
          >
            إضافة ملاحظة
          </PrimaryButton>
          {loadingNotes ? <ListSkeleton label="بيحمّل ملاحظاتك..." rows={3} /> : null}
          {!loadingNotes && notesError ? (
            <div className="space-y-2">
              <Banner tone="error">❌ {notesError}</Banner>
              <SecondaryButton type="button" onClick={() => void loadNotes()}>إعادة تحميل الملاحظات</SecondaryButton>
            </div>
          ) : null}
          {!loadingNotes && !notesError && articles.length === 0 ? <EmptyState title="مفيش ملاحظات" text="ضيف مرجع أو ملاحظة شغل من عندك." /> : null}
          {articles.map((article) => (
            <article key={article.id} className="orn-rich-card rounded-[24px] bg-white p-4 border border-[var(--color-border)] shadow-sm">
              <h2 className="text-base font-black">{article.title}</h2>
              <p className="mt-2 whitespace-pre-wrap text-sm leading-7 text-[var(--color-text-secondary)]">{article.content}</p>
              <div className="mt-3 flex gap-2">
                <SecondaryButton
                  type="button"
                  onClick={() => {
                    setEditing(article);
                    setTitle(article.title);
                    setContent(article.content);
                    setNoteOpen(true);
                  }}
                >
                  تعديل
                </SecondaryButton>
                <button type="button" className="min-h-12 rounded-full px-4 font-bold text-red-600" onClick={() => setConfirmId(article.id)}>
                  حذف
                </button>
              </div>
            </article>
          ))}
        </div>
      ) : null}


      <Modal open={noteOpen} title={editing ? "تعديل ملاحظة" : "ملاحظة جديدة"} onClose={() => setNoteOpen(false)}>
        <form className="space-y-4" onSubmit={saveNote}>
          <Field label="العنوان">
            <input className={inputClass} value={title} onChange={(e) => setTitle(e.target.value)} required />
          </Field>
          <Field label="المحتوى">
            <textarea className={`${inputClass} min-h-40 py-3`} value={content} onChange={(e) => setContent(e.target.value)} required />
          </Field>
          <PrimaryButton type="submit" disabled={pending}>
            {pending ? "بيحفظ..." : "حفظ"}
          </PrimaryButton>
        </form>
      </Modal>

      <Modal open={Boolean(confirmId)} title="حذف الملاحظة؟" onClose={() => setConfirmId(null)}>
        <p className="text-sm leading-7 text-[var(--color-text-secondary)]">الحذف نهائي بعد نجاح السيرفر فقط.</p>
        <div className="mt-4 flex gap-2">
          <SecondaryButton type="button" onClick={() => setConfirmId(null)}>
            إلغاء
          </SecondaryButton>
          <button type="button" disabled={pending} onClick={() => void deleteNote()} className="min-h-12 rounded-full bg-red-600 px-4 font-bold text-white">
            تأكيد الحذف
          </button>
        </div>
      </Modal>
    </div>
    </NavCtx.Provider>
  );
}


/* Knowledge center responsive polish */
