import Link from "next/link";
import { Lin } from "@/components/Lin";

export default function NotFound() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-3 px-5 text-center">
      <Lin size={110} mood="oops" />
      <h1 className="text-2xl">Lin can&apos;t find that page</h1>
      <Link href="/" className="btn-3d mt-2 inline-flex h-12 items-center rounded-2xl bg-primary px-5 font-black text-on-primary [--lip:var(--primary-lip)]">Go to Linkly</Link>
    </main>
  );
}
