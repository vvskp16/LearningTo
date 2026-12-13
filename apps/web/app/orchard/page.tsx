import { AppHeader } from "@/components/app/AppHeader";
import { Orchard } from "@/components/orchard/Orchard";
import "../orchard.css";

/** The farm valley home, kept alongside the skill tree so the two can be compared. */
export default function OrchardPage() {
  return (
    <div className="orchard-shell">
      <AppHeader current="orchard" />
      <Orchard />
    </div>
  );
}
