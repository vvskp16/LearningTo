import { AppHeader } from "@/components/app/AppHeader";
import { Workbench } from "@/components/learn/Workbench";

export default async function PracticePage({ params }: { params: Promise<{ conceptId: string }> }) {
  const { conceptId } = await params;
  return (
    <>
      <AppHeader skip={{ href: "#task-h", label: "Skip to the problem" }} />
      <Workbench conceptId={conceptId} />
    </>
  );
}
