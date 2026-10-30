import Link from "next/link";
import { Lin } from "@/components/Lin";

export default function NotFound() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-3 px-5 text-center">
      <Lin size={96} mood="curious" />
      <h1 className="text-2xl font-bold">Lin can&apos;t find that page</h1>
      <Link href="/" className="font-bold text-primary">Go to Linkly</Link>
    </main>
  );
}
