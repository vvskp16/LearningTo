import { AppHeader } from "@/components/app/AppHeader";
import { SkillTreeHome } from "@/components/tree/SkillTreeHome";
import "./tree.css";

export default function Home() {
  return (
    <div className="tree-shell">
      <AppHeader current="tree" plants={false} />
      <SkillTreeHome />
    </div>
  );
}
