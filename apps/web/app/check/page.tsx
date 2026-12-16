import { AppHeader } from "@/components/app/AppHeader";
import { CheckRun } from "@/components/learn/CheckRun";

export default async function CheckPage({ searchParams }: { searchParams: Promise<{ concept?: string }> }) {
  const { concept } = await searchParams;
  return (
    <>
      <AppHeader skip={{ href: "#task-h", label: "Skip to the check" }} />
      <CheckRun conceptId={concept ?? null} />
    </>
  );
}
