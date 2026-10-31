import { redirect } from "next/navigation";

/** The Sky became the Metro map; keep old links working. */
export default function SkyPage() {
  redirect("/metro");
}
