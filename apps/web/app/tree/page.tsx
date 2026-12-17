import { AppHeader } from "@/components/app/AppHeader";
import { SkillTreeHome } from "@/components/tree/SkillTreeHome";
import "../tree.css";
import "@/components/planet/planet.css";

export const metadata = { title: "Skill tree · LearningTo" };

/** The skill tree: every skill in the catalog as a map and a list. Its place lives in `?at=`. */
export default function TreePage() {
  return (
    <div className="tree-shell">
      <AppHeader current="tree" plants={false} />
      <SkillTreeHome />
    </div>
  );
}
