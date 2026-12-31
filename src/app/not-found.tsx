import Link from "next/link";
import { Header } from "@/components/header";

export default function NotFound() {
  return (
    <>
      <Header />
      <main className="mx-auto max-w-xl px-4 py-20">
        <h1 className="loud text-5xl">No argument here</h1>
        <p className="mt-4 mb-6 text-lg">It was removed, or the link is wrong.</p>
        <Link href="/" className="btn">
          Settle something else
        </Link>
      </main>
    </>
  );
}
