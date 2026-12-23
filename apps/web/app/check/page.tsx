import { CheckRun } from "@/components/learn/CheckRun";

export default async function CheckPage({ searchParams }: { searchParams: Promise<{ concept?: string; skill?: string; run?: string }> }) {
  const { concept, skill, run } = await searchParams;
  return <CheckRun conceptId={concept ?? null} skillId={skill ?? null} runId={run ?? null} />;
}
