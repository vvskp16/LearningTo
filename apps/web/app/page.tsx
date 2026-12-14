import { redirect } from "next/navigation";
import { TodayHome } from "@/components/home/TodayHome";
import "./tree.css";

type Search = Record<string, string | string[] | undefined>;

/**
 * Today: ready checks first, then the learner's skills. The skill tree moved to
 * /tree; links from before the move (/?at=…) still land on the tree.
 */
export default async function Home({ searchParams }: { searchParams: Promise<Search> }) {
  const params = await searchParams;
  if (params.at !== undefined) {
    const query = new URLSearchParams();
    for (const [key, value] of Object.entries(params)) for (const v of [value ?? []].flat()) query.append(key, v);
    redirect(`/tree?${query}`);
  }
  // TodayHome draws the header too: whether plants (and so the Day/Night switch) appear depends on the learner.
  return <TodayHome />;
}
