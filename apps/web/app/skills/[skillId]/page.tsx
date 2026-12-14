import { AppHeader } from "@/components/app/AppHeader";
import { SkillBed } from "@/components/skill/SkillBed";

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
      <AppHeader current="today" />
      <SkillBed skillId={skillId} initial={c ?? null} />
    </>
  );
}
