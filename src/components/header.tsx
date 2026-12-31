import Link from "next/link";

const LINKS = [
  { href: "/rulings", label: "Rulings" },
  { href: "/mine", label: "Yours" },
];

export function Header() {
  return (
    <header className="flex items-center justify-between gap-3 px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-2 sm:px-8">
      <Link href="/" className="loud text-xl whitespace-nowrap sm:text-2xl">
        Settle It
      </Link>
      <nav className="flex items-center gap-0.5 text-sm font-semibold sm:gap-3 sm:text-base">
        {LINKS.map(({ href, label }) => (
          <Link key={href} href={href} className="rounded-full px-2 py-3 hover:underline">
            {label}
          </Link>
        ))}
        <Link href="/new" className="btn min-h-10 px-4 whitespace-nowrap">
          Start one
        </Link>
      </nav>
    </header>
  );
}
