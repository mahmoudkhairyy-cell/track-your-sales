"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { EmptyState, Field, PrimaryButton, SecondaryButton, inputClass, useToast } from "@/components/ui";
import { matchesQuery } from "@/lib/search";
import {
  DSL_QUICK_FILTERS,
  DSL_SR_NOTE_LABELS,
  DSL_TECH_SRS,
  buildDslSrNote,
} from "@/data/dsl-technical";

// مرجع سريع لشكاوى الـ DSL الفنية: الموظف بيدور بكلام العميل، بيلاقي الكود،
// وبينسخ سطور الـ SR Note على طول. الصفحة مستقلة عن باقي الشاشات ومبتلمسش أي حاجة تانية.
export default function DslTechnicalPage() {
  const toast = useToast();
  const [query, setQuery] = useState("");
  const [complaint, setComplaint] = useState("");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");

  const note = buildDslSrNote({ complaint, name, phone });

  const results = useMemo(() => {
    const text = query.trim();
    if (!text) return DSL_TECH_SRS;
    return DSL_TECH_SRS.filter((item) =>
      matchesQuery(
        `${item.code} ${item.area} ${item.titleAr} ${item.when} ${item.keywords.join(" ")}`,
        text,
      ),
    );
  }, [query]);

  async function copy(value: string, done: string) {
    try {
      await navigator.clipboard.writeText(value);
      toast.push("success", done);
    } catch {
      toast.push("error", "ماقدرناش ننسخ. علّم على النص وانسخه بإيدك.");
    }
  }

  return (
    <div className="tys-page mx-auto max-w-3xl space-y-4" dir="rtl">
      <div className="flex items-center justify-between gap-3">
        <Link
          href="/wiki"
          prefetch={false}
          className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-[#f0dfd2] bg-white px-3.5 text-sm font-bold text-[#514238] shadow-[0_2px_8px_rgba(115,58,20,0.04)]"
        >
          <span aria-hidden="true">→</span> المرجع
        </Link>
        <span className="rounded-full bg-[#fff0e2] px-3 py-1.5 text-xs font-black text-[#bd4b0a]">DSL بس</span>
      </div>

      <header className="rounded-[28px] border border-white bg-white p-4 shadow-[0_1px_2px_rgba(43,20,0,.04)] sm:p-5">
        <h1 className="text-2xl font-black tracking-tight text-[var(--color-text-primary)] sm:text-3xl">
          DSL Technical SRs
        </h1>
        <p className="mt-2 text-sm leading-7 text-[var(--color-text-secondary)]">
          العميل جه الفرع بشكوى فنية على خط الـ DSL؟ افتح SR بالكود اللي يطابق الشكوى، واكتب في الـ SR Note السطور
          التلاتة اللي تحت.
        </p>
        <p className="mt-1 text-[11px] leading-6 text-[var(--color-text-secondary)]">
          من El-Mogaz — 9 ديسمبر 2026 · للخطوط الأرضية DSL بس
        </p>
      </header>

      <section className="space-y-3 rounded-[24px] border border-[var(--color-border)] bg-white p-4 shadow-sm">
        <Field label="العميل بيشتكي من إيه؟" hint="اكتب بكلام العميل: فاصل، بيقطع، بطيء، صوت، فايبر…">
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            className={inputClass}
            placeholder="مثال: النت بيقطع كل شوية"
            inputMode="search"
          />
        </Field>
        <div className="-mx-1 overflow-x-auto px-1 pb-1">
          <div className="flex w-max gap-2">
            {DSL_QUICK_FILTERS.map((filter) => {
              const active = query.trim() === filter.query;
              return (
                <button
                  key={filter.label}
                  type="button"
                  onClick={() => setQuery(active ? "" : filter.query)}
                  aria-pressed={active}
                  className={`shrink-0 rounded-full border px-3.5 py-2 text-xs font-extrabold transition ${
                    active
                      ? "border-[#df6b1b] bg-[#e96f1d] !text-white shadow-sm"
                      : "border-[var(--color-border)] bg-white text-[#70513c] hover:border-[#e7b58f]"
                  }`}
                >
                  {filter.label}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      <section className="space-y-3 rounded-[24px] border border-[var(--color-border)] bg-white p-4 shadow-sm">
        <div>
          <p className="font-black text-[var(--color-text-primary)]">سطور الـ SR Note</p>
          <p className="mt-1 text-xs leading-6 text-[var(--color-text-secondary)]">
            املاها مرة واحدة، وبعدين «انسخ الـ SR Note» جنب أي كود بينسخها كلها. البيانات دي بتفضل على جهازك بس.
          </p>
        </div>
        <Field label={`أولاً: ${DSL_SR_NOTE_LABELS[0]}`}>
          <input
            value={complaint}
            onChange={(event) => setComplaint(event.target.value)}
            className={inputClass}
            placeholder="النت بيقطع ويرجع كل شوية من امبارح"
          />
        </Field>
        <Field label={`ثانياً: ${DSL_SR_NOTE_LABELS[1]}`}>
          <input
            value={name}
            onChange={(event) => setName(event.target.value)}
            className={inputClass}
            placeholder="اسم العميل زي البطاقة"
          />
        </Field>
        <Field label={`ثالثاً: ${DSL_SR_NOTE_LABELS[2]}`}>
          <input
            value={phone}
            onChange={(event) => setPhone(event.target.value)}
            className={inputClass}
            placeholder="01xxxxxxxxx"
            inputMode="tel"
          />
        </Field>
        <SecondaryButton type="button" onClick={() => copy(note, "اتنسخت سطور الـ SR Note.")} className="w-full">
          انسخ السطور التلاتة
        </SecondaryButton>
      </section>

      <div className="flex items-center justify-between gap-3 px-1">
        <p className="text-sm font-black text-[var(--color-text-primary)]">
          الأكواد <span className="text-[var(--color-text-secondary)]">({results.length} من {DSL_TECH_SRS.length})</span>
        </p>
        {query.trim() ? (
          <button type="button" onClick={() => setQuery("")} className="text-xs font-extrabold text-[#bd4b0a]">
            شيل البحث
          </button>
        ) : null}
      </div>

      {results.length === 0 ? (
        <EmptyState
          title="مفيش كود مطابق"
          text="جرّب كلمة تانية من كلام العميل: فاصل، بيقطع، بطيء، صوت، فايبر، زيارة. ولو الشكوى مش واضحة، اسأل العميل يوصفها أكتر."
        />
      ) : (
        <div className="space-y-2.5">
          {results.map((item) => (
            <article
              key={item.code}
              className="rounded-[24px] border border-[var(--color-border)] bg-white p-4 shadow-sm"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-2xl font-black tabular-nums tracking-tight text-[#bd4b0a]">{item.code}</p>
                  <p className="mt-0.5 font-extrabold text-[var(--color-text-primary)]">{item.titleAr}</p>
                  <p className="text-[11px] font-bold text-[var(--color-text-secondary)]">{item.area}</p>
                </div>
                <SecondaryButton
                  type="button"
                  onClick={() => copy(item.code, `اتنسخ الكود ${item.code}.`)}
                  className="shrink-0 px-3 text-sm"
                >
                  انسخ الكود
                </SecondaryButton>
              </div>
              <p className="mt-2 text-sm leading-7 text-[var(--color-text-secondary)]">{item.when}</p>
              <PrimaryButton
                type="button"
                onClick={() => copy(note, `اتنسخ الـ SR Note لكود ${item.code}.`)}
                className="mt-3 min-h-11 w-full text-sm"
              >
                انسخ الـ SR Note
              </PrimaryButton>
            </article>
          ))}
        </div>
      )}

      <p className="px-1 pb-2 text-[11px] leading-6 text-[var(--color-text-secondary)]">
        شكاوى الموبايل والفاتورة ليها أكواد تانية — استخدم «مرجع الـ SR» من مركز المعرفة.
      </p>
    </div>
  );
}
