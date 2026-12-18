import { redirect } from "next/navigation";

type Search = Record<string, string | string[] | undefined>;

/** The skill tree is the home page now; old /tree links (with ?at=) still land in the same place. */
export default async function TreePage({ searchParams }: { searchParams: Promise<Search> }) {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(await searchParams)) for (const v of [value ?? []].flat()) query.append(key, v);
  const q = query.toString();
  redirect(q ? `/?${q}` : "/");
}
