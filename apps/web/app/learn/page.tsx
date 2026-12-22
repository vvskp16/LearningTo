import { Coach } from "@/components/coach/Coach";

/** Learn: the conversation where problems, help and checks happen. `?concept=` starts on one concept. */
export default async function LearnPage({ searchParams }: { searchParams: Promise<{ concept?: string }> }) {
  const { concept } = await searchParams;
  return <Coach conceptId={concept ?? null} />;
}
