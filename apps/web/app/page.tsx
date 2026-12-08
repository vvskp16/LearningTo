import { AppHeader } from "@/components/app/AppHeader";
import { Orchard } from "@/components/orchard/Orchard";
import "./orchard.css";

export default function Home() {
  return (
    <div className="orchard-shell">
      <AppHeader current="orchard" />
      <Orchard />
    </div>
  );
}
