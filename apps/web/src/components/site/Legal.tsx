import { Named } from "@/components/brand";
import { SiteFooter, SiteHeader } from "./chrome";

export function Legal({ title, updated, sections }: { title: string; updated: string; sections: { h: string; p: string[] }[] }) {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto max-w-[1440px] px-5 pb-24 pt-12 md:grid md:grid-cols-12 md:px-10 md:pt-20">
        <div className="md:col-span-4">
          <h1 className="text-[clamp(40px,9vw,48px)] font-semibold leading-[1] tracking-[-0.03em] md:text-[clamp(48px,4.4vw,72px)]">{title}</h1>
          <p className="mt-4 text-[15px]">Cập nhật {updated}</p>
        </div>
        <div className="mt-12 max-w-[68ch] md:col-span-7 md:col-start-6 md:mt-0">
          {sections.map((s) => (
            <section key={s.h} className="mb-10">
              <h2 className="text-[22px] font-semibold">{s.h}</h2>
              {s.p.map((p, i) => (
                <p key={i} className="mt-3 text-[17px] leading-[1.6]"><Named>{p}</Named></p>
              ))}
            </section>
          ))}
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
