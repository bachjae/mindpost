import Link from "next/link";

export default function NotFound() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-3 px-5 text-center">
      <h1 className="text-2xl">That page isn&apos;t here</h1>
      <Link href="/" className="link ui mt-2 text-[0.875rem]">Go to Linkly</Link>
    </main>
  );
}
