// أكواد شكاوى الـ DSL الفنية (DSL Technical SRs) — من El-Mogaz بتاريخ 9 ديسمبر 2026.
// الصفحة دي مرجع سريع للموظف قدام العميل: الكود + إمتى تستخدمه + سطور الـ SR Note.
// الأكواد والأسماء الإنجليزية زي ما هي في الملف، والشرح بالعربي عشان الموظف يلاقيها بكلام العميل.

export type DslTechSr = {
  /** الكود المختصر زي ما هو في الملف */
  code: string;
  /** اسم الحالة زي ما هو مكتوب في الملف */
  area: string;
  /** الشرح بالعربي بكلام بسيط */
  titleAr: string;
  /** إمتى تختاره */
  when: string;
  /** كلمات البحث اللي الموظف ممكن يكتبها */
  keywords: string[];
};

export const DSL_TECH_SRS: DslTechSr[] = [
  {
    code: "39013",
    area: "Bad Line",
    titleAr: "الخط تالف",
    when: "الخط نفسه فيه عيب: كابل مقطوع أو تلف في الخط الأرضي، مش مشكلة في الباقة أو الراوتر.",
    keywords: ["تالف", "بايظ", "خط وحش", "كابل", "سلك", "bad line"],
  },
  {
    code: "39004",
    area: "Line Down",
    titleAr: "الخط واقع",
    when: "الخط فاصل خالص: مفيش نت ومفيش تليفون، الخدمة واقفة تمامًا.",
    keywords: ["واقع", "فاصل", "مقطوع", "مش شغال", "مفيش نت", "مفيش تليفون", "down", "line down"],
  },
  {
    code: "39007",
    area: "Line Unstable",
    titleAr: "الخط غير مستقر",
    when: "الخط شغال بس بيقطع: النت بيفصل ويرجع، التحميل بيقف، الاتصال مش ثابت.",
    keywords: ["بيقطع", "غير مستقر", "بيفصل", "تقطيع", "بيرجع", "unstable"],
  },
  {
    code: "39026",
    area: "FTTH Physical Problem",
    titleAr: "مشكلة فيزيائية في الفايبر",
    when: "عميل فايبر (FTTH) والكابل أو البوكس أو التوصيل نفسه فيه مشكلة فيزيائية.",
    keywords: ["فايبر", "ftth", "بوكس", "كابل فايبر", "توصيل"],
  },
  {
    code: "39006",
    area: "Voice Problem",
    titleAr: "مشكلة في الصوت",
    when: "المكالمات فيها مشكلة: صوت واطي، تشويش، أو مفيش صوت خالص والتليفون بيرن.",
    keywords: ["صوت", "تشويش", "واطي", "مكالمات", "مش سامع", "voice"],
  },
  {
    code: "39017",
    area: "Assign Visit",
    titleAr: "تعيين زيارة فني",
    when: "الحالة محتاجة فني يزور العميل، أو العميل طالب زيارة بعد ما اتأكدت من الشكوى.",
    keywords: ["زيارة", "فني", "ميعاد", "يجي البيت", "visit"],
  },
  {
    code: "39024",
    area: "Change Port To VDSL",
    titleAr: "تحويل البورت لـ VDSL",
    when: "العميل عايز سرعة أعلى والخط يتحمل: تحويل البورت من ADSL لـ VDSL.",
    keywords: ["تحويل", "vdsl", "ترقية", "سرعة أعلى", "بورت"],
  },
  {
    code: "40014",
    area: "Slow Download",
    titleAr: "التحميل بطيء",
    when: "النت شغال بس السرعة أقل من الباقة: تحميل بطيء أو تصفح تقيل من غير قطع.",
    keywords: ["بطيء", "بطئ", "بطيء جدا", "سرعة", "تحميل", "نت ضعيف", "slow"],
  },
];

/** السطور التلاتة اللي تتكتب في الـ SR Note مع كل كود. */
export const DSL_SR_NOTE_LABELS = ["تفاصيل الشكوى", "اسم العميل", "رقم التواصل مع العميل"] as const;

export type DslSrNoteParts = { complaint: string; name: string; phone: string };

/** بتبني نص الـ SR Note بالسطور التلاتة، وبتحط علامة واضحة لو خانة فاضية. */
export function buildDslSrNote(parts: DslSrNoteParts): string {
  const clean = (value: string) => value.replace(/\s+/g, " ").trim();
  const complaint = clean(parts.complaint) || "«اكتب تفاصيل الشكوى»";
  const name = clean(parts.name) || "«اسم العميل»";
  const phone = clean(parts.phone) || "«رقم التواصل مع العميل»";
  return [
    `أولاً: ${DSL_SR_NOTE_LABELS[0]}: ${complaint}`,
    `ثانياً: ${DSL_SR_NOTE_LABELS[1]}: ${name}`,
    `ثالثاً: ${DSL_SR_NOTE_LABELS[2]}: ${phone}`,
  ].join("\n");
}

/** أسرع شكاوى بتتكرر قدام الموظف — بتتحط كأزرار فوق البحث. */
export const DSL_QUICK_FILTERS: { label: string; query: string }[] = [
  { label: "الخط فاصل", query: "فاصل" },
  { label: "بيقطع", query: "بيقطع" },
  { label: "نت بطيء", query: "بطيء" },
  { label: "مشكلة صوت", query: "صوت" },
  { label: "فايبر", query: "فايبر" },
  { label: "زيارة فني", query: "زيارة" },
];
