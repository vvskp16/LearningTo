import { FirstVisit } from "@/components/home/FirstVisit";
import { SkillTreeHome } from "@/components/tree/SkillTreeHome";

/**
 * Home: the island planet of every skill, with what to do today beside it.
 * The place on the map lives in `?at=`, so links into a skill or concept land here.
 */
export default function Home() {
  return (
    <div className="tree-shell">
      <FirstVisit />
      <SkillTreeHome />
    </div>
  );
}
