import { CheckRun } from "@/components/learn/CheckRun";

export default async function CheckPage({ searchParams }: { searchParams: Promise<{ concept?: string; skill?: string }> }) {
  const { concept, skill } = await searchParams;
  return <CheckRun conceptId={concept ?? null} skillId={skill ?? null} />;
}
