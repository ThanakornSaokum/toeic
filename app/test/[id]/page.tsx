import Runner from "@/components/Runner";
import type { Mode, PartNo } from "@/lib/types";

export default async function TestPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ mode?: string; part?: string }>;
}) {
  const { id } = await params;
  const sp = await searchParams;
  const mode = (["full", "lc", "rc", "part"].includes(sp.mode ?? "") ? sp.mode : "full") as Mode;
  const part = sp.part ? (Number(sp.part) as PartNo) : undefined;
  return <Runner testId={Number(id)} mode={mode} part={part} />;
}
