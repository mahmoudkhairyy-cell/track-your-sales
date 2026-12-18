// إجابات محلية من قاعدة المعرفة من غير أي نداء لـ Gemini.
// الهدف: لما التطبيق يتنشر لـ ~1000 موظف، أغلب الأسئلة المتكررة (أسعار، مزايا، أكواد معروفة، قواعد KPI)
// تتجاوب فورًا من جداول القاعدة نفسها. الدقة أهم من التغطية: لو مش متأكد بيرجع null والسؤال يروح للموديل.
// كل رقم في الإجابة بيتقرا من القاعدة وقت التشغيل (مش مكتوب هنا)، إلا أكواد SR الثابتة في قسم 0 من القاعدة،
// واختبار scripts/test-assistant-local.ts بيتأكد إنها لسه موجودة في القاعدة.

export function norm(text: string): string {
  return text
    .toLowerCase()
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[ً-ْٰـ]/g, "")
    .replace(/[أإآ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ة/g, "ه")
    .replace(/چ/g, "ج")
    .replace(/پ/g, "ب")
    .replace(/ڤ/g, "ف")
    .replace(/[^ء-غف-ي0-9a-z]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

type Table = { section: string; title: string; header: string[]; rows: string[][] };

let parsedFor = "";
let parsed: { tables: Table[]; lines: { text: string; section: string }[] } | null = null;

function parseKB(kb: string) {
  if (parsed && parsedFor === kb) return parsed;
  const tables: Table[] = [];
  const lines: { text: string; section: string }[] = [];
  let section = "";
  let title = "";
  let cur: Table | null = null;
  for (const raw of kb.split("\n")) {
    const line = raw.trim();
    if (line.startsWith("## ")) {
      section = line.replace(/^##\s*/, "");
      title = section;
    } else if (line.startsWith("### ")) {
      title = line.replace(/^###\s*/, "");
    }
    if (line.startsWith("|")) {
      if (/^\|[\s:|-]+\|$/.test(line)) continue;
      const cells = line.split("|").slice(1, -1).map((c) => c.trim());
      if (!cur) {
        cur = { section, title, header: cells, rows: [] };
        tables.push(cur);
      } else {
        cur.rows.push(cells);
      }
    } else {
      cur = null;
      lines.push({ text: line, section });
    }
  }
  parsedFor = kb;
  parsed = { tables, lines };
  return parsed;
}

function clean(s: string): string {
  return s.replace(/\*\*/g, "").replace(/`/g, "").trim();
}

function dash(v: string): string {
  return v === "—" || v === "-" || v === "" ? "مش متاح" : v;
}

function src(table: Table): string {
  return table.section;
}

const FREEMAX_NUMS = ["52", "80", "115", "175", "230", "345"];

function freemaxAnswer(kb: string, q: string): string | null {
  // سؤال قسيمة كازيون برقم باقة واضح يدخل حتى لو مفيش كلمة «فري ماكس» في السؤال (مثال: «كازيون 230»).
  const kzWithPlan = /كازيون|kazyon|kazion/.test(q) && (q.match(/\d{2,3}/g) ?? []).some((n) => FREEMAX_NUMS.includes(n));
  if (!/(فري ?ماكس|فري ?مكس|فريماكس|freemax|free ?max|fr ?max|fremax|freemx)/.test(q) && !kzWithPlan) return null;
  if (/بتتحسب|بيتحسب|يتحسب|بتحسب|احتساب|gas|(^| )ga( |$)/.test(q)) return null;
  const { tables } = parseKB(kb);
  const t = tables.find((x) => x.header[0] === "الباقة" && x.header[1]?.includes("إجمالي سعر الخط"));
  if (!t) return null;
  const nums = (q.match(/\d{2,3}/g) ?? []).filter((n) => FREEMAX_NUMS.includes(n));
  const uniq = [...new Set(nums)];
  const kz = tables.find((x) => x.header[0] === "الباقة" && x.header[1]?.includes("قسيمة الشراء من تطبيق"));
  const pts = tables.find((x) => x.header[0] === "الباقة" && x.header[1] === "النقاط الجديدة");
  const wantsKz = /كازيون|kazyon|قسيمه/.test(q);
  const wantsSpotify = /سبوتيفاي|spotify/.test(q);
  const wantsPoints = /نقاط|نقطه|points/.test(q);
  const wantsUnits = /وحد[هات]|ميجا|ميجات|جيجا/.test(q);
  const wantsActivation = /تفعيل/.test(q) && !/تجديد/.test(q);
  const wantsRenewal = /تجديد|شحن|renew/.test(q);
  const wantsCompare = /الفرق|قارن|مقارنه|بين|vs|ولا/.test(q);

  if (uniq.length === 0) {
    // أسئلة عامة عن النظام كله: اسعار / ايه باقات فري ماكس / ارخص / اغلى
    if (wantsKz || wantsSpotify || wantsPoints || wantsUnits || wantsActivation || wantsRenewal) return null;
    const all = t.rows.map((r) => r[0] + ": " + r[1]);
    if (/اغلي|اعلي|اكبر/.test(q)) {
      const r = t.rows[t.rows.length - 1];
      return [`أغلى باقة: ${r[0]}`, `إجمالي سعر الخط بالباقة: ${r[1]}`, `قيمة الشحن للتجديد: ${r[4]}`, src(t)].join("\n");
    }
    if (/ارخص|اقل|اصغر/.test(q)) {
      const r = t.rows[0];
      return [`أرخص باقة: ${r[0]}`, `إجمالي سعر الخط بالباقة: ${r[1]}`, `قيمة الشحن للتجديد: ${r[4]}`, src(t)].join("\n");
    }
    if (/باقات|اسعار|انواع|ايه هي|اي باقات|كل/.test(q) && /(باقات|اسعار|انواع)/.test(q)) {
      return ["باقات فري ماكس (إجمالي سعر الخط):", ...all, src(t)].join("\n");
    }
    return null;
  }
  const rowOf = (n: string) => t.rows.find((r) => r[0].endsWith(" " + n));
  const rows = uniq.map(rowOf);
  if (rows.some((r) => !r)) return null;

  const describe = (r: string[]): string[] => {
    const kzRow = kz?.rows.find((x) => x[0] === r[0]);
    const out: string[] = [];
    if (wantsKz) {
      if (kzRow) {
        out.push(`قسيمة كازيون من تطبيق Max It: ${kzRow[1]}`);
        out.push(`قسيمة كازيون عند استخدام كود #02#: ${kzRow[2]}`);
      } else out.push("مفيش قسيمة كازيون للباقة دي");
      out.push(`خصم كازيون (من جدول الأسعار): ${dash(r[7])}`);
    } else if (wantsSpotify) {
      out.push(`Spotify: ${dash(r[8])}`);
    } else if (wantsPoints) {
      const p = pts?.rows.find((x) => x[0].replace(/\s+/g, "").toLowerCase() === r[0].replace("فري ماكس", "FREEmax").replace(/\s+/g, "").toLowerCase());
      if (!p) return [];
      out.push(`نقاط الباقة (الجدول الجديد): ${p[1]}`);
    } else if (wantsUnits) {
      out.push(`وحدات الباقة: ${r[5]}`, `فيسبوك/واتساب: ${r[6]}`);
    } else if (wantsActivation) {
      out.push(`سعر تفعيل الخط غير شامل الضريبة: ${r[2]}`, `سعر تفعيل الخط شامل الضريبة: ${r[3]}`);
    } else if (wantsRenewal) {
      out.push(`قيمة الشحن لتجديد الباقة بعد الضريبة: ${r[4]}`);
    } else {
      out.push(`إجمالي سعر الخط بالباقة: ${r[1]}`, `قيمة الشحن لتجديد الباقة بعد الضريبة: ${r[4]}`, `وحدات الباقة: ${r[5]}`);
      if (wantsCompare && uniq.length > 1) out.push(`كازيون: ${dash(r[7])} | Spotify: ${dash(r[8])}`);
    }
    return out;
  };
  const parts: string[] = [];
  for (const r of rows as string[][]) {
    const d = describe(r);
    if (d.length === 0) return null;
    parts.push([r[0], ...d].join("\n"));
  }
  parts.push(wantsPoints ? "قسم 8. مؤشرات الأداء — النقاط الإضافية" : wantsKz ? "قسم 1. عرض قسيمة كازيون ماركت مع فري ماكس" : src(t));
  return parts.join("\n\n");
}

const PREMIER_TIERS: [RegExp, string][] = [
  [/(^| )و?(lite|لايت)( |$)/, "Premier Lite"],
  [/(^| )و?(plus|بلس|بلص)( |$)/, "Premier Plus"],
  [/(^| )و?(select|سيلكت)( |$)/, "Premier Select"],
  [/(^| )و?(ultra|الترا)( |$)/, "Premier Ultra"],
  [/(^| )(platinum|بلاتينيوم|بلاتنيوم|بلاتينم)( |$)/, "Premier Platinum"],
];
const PREMIER_ATTRS: [RegExp, string[]][] = [
  [/تجوال|roaming/, ["باقات إنترنت تجوال", "دقائق اتصال واستقبال أثناء التجوال"]],
  [/دولي/, ["دقائق دولية"]],
  [/اميال|مصر للطيران|egyptair/, ["أميال مصر للطيران"]],
  [/youtube|يوتيوب/, ["YouTube Premium"]],
  [/amazon|prime|سبوتيفاي|spotify|امازون/, ["Amazon Prime + Spotify"]],
  [/(^| )tod( |$)|(^| )تود( |$)/, ["TOD"]],
  [/تقسيط|taqseet/, ["التقسيط (Orange Taqseet)"]],
  [/gourmet|جورميه/, ["Gourmet Food Stores"]],
  [/وايرلس|wireless|home/, ["Postpaid Home Wireless"]],
  [/dsl|خصم النت/, ["خصم DSL"]],
  [/family|فاميلي|افراد|فرد/, ["Family Sharing"]],
  [/رسايل|رسائل|sms/, ["رسائل لكل الشبكات"]],
  [/دقايق|دقائق|مكالمات/, ["دقائق لكل الشبكات"]],
  [/جيجا|انترنت|(^| )نت( |$)|داتا/, ["موبايل إنترنت"]],
  [/اشتراك|سعر|بكام|بكم|اسعار|تكلفه/, ["الاشتراك الشهري"]],
];

function premierAnswer(kb: string, q: string): string | null {
  const hasWord = /بريمير|premier|بريميير|برمير|بريمر|برميير/.test(q);
  const tiersFound = PREMIER_TIERS.filter(([re]) => re.test(q)).map(([, n]) => n);
  const strongTier = /(^| )(ultra|الترا|select|سيلكت|platinum|بلاتينيوم|بلاتنيوم)( |$)/.test(q);
  if (!hasWord && !strongTier) return null;
  if (!hasWord && /فري ?ماكس/.test(q)) return null;
  const { tables } = parseKB(kb);
  const t = tables.find((x) => x.header[0] === "الميزة" && x.header[1] === "Premier Lite");
  if (!t) return null;
  let attrs: string[] = [];
  for (const [re, rowNames] of PREMIER_ATTRS) {
    if (re.test(q)) {
      attrs = rowNames;
      break;
    }
  }
  // مقارنة لازم تطلع بمستويين على الأقل، غير كده الموديل يجاوب (منع إجابة ناقصة)
  // «بريمير بلس ولا الترا» من غير طلب مقارنة صريح = سؤال رأي، يروح للموديل.
  if (/ ولا /.test(q) && !/الفرق|قارن|مقارنه|(^| )vs( |$)|بين/.test(q)) return null;
  if (/الفرق|قارن|مقارنه|(^| )vs( |$)| ولا /.test(q) && tiersFound.length < 2) return null;
  // «أغلى / أرخص باقة بريمير» من غير مستوى محدد: صف الاشتراك في جدول المقارنة.
  const priceRow = t.rows.find((r) => /الاشتراك/.test(r[0]));
  if (priceRow && tiersFound.length === 0) {
    if (/اغلي|اعلي|اكبر/.test(q)) return `أغلى باقة بريمير: ${t.header[t.header.length - 1]} — ${priceRow[priceRow.length - 1]}`;
    if (/ارخص|اقل|اصغر/.test(q)) return `أرخص باقة بريمير: ${t.header[1]} — ${priceRow[1]}`;
  }
  const tiers = tiersFound.length ? tiersFound : [];
  // «بريمير» لوحدها من غير مستوى ولا خاصية = سؤال عام، نسيبه للموديل
  if (tiers.length === 0 && attrs.length === 0) return null;
  if (/مزايا جديده|wtour|london|sixt|الجونه/.test(q)) return null;
  const useTiers = tiers.length ? tiers : t.header.slice(1);
  const out: string[] = [];
  for (const tier of useTiers) {
    const col = t.header.indexOf(tier);
    if (col < 0) return null;
    if (attrs.length === 0) {
      out.push(tier, ...t.rows.map((r) => `${r[0]}: ${dash(r[col])}`));
    } else {
      for (const a of attrs) {
        const row = t.rows.find((r) => r[0] === a);
        if (!row) return null;
        out.push(`${tier} — ${row[0]}: ${dash(row[col])}`);
      }
    }
  }
  out.push(src(t));
  return out.join("\n");
}

function tahweeshaAnswer(kb: string, q: string): string | null {
  if (!/تحويشه|تحويشا|تحويش|tahweesha|ta7weesha|tahwesha|ta7wesha|كاش ?باك|cash ?back/.test(q)) return null;
  const { tables } = parseKB(kb);
  const t = tables.find((x) => x.header[0] === "تحويشة" && x.header[1] === "كاش باك");
  if (!t) return null;
  if (/صلاحي/.test(q)) {
    const line = parseKB(kb).lines.find((l) => l.text.includes("صلاحية التحويشة"));
    return line ? clean(line.text).replace(/^-\s*/, "") + "\n" + line.section : null;
  }
  // مبلغ الكاش باك بيتحسب على التحويشة بس؛ «الكارت كاش باك 1500» مش تحويشة.
  if (!/تحويشه|تحويشا|تحويش|tahweesha|ta7weesha|tahwesha|ta7wesha/.test(q)) return null;
  if (!/كاش ?باك|cash ?back|بكام|كام|يساوي|بتساوي|بتجيب|بتطلع|بتعمل|بتدي|=|(^| )kam( |$)/.test(q)) return null;
  const qn = q.replace(/ta7weesha|ta7wesha/g, "tahweesha");
  const n = (qn.match(/\d[\d,]*/g) ?? []).map((x) => x.replace(/,/g, ""));
  for (const v of n) {
    const row = t.rows.find((r) => r[0].replace(/[^0-9]/g, "") === v);
    if (row) return [`${v} تحويشة = ${row[1]} كاش باك`, "جدول الكاش باك — قسم 3. تحويشة"].join("\n");
  }
  // رقم مش شريحة بالظبط: رجّع الشريحة اللي بيقع فيها (أول «بحد أقصى» أكبر منه أو يساويه).
  for (const v of n) {
    const num = parseInt(v, 10);
    if (!Number.isFinite(num)) continue;
    const tier = t.rows.find((r) => num <= parseInt(r[0].replace(/[^0-9]/g, ""), 10));
    if (tier) return [`${v} تحويشة بتقع في شريحة «${clean(tier[0])}» = ${tier[1]} كاش باك`, "جدول الكاش باك — قسم 3. تحويشة"].join("\n");
  }
  return null;
}

function routerAnswer(kb: string, q: string): string | null {
  if (!/راوتر|router|h168n|td w9960|w9960|h188a|dn8245v|tp ?link|tplink|تي بي لينك/.test(q)) return null;
  const { tables } = parseKB(kb);
  const t = tables.find((x) => x.header[1] === "الموديل" && x.header[2]?.includes("السعر شامل الضريبة"));
  if (!t) return null;
  let rows: string[][] = [];
  const models: [RegExp, string][] = [
    [/h168n/, "ZTE ZX H168N"],
    [/w9960|tp ?link|tplink|تي بي لينك/, "TP-Link TD-W9960"],
    [/h188a/, "ZTE VDSL H188A"],
    [/dn8245v|huawei|هواوي/, "HUAWEI-VDSL DN8245V"],
  ];
  const hit = models.filter(([re]) => re.test(q.replace(/td w9960/, "w9960")));
  if (hit.length) rows = t.rows.filter((r) => hit.some(([, m]) => r[1] === m));
  else if (/\b30\b|تلاتين/.test(q) || /(^| )30( |$)/.test(q)) rows = t.rows.filter((r) => r[0].includes("30"));
  else if (/(^| )(70|100|اعلي|اكتر|اكبر)( |$)/.test(q)) rows = t.rows.filter((r) => r[0].includes("70"));
  else return null;
  if (rows.length === 0) return null;
  const out = rows.map((r) => `${r[1]}: ${r[2]} (قبل الضريبة ${r[3]}) — التقسيط: ${r[4]}`);
  out.push("أسعار الراوترات الجديدة — قسم 5");
  return out.join("\n");
}

// أسعار باقات Home DSL من جدول قسم 5: رقم الباقة (150/1175/2350...) = صف واحد،
// رقم السرعة (30/70/100/200/500 ميجا) = كل باقات السرعة دي. أي نية تانية (شكوى، إلغاء، راوتر) = للموديل.
const DSL_SPEEDS = ["30", "70", "100", "200", "500"];

function dslAnswer(kb: string, q: string): string | null {
  if (!/(dsl|adsl|دي ?اس ?ال|نت ارضي|نت منزلي|انترنت ارضي|انترنت منزلي|الانترنت المنزلي|الانترنت الارضي|النت الارضي|النت المنزلي)/.test(q)) return null;
  if (/(راوتر|router|موديل|wincash|وين كاش)/.test(q)) return null;
  if (/(الغاء|الغي|يلغي|انهاء|فسخ|غرامه|رسوم|جديد|تعاقد|تغيير|نقل|ريلوكيشن|مش شغال|بايظ|مشكله|بطيء|بطيئ|واقف|فصل|مقطوع|شكوي|شكوى|اعتراض|ترقيه|ترقي|نقاط|نقطه|خصم|قسيمه|بونص|وزن|اوزان|نسبه|مؤشر|kpi|تارجت|target)/.test(q)) return null;
  if (!/(بكام|بكم|سعر|اسعار|price|اشتراك|تكلفه|قيمه|(^| )كام( |$))/.test(q)) return null;
  const { tables } = parseKB(kb);
  const t = tables.find((x) => /^Home DSL /.test(x.rows[0]?.[0] ?? "") && x.header[1]?.includes("السرعة"));
  if (!t) return null;
  const rows = t.rows.filter((r) => /^Home DSL \d{3,4}$/.test(r[0] ?? ""));
  if (rows.length === 0) return null;
  const nums: string[] = q.match(/\d{2,4}/g) ?? [];
  const speed = nums.find((n) => DSL_SPEEDS.includes(n));
  // «ميجا» في السؤال معناها سؤال سرعة: لو مفيش سرعة معروفة نسيبه للموديل، حتى لو الرقم بيطابق رقم باقة
  if (/ميجا/.test(q) && !speed) return null;
  const one = rows.find((r) => nums.includes(r[0].replace("Home DSL ", "")));
  if (one) {
    return [`باقة ${one[0]}`, `السرعة: ${one[1]}`, `السعة الشهرية: ${one[2]}`, `السعر الشهري: ${one[3]}`, t.section].join("\n");
  }
  // رقم في السؤال مش باقة معروفة ولا سرعة معروفة = السؤال مش واضح، نسيبه للموديل
  if (nums.length > 0 && !speed) return null;
  const list = speed ? rows.filter((r) => (r[1] ?? "").startsWith(speed + " ")) : rows;
  if (list.length === 0) return null;
  const out = speed ? [`باقات Home DSL بسرعة ${speed} ميجا:`] : [`باقات Home DSL الحالية (${rows.length} باقة):`];
  for (const r of list) out.push(`- ${r[0]} — ${r[1]} — ${r[2]} — ${r[3]}`);
  out.push(t.section);
  return out.join("\n");
}

// منتجات أسعارها مش موجودة في القاعدة (زي GO وSuper Max وHome Wireless): بدل ما السؤال يروح للموديل
// وريحه يخمّن، بنقول بصراحة إن السعر مش في الملفات. لو القاعدة بقى فيها جدول أسعار للمنتج، الدالة بترجع null
// والسؤال يكمل طريقه العادي، فالإجابة دي بتتشال لوحدها أول ما شيتات الأسعار توصل.
const NO_PRICE_PRODUCTS: [RegExp, string][] = [
  [/(^| )(go|جى ?او|جي ?او)( |$)/, "GO"],
  [/(super ?max|سوبر ?ماكس)/, "Super Max"],
  [/(home ?wireless|هوم ?وايرلس|وايرلس منزلي)/, "Home Wireless"],
];

function missingPriceAnswer(kb: string, q: string): string | null {
  const hit = NO_PRICE_PRODUCTS.find(([re]) => re.test(q));
  if (!hit) return null;
  if (!/(بكام|بكم|سعر|اسعار|price|(^| )كام( |$)|اشتراك)/.test(q)) return null;
  const { tables, lines } = parseKB(kb);
  const hasPrices = tables.some((t) => t.header.some((h) => /سعر/.test(h)) && t.rows.some((r) => hit[0].test(r.join(" "))));
  if (hasPrices) return null;
  // الملحوظة نفسها هي الحارس: لو اتشالت (يعني الأسعار وصلت) الدالة بترجع null والسؤال يكمل طريقه
  const note = lines.find((l) => l.text.includes("لسه مستنيين شيتات"));
  if (!note) return null;
  return `مش لاقي أسعار ${hit[1]} في الملفات (لسه مستنيين شيتات الأسعار).`;
}

function blockAnswer(kb: string, q: string): string | null {
  if (!/(بلوك|ايقاف|موقوف|محفظه|block|suspend|فوري|فوري)/.test(q)) return null;
  const { tables } = parseKB(kb);
  const t = tables.find((x) => x.header[0] === "سبب الإيقاف");
  if (!t) return null;
  const rules: [RegExp, (r: string[]) => boolean][] = [
    [/ntra|تنظيم الاتصالات/, (r) => r[0].includes("NTRA")],
    [/aml|غسل/, (r) => r[0].includes("AML")],
    [/(^| )(risk|رسك|مخاطر)( |$)/, (r) => r[0].includes("Risk")],
    [/cbe rules|cbe/, (r) => r[0].includes("CBE Rules")],
    [/credit trx|credit/, (r) => r[0].includes("Credit TRX")],
    [/compliance|توجيه/, (r) => r[0].includes("Compliance")],
    [/(^| )nbe( |$)|بيانات (غير )?(مكتمله|ناقصه)/, (r) => r[0].includes("(NBE)") && !r[0].includes("Credit")],
  ];
  const matched = rules.filter(([re]) => re.test(q));
  if (matched.length === 0) return null;
  let rows = t.rows;
  for (const [, f] of matched) rows = rows.filter(f);
  // Credit TRX: لو ذكر البنك المركزي/NBE = الصف الأول، وإلا العادي
  if (matched.some(([re]) => re.test("credit"))) {
    const nbe = /nbe|بنك مركزي|البنك المركزي/.test(q);
    rows = t.rows.filter((r) => r[0].includes("Credit TRX") && (nbe ? r[0].includes("بطلب") : r[0].includes("عادي")));
  }
  if (rows.length !== 1) return null;
  return `${rows[0][0]}\n${rows[0][1]}\nجدول حالات إيقاف محفظة أورنچ كاش — قسم 4`;
}

function taqseetAnswer(kb: string, q: string): string | null {
  if (!/تقسيط|taqseet|ائتمان|ايجل|eagle|فوايد|فوائد/.test(q)) return null;
  const { lines } = parseKB(kb);
  const ln = (needle: string) => lines.find((l) => l.text.includes(needle));
  const eagle = q.match(/(?:eagle|ايجل)\s*(\d{3,4})/);
  if (eagle) {
    const l = ln(`Eagle ${eagle[1]} =`);
    return l ? clean(l.text).replace(/^-\s*/, "") + "\n(الحد بعد الزيادة — الخدمة متاحة بعد 6 شهور من عمر الخط)\n" + l.section : null;
  }
  if (/بريمير|premier|ogold/.test(q) && /حد|لحد|ائتمان|اقصي/.test(q)) {
    const l = ln("عملاء PREMIER وOgold");
    return l ? "عملاء PREMIER وOgold: " + clean(l.text).split(":").slice(1).join(":").trim() + "\n" + l.section : null;
  }
  // سؤال عام عن حد التقسيط من غير مستوى محدد: صف التقسيط في جدول مقارنة PREMIER.
  if (/حد|لحد|اقصي|كام/.test(q) && !/بريمير|premier|ogold|eagle|ايجل|لمين|لمن|ليه|ازاي|امتي/.test(q)) {
    const t = parseKB(kb).tables.find((x) => x.rows.some((r) => /التقسيط/.test(r[0])));
    const row = t?.rows.find((r) => /التقسيط/.test(r[0]));
    if (t && row) return [`حد التقسيط (Orange Taqseet): ${clean(row[1])}`, src(t)].join("\n");
  }
  if (/بنك|بنوك|شركاء|partner|فوايد|فوائد|بدون/.test(q)) {
    const l = ln("شركاء التقسيط بدون فوائد");
    return l ? clean(l.text).replace(/^-\s*/, "") + "\n" + l.section : null;
  }
  return null;
}

function specialAnswer(kb: string, q: string): string | null {
  const { lines } = parseKB(kb);
  if (/شهداء/.test(q)) {
    const l = lines.find((x) => x.text.includes("أسر الشهداء"));
    return l ? clean(l.text).replace(/^-\s*/, "") + "\n" + l.section : null;
  }
  if (/همم|احتياج/.test(q)) {
    const l = lines.find((x) => x.text.includes("ذوو الهمم"));
    return l ? clean(l.text).replace(/^-\s*/, "") + "\n" + l.section : null;
  }
  return null;
}

// قاعدة: لو السؤال طابق الـ regex، نجيب أول سطر في القاعدة فيه النص المرجعي (anchor) ونعرضه زي ما هو.
// الأسطر بتتقرا من القاعدة، فأي تحديث في القاعدة بيظهر لوحده.
const FACT_RULES: { re: RegExp; anchor: string; note?: string }[] = [
  { re: /(اقل|تحت|ناقص) من 80|80 ?%|بدون صرف|حد ادني للصرف|الحد الادني للصرف/, anchor: "تحقيق إجمالي أقل من 80%" },
  { re: /(كل )?نقطه بكام|(النقطه|نقطه) (واحده )?(بكام|تساوي)|جنيه بنقطه|(كام|بكام).*جنيه.*(النقطه|نقطه)|(النقطه|نقطه).*(بكام جنيه|بجنيه)/, anchor: "10 جنيه = نقطة واحدة" },
  { re: /(3g|تري جي).*(4g|فور جي)|(تغيير|تحويل) (الشريحه|شريحه)/, anchor: "تغيير شريحة 3G إلى 4G" },
  { re: /(فري ?ماكس|freemax) (40|اربعين).*(اقل|وقل)|(40 جنيه|اربعين).*(وقل|واقل|ينفع)/, anchor: "فري ماكس 40 جنيه وأقل" },
  { re: /csat|رضا العملاء/, anchor: "**CSAT:**" },
  { re: /mnp.*(بدون|من غير) (شحن|مستند)|mnp.*(غير مؤهل|مستند)|mnp بدون/, anchor: "MNP غير مؤهل" },
  { re: /(alo|الو) .*(ga|gas|جي اي)|(alo|الو).*(20 جنيه|بيتحسب|بتتحسب|يتحسب)/, anchor: "ALO لا يُحتسب" },
  { re: /(king|كينج)/, anchor: "باقات King" },
  { re: /claw ?back|كلو باك/, anchor: "Claw back" },
  { re: /(esim|اي سيم).*(نقاط|نقطه)|نقاط.*(esim|اي سيم)/, anchor: "تغيير شريحة 3G إلى 4G" },
  { re: /(postpaid|بوست ?بيد|بوستبيد).*(100|تحقيق|خصم)|5 ?% من اجمالي ال kpi/, anchor: "عدم تحقيق 100% من Postpaid KPI" },
  { re: /زياره ntra|مخالفه.*ntra|ntra.*(مخالفه|جوده)/, anchor: "عند تسجيل مخالفة في زيارة NTRA" },
  { re: /(instashop|انستاشوب|انستا شوب)/, anchor: "خصم 100 جنيه على InstaShop" },
  { re: /(activ|اكتيف|mini town|ميني تاون)/, anchor: "خصم 25%** من Activ" },
  { re: /بلاك فرايداي|black friday/, anchor: "افتح محفظة أورنچ كاش واكسب 10,000 وحدة" },
  { re: /back to school|باك تو سكول/, anchor: "**Back to School:**" },
  { re: /(صلاحيه|مده) (الحجز|حجز الخط).*اونلاين|حجز.*اونلاين.*(صلاحيه|مده)|72 ساعه/, anchor: "صلاحية الحجز 72 ساعة" },
  { re: /(كام|عدد).*خط.*(احجز|حجز|اونلاين)|حجز.*اونلاين.*(كام|عدد)/, anchor: "العميل يحجز عبر تطبيق ماي أورنج حتى 10 خطوط" },
  { re: /(white sim|وايت سيم).*(wincash|وين كاش|مقال)|wincash.*white sim/, anchor: "White SIM رقم 958236" },
  { re: /(esim|اي سيم).*(wincash|وين كاش|مقال)|wincash.*esim/, anchor: "eSIM رقم 957365" },
  { re: /(تعليمي|education|educational).*(wincash|وين كاش|مقال|سعر|بكام)|(wincash|وين كاش).*تعليمي/, anchor: "المقال رقم 711094" },
  { re: /(استماره|نموذج|فورم).*(تفويض|cp)|تفويض cp|cp delegation/, anchor: "SR 10669" },
  { re: /(حافز|max ?it|ماكس ?ات).*(sr|كود|حافز|تنزيل)|تنزيل.*max ?it/, anchor: "SR 60619" },
  { re: /(دايلات|dials?) b2b|b2b.*(غير محدثه|non)/, anchor: "SR 11991 / 11992 / 11993" },
  { re: /(غرامه|رسوم) (الغاء|الالغاء) (ال)?(adsl|dsl|ادسل|دي اس ال|النت|الانترنت|خط ارضي|الخط الارضي)|الغاء (ال)?(adsl|dsl|الخط الارضي|خط ارضي).*(غرامه|رسوم|حسب|حاسبه|كام)|(غرامه|رسوم).*(الخط الارضي|خط ارضي).*(كام|قد ايه)/, anchor: "غرامة الإلغاء المبكر = 227" },
  { re: /(ضريبه الجدول|ضريبه جدول)/, anchor: "ضريبة الجدول 8%" },
  // نسبة الضريبة اللي بتتحسب على غرامة إلغاء الفاتورة = نفس ضريبة الجدول.
  { re: /(ضريبه|ضريبة).*(الغاء|الغي).*(فاتور)/, anchor: "ضريبة الجدول 8%" },
  { re: /(sdf|رسوم التنميه)/, anchor: "رسوم التنمية (SDF)" },
  { re: /(نقاط|نقطه).*adsl|adsl.*(نقاط|نقطه)/, anchor: "نقاط ADSL" },
  { re: /(نقاط|نقطه).*(premier|بريمير).*(فوق|زياده|اضافيه)|30 نقطه/, anchor: "30 نقطة إضافية" },
  { re: /(وزن|نسبه|اوزان)\s+(ال)?(gas|ga|خطوط)|وزن.*(الخطوط)/, anchor: "الخطوط GAs (مع كل خط جديد" },
];

function factRuleAnswer(kb: string, q: string): string | null {
  const { lines } = parseKB(kb);
  for (const rule of FACT_RULES) {
    if (!rule.re.test(q)) continue;
    const l = lines.find((x) => x.text.includes(rule.anchor));
    if (l) return clean(l.text).replace(/^-\s*/, "") + "\n" + l.section;
    // الصفوف المكتوبة كجدول (مش سطور) بنلاقيها من الجداول
    const t = parseKB(kb).tables;
    for (const tb of t) {
      for (const r of tb.rows) {
        if (r.join(" | ").includes(rule.anchor)) return `${tb.header.join(" | ")}\n${r.join(" | ")}\n${tb.section}`;
      }
    }
  }
  return null;
}

// KPI: وزن مؤشر للموظف/المدير من جدول الأوزان
function kpiWeightAnswer(kb: string, q: string): string | null {
  if (!/(وزن|نسبه|اوزان|بكام|كام)/.test(q) || !/(kpi|مؤشر|اوزان|الموظف|المدير|الجوده|quality|نقاط|points|منتجيه|انتاجيه|الانتاجيه|productivity|محافظ|adsl|home|kyc|انترنت|منزلي|(^| )gas?( |$))/i.test(q)) return null;
  // سؤال سعر باقة DSL محددة (فيه رقم الباقة) مش سؤال عن وزن مؤشر — بيترد عليه من جدول أسعار DSL.
  if (/dsl\s*\d{3,4}/.test(q)) return null;
  // سؤال سعر/اشتراك عن باقة أو منتج مش سؤال أوزان، حتى لو فيه كلمة زي «منزلي» أو «home»
  if (/(بكام|بكم|سعر|اسعار|price)/.test(q) && /(باقه|باقات|go|wireless|super|premier|فري ?ماكس|dsl|adsl)/.test(q)) return null;
  const { tables } = parseKB(kb);
  const t = tables.find((x) => x.header[0] === "المؤشر" && x.header[1] === "الموظف");
  if (!t) return null;
  // سؤال عام عن الأوزان (مش مؤشر معين): نعرض جدول الأوزان كله من القاعدة
  if (/(اوزان|الاوزان|وزن كل|كل مؤشر|كل الاوزان)/.test(q) && !/(فاتور|مبيعات|عمول|تحقيق)/.test(q)) {
    const out = ["أوزان المؤشرات — الموظف / المدير"];
    for (const r of t.rows) out.push(`${r[0]}: ${r[1]} / ${r[2]}`);
    out.push("أوزان مؤشرات الموظف ومدير الفرع — قسم 8");
    return out.join("\n");
  }
  const keys: [RegExp, RegExp][] = [
    [/(الجوده|quality|kyc)/, /KYC/],
    [/(^| )gas?( |$)|الخطوط|خطوط/, /GAs/],
    [/(نقاط|points)/, /النقاط/],
    [/(منتجيه|انتاجيه|productivity)/, /الإنتاجية/],
    [/(محافظ|wallet)/, /محافظ أورنچ كاش/],
    [/(adsl|home|منزلي|انترنت)/, /الإنترنت المنزلي/],
    [/(product mix|بريمير)/, /Product Mix/],
  ];
  const k = keys.find(([re]) => re.test(q));
  if (!k) return null;
  const row = t.rows.find((r) => k[1].test(r[0]));
  if (!row) return null;
  const who = /المدير|مدير/.test(q) ? 2 : 1;
  const both = !/(الموظف|المدير|مدير)/.test(q);
  return both
    ? `${row[0]}\nالموظف: ${row[1]} — المدير: ${row[2]}\nأوزان مؤشرات الموظف ومدير الفرع — قسم 8`
    : `${row[0]}\n${who === 1 ? "الموظف" : "المدير"}: ${row[who]}\nأوزان مؤشرات الموظف ومدير الفرع — قسم 8`;
}

type Fixed = { re: RegExp; answer: string; guard?: RegExp; /** true = مصدرها إجراءات الفرع (مرجع الـSR المهم) مش القاعدة، فحارس الـDRIFT بيتخطى أكوادها */
  branch?: boolean };

// بيانات الردود الثابتة (أكواد/إجراءات) مش متخزنة في الريبو (الريبو public).
// بتتجمّع وقت التشغيل من تخزين خاص: scripts/local-rules.json محليًا أو ASSISTANT_RULES_URL/قسم local-rules في قاعدة المعرفة على Vercel.
export type FixedRule = { re: string; guard?: string; branch?: boolean; answer: string };

export function compileFixedRules(rules: FixedRule[]): Fixed[] {
  if (!Array.isArray(rules)) return [];
  return rules
    .filter((r) => r && typeof r.re === "string" && typeof r.answer === "string")
    .map((r): Fixed | null => {
      try {
        const out: Fixed = { re: new RegExp(r.re), answer: r.answer };
        if (r.guard) out.guard = new RegExp(r.guard);
        if (r.branch === true) out.branch = true;
        return out;
      } catch {
        return null;
      }
    })
    .filter((r): r is Fixed => r !== null);
}

const OUT_OF_SCOPE =
  /(فودافون|vodafone|اتصالات|etisalat|(^| )we( |$)|المصري للاتصالات|اكتب لي|اكتبلي|ترجم|قصيده|شعر|نكته|طقس|ماتش|كوره|اخبار|اسعار الدولار|الذهب|برمج|python|javascript)/;

function codeLookup(kb: string, q: string): string | null {
  const m = q.match(/^(?:ايه |what is )?(?:هو |هي )?(?:(?:ال)?كود |code |kood |kod )?(?:sr|اس ار)?\s*(\d{4,5})(?: ده| دا| ايه| ده ايه| دا ايه| بيعمل ايه| يعني ايه| بيستخدم في ايه| معناه ايه| ya3ni eh| ya3ny eh| bta3 eh| bt3 eh| ya3ni| betek| bta3)*$/);
  if (!m || !/((?:ال)?كود|كوده|كودها|code|kood|kod|sr|اس ار)/.test(q)) return null;
  const code = m[1];
  const { tables } = parseKB(kb);
  for (const tb of tables) {
    for (const r of tb.rows) {
      if (new RegExp(`(^|[^0-9])${code}([^0-9]|$)`).test(r[0]) && tb.header.length === 2) return `${r[0]}\n${r[1]}\n${tb.section}`;
    }
  }
  // كود مش في الجداول القصيرة: ندوّر في جداول الأكواد الكاملة (كود | النوع | المنطقة | الوصف).
  // الكود اللي ليه أكتر من معنى بنعرض صفوفه كلها (حد أقصى 4)، وأكتر من كده = غامض ويروح للموديل.
  const rows: string[][] = [];
  let section = "";
  for (const tb of tables) {
    if (tb.header[0] !== "الكود" || tb.header.length < 4) continue;
    for (const r of tb.rows) {
      if ((r[0] ?? "").trim() !== code) continue;
      if (!section) section = tb.section;
      rows.push(r);
    }
  }
  if (rows.length === 0 || rows.length > 4) return null;
  const lines = rows.map((r) => `${r[1]} — ${r[2]}${r[3] ? ": " + clean(r[3]).slice(0, 160) : ""}`);
  const uniq = [...new Set(lines)];
  return [`SR ${code}`, ...uniq, section].join("\n");
}

// بحث عن كود SR من وصف الطلب (قسم 16 من القاعدة): بنطابق كلمات السؤال مع عمود «المنطقة» في جداول الأكواد.
// شرط الثقة (مهم جدًا): كل كلمات المنطقة لازم تكون موجودة في السؤال (من غير الكلمات العامة)، والمنطقة
// الأكثر تحديدًا لازم تكون لكود واحد بس. لو أكتر من كود بنفس الدرجة أو المنطقة مش محددة = null والموديل يجاوب.
const SR_INTENT = /(^| )((?:ال)?كود|كوده|كودها|كودي|اكواد|code|kood|kod|sr|اس ار)( |$)/;
const SR_STOP = new Set([
  "to","for","the","of","in","and","or","a","an","by","with","from","on","at","is","are","be","any","not",
  "customer","cs","asking","asked","case","used","use","when","want","wants","his","her","their","it","this",
  "that","its","incase","can","cant","if","also","only","which","sent","via","should","created","automated","team","new",
]);
// كلمات عربي/فرانكو بتتحول لكلمات القاعدة الإنجليزية اللي في عمود المنطقة.
const SR_TERMS: [RegExp, string[]][] = [
  [/فاتور/, ["bill", "invoice"]],
  [/دوره|سايكل/, ["cycle"]],
  [/رصيد/, ["balance"]],
  [/استرداد|استرجاع|ارجاع/, ["refund"]],
  [/تامين/, ["deposit"]],
  [/تجوال|رومنج/, ["roaming"]],
  [/دولي|دوليه/, ["international"]],
  [/مكالمات|مكالمه|اتصال|دقايق|دقائق/, ["call"]],
  [/رسايل|رسائل/, ["sms"]],
  [/داتا|انترنت|(^| )النت( |$)|رسوم البيانات|بيانات الانترنت/, ["data"]],
  [/تجديد/, ["renewal"]],
  [/تغيير|تحويل|احول|أحول|هحول|يحول|حول/, ["change"]],
  // «دورة الفاتورة ل 15» أو «ل 1» = طلب تغيير دورة الفاتورة، مش سؤال عام عن الدورة.
  [/دوره.*فاتور.*(^| )(1|15)( |$)|فاتور.*دوره.*(^| )(1|15)( |$)/, ["change"]],
  [/ايقاف|بلوك|حظر/, ["block", "suspend"]],
  [/فك|رفع/, ["release"]],
  [/الغاء|فسخ|انهاء/, ["cancel", "termination"]],
  [/شريحه/, ["sim"]],
  [/باقه|نظام/, ["tariff"]],
  [/ضريبه|ضرايب/, ["vat", "taxes"]],
  [/تقسيط|اقساط/, ["installment"]],
  [/شكوي|شكوى|شكوه/, ["complaint", "dispute"]],
  [/فاكس/, ["fax"]],
  [/بريد صوتي/, ["voice", "mail"]],
  [/كول تون|نغمه/, ["call", "tone"]],
  [/ايميل|ايمل/, ["mail"]],
  [/اعتراض/, ["dispute"]],
  [/سداد|مسدد|مدفوع/, ["paid", "payment"]],
  [/خط|ارضي/, ["line"]],
  [/مقفول|قفل/, ["hold"]],
  [/مفقود|فقد|ضاع/, ["lost"]],
  [/رسوم|مصاريف/, ["charge"]],
  [/محلي|محليه|داخلي/, ["local"]],
  [/شبكه/, ["network"]],
  [/فاتوره الكترونيه/, ["e-bill"]],
];

function srWords(s: string): string[] {
  return norm(s)
    .split(" ")
    .filter(Boolean)
    .map((w) => w.replace(/^(\d+)(st|nd|rd|th)$/, "$1"))
    .map((w) => (w.length > 3 && w.endsWith("s") && !w.endsWith("ss") ? w.slice(0, -1) : w))
    .filter((w) => !SR_STOP.has(w));
}

function srQueryTokens(q: string): Set<string> {
  const out = new Set<string>();
  for (const w of norm(q).split(" ")) if (/^[a-z0-9]+$/.test(w)) out.add(w);
  for (const [re, add] of SR_TERMS) if (re.test(q)) for (const a of add) out.add(a);
  for (const w of [...out]) if (w.length > 3 && w.endsWith("s") && !w.endsWith("ss")) out.add(w.slice(0, -1));
  return out;
}

function srLookup(kb: string, q: string): string | null {
  if (!SR_INTENT.test(q)) return null;
  if (/\d{4,5}/.test(q)) return null; // كود صريح في السؤال = codeLookup بيتعامل معاه
  const qt = srQueryTokens(q);
  const { tables } = parseKB(kb);
  const byRegion = new Map<string, { region: string; type: string; desc: string; section: string; size: number; codes: Set<string> }>();
  for (const t of tables) {
    if (t.header[0] !== "الكود" || t.header.length < 4) continue;
    for (const r of t.rows) {
      if (!/^\d{3,5}$/.test(r[0])) continue;
      const words = srWords(r[2] ?? "");
      if (words.length < 2) continue; // منطقة بكلمة واحدة عامة أوي، مش كفاية للثقة
      if (!words.every((w) => qt.has(w))) continue;
      const key = norm(r[2] ?? "");
      const hit = byRegion.get(key) ?? { region: r[2], type: r[1], desc: r[3] ?? "", section: t.title, size: words.length, codes: new Set<string>() };
      hit.codes.add(r[0]);
      if (!hit.desc && r[3]) hit.desc = r[3];
      byRegion.set(key, hit);
    }
  }
  const cands = [...byRegion.values()].sort((a, b) => b.size - a.size);
  if (cands.length === 0) return null;
  const top = cands[0];
  if (cands.length > 1 && cands[1].size === top.size) return null; // تعادل = غامض
  if (top.codes.size !== 1) return null; // نفس المنطقة لأكتر من كود = غامض
  // سؤال فيه نية شكوى/اعتراض لازم يطابق منطقة شكوى، مش كود معلومات عامة
  if (/اعتراض|شكوي|شكوى|شكوه|مشكله|بيشتكي|dispute|complaint/.test(q) && !/dispute|complaint|problem/i.test(top.region)) return null;
  const code = [...top.codes][0];
  const detail = clean(top.desc).slice(0, 160);
  return [`SR ${code}`, `${top.type} — ${top.region}${detail ? ": " + detail : ""}`, top.section].join("\n");
}

// قسم 15 (مصفوفة الشكاوى): لكل نوع شكوى أكواد SR والفريق والرد الجاهز. القواعد دي بتحدد نوع الشكوى من كلام
// الموظف، والإجابة نفسها بتتقرا من صف المصفوفة في القاعدة (مش مكتوبة هنا). لو الصف مش موجود = null والموديل يجاوب.
const MATRIX_RULES: { all: RegExp[]; anchor: string; not?: RegExp }[] = [
  // إلغاء الخط بسبب معروف: أكواد فريق الـSave من صفوف Termination (بتتقرا من صف المصفوفة نفسه)
  {
    all: [/(الغاء|الغي|يلغي|هيسيب|هيسب|هسيب|يسيب|سايب|فسخ|انهاء|يفصل)/, /(الخط|خط|رقم|اشتراك)/, /(عرض المنافس|منافس|competitor|عرض تاني|عرض شركه تانيه|شركه تانيه)/],
    anchor: "50201",
  },
  {
    all: [/(الغاء|الغي|يلغي|هيسيب|هيسب|هسيب|يسيب|سايب|فسخ|انهاء|يفصل)/, /(الخط|خط|رقم|اشتراك)/, /(سبب شخصي|اسباب شخصيه|ظروف شخصيه|مسافر|هيسافر|مش محتاج|مش بيستخدم)/],
    anchor: "50801",
  },
  {
    all: [/(الغاء|الغي|يلغي|هيسيب|هيسب|هسيب|يسيب|سايب|فسخ|انهاء|يفصل)/, /(الخط|خط|رقم|اشتراك)/, /(بسبب الشبكه|الشبكه وحشه|ضعف الشبكه|الشبكه سيئه|التغطيه وحشه)/],
    anchor: "50701",
  },
  {
    all: [/(الغاء|الغي|يلغي|هيسيب|هيسب|هسيب|يسيب|سايب|فسخ|انهاء|يفصل)/, /(الخط|خط|رقم|اشتراك)/, /(بسبب التجوال|التجوال|المكالمات الدوليه|الدولي)/],
    anchor: "50401",
  },
  {
    all: [/(الغاء|الغي|يلغي|هيسيب|هيسب|هسيب|يسيب|سايب|فسخ|انهاء|يفصل)/, /(الخط|خط|رقم|اشتراك)/, /(تاخير التفعيل|تأخير التفعيل|لسه متفعلش|متفعلش|الخط لسه مش شغال|(التفعيل|تفعيل).*(اتاخر|اتأخر|متأخر|لسه))/],
    anchor: "50501",
  },
  {
    all: [/(الغاء|الغي|يلغي|هيسيب|هيسب|هسيب|يسيب|سايب|فسخ|انهاء|يفصل)/, /(الخط|خط|رقم|اشتراك)/, /(سوء المعامله|خدمه العملاء|الشكوى اللي عملتها)/],
    anchor: "Customer service complaint",
  },
  // فواتير: خصم غلط، خصم مباشر، ودفع مش مسجل
  {
    all: [/(شكوي|شكوى|شكاوي|بيشتكي|يشتكي|اشتكي|اعتراض)/, /(فاتور|bill|invoice)/, /(خصم|رسوم|مبالغ|اتحاسب)/, /(غلط|زياده|مش مظبوط)/],
    anchor: "30210",
  },
  {
    all: [/(ال)?خصم (ال)?مباشر|direct debit/, /(شكوي|شكوى|شكاوي|بيشتكي|يشتكي|اشتكي|شاكي|شاكى|مش|لسه)/],
    anchor: "30216",
  },
  {
    all: [/(فوري|fawry|دفع|سدد)/, /(مش ظاهر|مش مسجل|مش نزل|لسه مظهرش|مش بيتسجل|متسجلش)/],
    anchor: "Customer paid through HCC",
  },
  {
    all: [/(شكوي|شكوى|شكاوي|بيشتكي|يشتكي|اشتكي|مشكله|اعتراض)/, /(الشبكه|شبكه|تغطيه|انقطاع|سيجنال|no signal)/],
    anchor: "Bad Quality indoor",
    not: /(البيت|المنزل|راوتر|router|واي ?فاي|wifi|dsl|adsl|نت ارضي|انترنت ارضي|هوم)/,
  },
  {
    all: [/(شكوي|شكوى|شكاوي|بيشتكي|يشتكي|اشتكي|شاكي|شاكى|بيشكي|بتشكي)/, /(تجوال|roaming)/],
    anchor: "Roaming complaints",
    not: /(رسوم|خصم|فاتور|charges|اتحاسب|متحاسب|اعتراض)/,
  },
  { all: [/(شكوي|شكوى|شكاوي|بيشتكي|يشتكي|اشتكي|شاكي|شاكى|بيشكي|بتشكي)/, /(ايفون|iphone)/], anchor: "iPhone complaints" },
  {
    all: [/(شكوي|شكوى|شكاوي|بيشتكي|يشتكي|اشتكي|شاكي|شاكى|بيشكي|بتشكي)/, /(فاتوره.*(الكتروني|اليكتروني)|ايبيل|e-bill|e bill)/],
    anchor: "E-bill complaint",
  },
  { all: [/(فويس ميل|بريد صوتي|voicemail|voice mail)/], anchor: "Reset voice mail password" },
  {
    all: [/(شكوي|شكوى|شكاوي|بيشتكي|يشتكي|اشتكي|شاكي|شاكى|بيشكي|بتشكي)/, /(فرع|موظف|كاشير|نقطه بيع|(^| )pos( |$))/],
    anchor: "Attitude problems from POS",
    not: /(^| )110( |$)/,
  },
  {
    all: [/(شكوي|شكوى|شكاوي|بيشتكي|يشتكي|اشتكي|شاكي|شاكى|بيشكي|بتشكي)/, /(^| )110( |$)/],
    anchor: "110 Complaint",
    not: /(فرع|موظف|كاشير|نقطه بيع)/,
  },
  {
    all: [
      /(شكوي|شكوى|شكاوي|بيشتكي|يشتكي|اشتكي|شاكي|شاكى|بيشكي|بتشكي)/,
      /(داتا|انترنت|بيانات|gprs|(^| )النت( |$)|مواقع|موقع|website)/,
      /(مش شغال|مش بيفتح|بطيء|بطيئه|واقف|فاصل|مقطوع|مش بيدخل|مش قادر يفتح)/,
    ],
    anchor: "30403 Cannot Access Website",
    not: /(البيت|المنزل|راوتر|router|واي ?فاي|wifi|dsl|adsl|نت ارضي|انترنت ارضي|هوم|home)/,
  },
  {
    all: [/(شكوي|شكوى|شكاوي|بيشتكي|يشتكي|اشتكي|شاكي|شاكى|بيشكي|بتشكي)/, /(داتا|انترنت|gprs|(^| )النت( |$))/, /(خصم|رسوم|اتحاسب|متحاسب)/],
    anchor: "30404 Charges Dispute",
    not: /(البيت|المنزل|راوتر|router|واي ?فاي|wifi|dsl|adsl|نت ارضي|انترنت ارضي|هوم|home)/,
  },
  {
    all: [
      /(مش قادر|مش عارف|مش بيعرف|مش بيقدر|بيفشل)/,
      /(مكالمه|يتصل|مكالمات)/,
      /(دولي|دوليه|international)/,
    ],
    anchor: "Cannot make international calls",
  },
  {
    all: [/(مش قادر|مش بيعرف|مش بيقدر|مش بتوصل|مش بتتبعت)/, /(رسايل|رسائل|sms)/],
    anchor: "Cannot send local /Int.SMS",
  },
  { all: [/(شكوي|شكوى|شكاوي|بيشتكي|يشتكي|اشتكي|شاكي|شاكى|بيشكي|بتشكي)/, /(ivr|الرد الصوتي|الرساله الصوتيه)/], anchor: "IVR Problem" },
];

function matrixAnswer(kb: string, q: string): string | null {
  const { tables } = parseKB(kb);
  const t = tables.find((x) => x.header[0] === "القسم (Subject)");
  if (!t) return null;
  for (const rule of MATRIX_RULES) {
    if (!rule.all.every((re) => re.test(q))) continue;
    if (rule.not && rule.not.test(q)) continue;
    const row = t.rows.find((r) => (r[1] ?? "").includes(rule.anchor) || (r[2] ?? "").includes(rule.anchor));
    if (!row) return null; // القاعدة اتغيرت، نسيبها للموديل
    const codes = clean(row[2] ?? "");
    if (!/\d{4,5}/.test(codes)) return null;
    const out = [`شكوى ${clean(row[0])} — ${clean(row[1]).slice(0, 130)}`, `أكواد SR: ${codes}`];
    if (row[4]) out.push(`الفريق المسؤول: ${clean(row[4])}${row[3] ? " | المنتج: " + clean(row[3]) : ""}`);
    const reply = clean(row[5] ?? "");
    if (reply && reply.length <= 200) out.push(`الرد الجاهز: ${reply}`);
    out.push("قسم 15. مصفوفة الشكاوى (Inbox Guide)");
    return out.join("\n");
  }
  return null;
}

export type LocalHit = { answer: string; kind: string };

export function localAnswer(kb: string, question: string, fixed: Fixed[] = []): LocalHit | null {
  const q = norm(question);
  if (!q) return null;
  const rawHasPhone = /\b01\d{9}\b|\b\d{14}\b/.test(question.replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660)));
  if (rawHasPhone) return null; // الموديل بيتعامل مع تنبيه البيانات الشخصية
  // سؤال رأي أو تقييم مش سؤال معلومات: يروح للموديل، لأن الجدول مش رد على «رايك إيه».
  if (/رايك|شايف|حاسس|في نظرك|من وجهه نظرك|تقييمك|تستاهل|يستاهل|يستحق|عاجبك|بيعجب|احسن من|افضل من/.test(q)) return null;
  if (OUT_OF_SCOPE.test(q) && !/اورنج|اورنج|اورنج|orange|خط|باقه|كاش|dsl|كود|sr|تارجت|target|حافز|مبيعات|عموله/.test(q)) {
    return { answer: "ده خارج نطاق المساعد", kind: "scope" };
  }
  // USSD مش موجود في القاعدة
  const ussd = question.match(/\*\d[\d*]*#|#\d+#?/);
  if (ussd && /كود|code|ussd|يعمل|بيعمل|ايه/.test(q) && !kb.includes(ussd[0])) {
    return { answer: "مش لاقي ده في الملفات", kind: "ussd-missing" };
  }
  for (const f of fixed) {
    if (f.re.test(q) && !(f.guard && f.guard.test(q))) return { answer: f.answer, kind: "fixed" };
  }
  const PROBLEM = /(^| )(احسن|افضل|انسب|اقترح|انصح|يناسب|مناسب|ازاي|ليه|اشرح|مش|مشكله|بايظ|معلق|الغاء|الغي|يلغي|يحول|تحويل|حول|ترقيه|ترقي|ينفع|اعمل|اتصرف|زعلان|شكوي|رفض|مرفوض|اتخصم|بيتخصم|مرتين|اتقفل|مجاتش|جاتش)( |$)/;
  const steps: [string, (kb: string, q: string) => string | null][] = [
    ["fact", factRuleAnswer],
    ["code", codeLookup],
    ["sr-lookup", srLookup],
    ["matrix", matrixAnswer],
    ["freemax", freemaxAnswer],
    ["premier", premierAnswer],
    ["tahweesha", tahweeshaAnswer],
    ["router", routerAnswer],
    ["dsl", dslAnswer],
    ["block", blockAnswer],
    ["taqseet", taqseetAnswer],
    ["special", specialAnswer],
    ["kpi-weight", kpiWeightAnswer],
    ["no-price", missingPriceAnswer],
  ];
  for (const [kind, fn] of steps) {
    if (PROBLEM.test(q) && ["freemax", "premier", "tahweesha", "router", "dsl", "taqseet", "special", "kpi-weight", "block", "no-price"].includes(kind)) continue;
    const a = fn(kb, q);
    if (a) return { answer: a, kind };
  }
  return null;
}
