import type { Metadata } from "next";
import { QuickTour } from "@/components/how/QuickTour";

export const metadata: Metadata = { title: "Quick tour · LearningTo" };

export default function How() {
  return <QuickTour />;
}
