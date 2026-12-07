import { AppHeader } from "@/components/app/AppHeader";
import { Orchard } from "@/components/orchard/Orchard";

export default function Home() {
  return (
    <>
      <AppHeader current="orchard" />
      <Orchard />
    </>
  );
}
