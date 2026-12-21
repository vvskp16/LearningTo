import { AppHeader } from "@/components/app/AppHeader";
import { Coach } from "@/components/coach/Coach";

/** Learn: the conversation where problems, help and checks happen. `?concept=` starts on one concept. */
export default async function LearnPage({ searchParams }: { searchParams: Promise<{ concept?: string }> }) {
  const { concept } = await searchParams;
  return (
    <>
      <AppHeader current="learn" skip={{ href: "#coach-now", label: "Skip to where you are" }} />
      <Coach conceptId={concept ?? null} />
    </>
  );
}
