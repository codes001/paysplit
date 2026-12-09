import Link from "next/link";
import type { ReactNode } from "react";

type Crumb = { href?: string; label: string };

/** Page title + breadcrumb row used on every app screen (Figma: "Split Rules / Dashboard / Split Rules"). */
export function PageHeader({ title, crumbs, actions }: { title: string; crumbs: Crumb[]; actions?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-start justify-between gap-4 md:mb-7">
      <div>
        <h1 className="text-2xl font-normal text-ink md:text-[28px] md:leading-9">{title}</h1>
        <nav aria-label="Breadcrumb" className="mt-1">
          <ol className="flex flex-wrap items-center gap-1.5 text-base">
            {crumbs.map((c, i) => (
              <li key={c.label} className="flex items-center gap-1.5">
                {i > 0 && (
                  <span className="text-gray-500" aria-hidden>
                    /
                  </span>
                )}
                {c.href ? (
                  <Link href={c.href} className="text-brand-700 hover:underline">
                    {c.label}
                  </Link>
                ) : (
                  <span aria-current="page" className="text-gray-600">
                    {c.label}
                  </span>
                )}
              </li>
            ))}
          </ol>
        </nav>
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

/** The large white rounded panel every app page sits in (design: 32px radius, hairline border). */
export function PagePanel({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={`rounded-[24px] border border-[#eeeeee] bg-white p-2 sm:p-[15px] md:rounded-[32px] xl:-mx-[14px] ${className ?? ""}`}>{children}</div>;
}
