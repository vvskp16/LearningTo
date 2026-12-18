import { AppHeader } from "@/components/app/AppHeader";
import { SkillTreeHome } from "@/components/tree/SkillTreeHome";
import "./tree.css";
import "@/components/planet/planet.css";

/**
 * Home: the island planet of every skill, with what to do today beside it.
 * The place on the map lives in `?at=`, so links into a skill or concept land here.
 */
export default function Home() {
  return (
    <div className="tree-shell world-shell">
      <AppHeader current="home" plants={false} skip={{ href: "#today-h", label: "Skip to today's task" }} />
      <SkillTreeHome />
    </div>
  );
}
