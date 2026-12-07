import { AppHeader } from "@/components/app/AppHeader";
import { Plot } from "@/components/orchard/Plot";

export default async function SkillPage({
  params,
  searchParams,
}: {
  params: Promise<{ skillId: string }>;
  searchParams: Promise<{ c?: string }>;
}) {
  const [{ skillId }, { c }] = await Promise.all([params, searchParams]);
  return (
    <>
      <AppHeader current="orchard" />
      <Plot skillId={skillId} initial={c ?? null} />
    </>
  );
}
