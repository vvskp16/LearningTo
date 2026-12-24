import { Workbench } from "@/components/learn/Workbench";

export default async function PracticePage({ params }: { params: Promise<{ conceptId: string }> }) {
  const { conceptId } = await params;
  return <Workbench conceptId={conceptId} />;
}
