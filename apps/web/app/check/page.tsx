import { AppHeader } from "@/components/app/AppHeader";
import { CheckRun } from "@/components/learn/CheckRun";

export default async function CheckPage({ searchParams }: { searchParams: Promise<{ concept?: string }> }) {
  const { concept } = await searchParams;
  return (
    <>
      <AppHeader current="today" />
      <CheckRun conceptId={concept ?? null} />
    </>
  );
}
