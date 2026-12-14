/**
 * The home skill tree: the catalog as a navigation hierarchy.
 *
 *   kind     shown as   what it is                             from the API
 *   root     All skills
 *   area     Area       a broad field (Music, Math)            the skill's `domain`
 *   subarea  Skill      what the learner plants                the skill
 *   topic    Topic      a named part of that skill             the skill's `areas`
 *   skill    Concept    one practisable capability (a leaf)    the concept
 *
 * The internal kinds predate the wording; what people read follows the rest of
 * the app, where you plant a skill and each concept grows as a plant.
 *
 * A subarea without named parts has no topic level: its skills hang from it.
 * Counts describe available content, not progress. Growth lives on leaves only.
 */
import type { ApiCatalogSkill, ApiConcept, ApiGarden } from "@/lib/api/types";

export type NodeKind = "root" | "area" | "subarea" | "topic" | "skill";

export interface TreeNode {
  /** Stable and URL-safe: the kind's letter, a dash, then the catalog id. */
  id: string;
  kind: NodeKind;
  title: string;
  summary: string;
  parentId: string | null;
  childIds: string[];
  /** The planted-skill id this node belongs to (subarea and below). */
  skillId: string | null;
  /** The concept id, for leaves. */
  conceptId: string | null;
  /** Distinct skills (leaves) at or under this node. */
  leaves: number;
}

export interface Counts {
  areas: number;
  subareas: number;
  topics: number;
  skills: number;
}

export interface SkillTree {
  rootId: string;
  nodes: Map<string, TreeNode>;
  /** Leaf node id for each concept id. */
  byConcept: Map<string, string>;
}

export const ROOT_ID = "all";

export const KIND_LABEL: Record<NodeKind, string> = {
  root: "All skills",
  area: "Area",
  subarea: "Skill",
  topic: "Topic",
  skill: "Concept",
};

const slug = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "") || "other";

export function buildTree(catalog: readonly ApiCatalogSkill[]): SkillTree {
  const nodes = new Map<string, TreeNode>();
  const byConcept = new Map<string, string>();
  const add = (n: Omit<TreeNode, "childIds" | "leaves">) => {
    const node: TreeNode = { ...n, childIds: [], leaves: 0 };
    nodes.set(node.id, node);
    if (node.parentId) nodes.get(node.parentId)!.childIds.push(node.id);
    return node;
  };

  add({ id: ROOT_ID, kind: "root", title: "All skills", summary: "", parentId: null, skillId: null, conceptId: null });

  // Areas in the order their first skill appears in the catalog: deterministic and stable.
  for (const skill of catalog) {
    const areaId = `a-${slug(skill.domain)}`;
    if (!nodes.has(areaId)) {
      add({ id: areaId, kind: "area", title: skill.domain, summary: "", parentId: ROOT_ID, skillId: null, conceptId: null });
    }
    const subId = `s-${skill.id}`;
    add({ id: subId, kind: "subarea", title: skill.title, summary: skill.summary, parentId: areaId, skillId: skill.id, conceptId: null });

    const outline = new Map(skill.outline.map((c) => [c.id, c]));
    const leaf = (conceptId: string, parentId: string) => {
      const c = outline.get(conceptId);
      if (!c || byConcept.has(c.id)) return; // one placement per concept keeps counts honest
      const id = `k-${c.id}`;
      add({ id, kind: "skill", title: c.title, summary: c.summary, parentId, skillId: skill.id, conceptId: c.id });
      byConcept.set(c.id, id);
    };
    if (skill.areas.length === 0) {
      for (const c of skill.outline) leaf(c.id, subId);
    } else {
      for (const part of skill.areas) {
        const topicId = `t-${skill.id}.${part.id}`;
        add({ id: topicId, kind: "topic", title: part.title, summary: part.summary, parentId: subId, skillId: skill.id, conceptId: null });
        for (const cid of part.concepts) leaf(cid, topicId);
      }
    }
  }

  // Leaf totals, bottom up.
  const total = (id: string): number => {
    const n = nodes.get(id)!;
    n.leaves = n.kind === "skill" ? 1 : n.childIds.reduce((sum, c) => sum + total(c), 0);
    return n.leaves;
  };
  total(ROOT_ID);
  return { rootId: ROOT_ID, nodes, byConcept };
}

/** Root first, the node itself last. */
export function pathTo(tree: SkillTree, id: string): TreeNode[] {
  const out: TreeNode[] = [];
  for (let n = tree.nodes.get(id); n; n = n.parentId ? tree.nodes.get(n.parentId) : undefined) out.unshift(n);
  return out;
}

export function isWithin(tree: SkillTree, id: string, ancestorId: string): boolean {
  return pathTo(tree, id).some((n) => n.id === ancestorId);
}

/** Every group and skill under a node, by kind (the node itself not counted). */
export function countsUnder(tree: SkillTree, id: string): Counts {
  const counts: Counts = { areas: 0, subareas: 0, topics: 0, skills: 0 };
  const walk = (nid: string) => {
    for (const cid of tree.nodes.get(nid)!.childIds) {
      const c = tree.nodes.get(cid)!;
      if (c.kind === "area") counts.areas++;
      else if (c.kind === "subarea") counts.subareas++;
      else if (c.kind === "topic") counts.topics++;
      else if (c.kind === "skill") counts.skills++;
      walk(cid);
    }
  };
  walk(id);
  return counts;
}

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** Short, ordered count chips for a group: what is inside it. */
export function countParts(tree: SkillTree, id: string): string[] {
  const n = tree.nodes.get(id)!;
  const c = countsUnder(tree, id);
  const parts: string[] = [];
  if (n.kind === "root") parts.push(plural(c.areas, "area"));
  if (n.kind === "root" || n.kind === "area") parts.push(plural(c.subareas, "skill"));
  if (c.topics > 0) parts.push(plural(c.topics, "topic"));
  parts.push(plural(c.skills, "concept"));
  return parts;
}

/** One line under a group's name, e.g. "3 topics · 12 concepts". */
export function countLine(tree: SkillTree, id: string): string {
  const parts = countParts(tree, id);
  // The overview names areas in its heading; a row needs only what is directly useful.
  return tree.nodes.get(id)!.kind === "root" ? parts.slice(1).join(" · ") : parts.join(" · ");
}

// ---------------------------------------------------------------- learner state on leaves

/** Concept progress for every planted leaf. Unplanted skills simply have no entry. */
export function progressByConcept(garden: ApiGarden): Map<string, ApiConcept> {
  const out = new Map<string, ApiConcept>();
  for (const bed of garden.beds) for (const c of bed.concepts) out.set(c.id, c);
  return out;
}

// ---------------------------------------------------------------- search

export interface SearchHit {
  node: TreeNode;
  /** Ancestors between the root and the node, by title: "Music › Read sheet music". */
  path: string;
  score: number;
}

const KIND_RANK: Record<NodeKind, number> = { skill: 0, topic: 1, subarea: 2, area: 3, root: 4 };

const norm = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

/** How well a query matches one text: whole, prefix, word prefix, then anywhere. */
function matchText(text: string, q: string): number {
  const t = norm(text);
  if (!t || !q) return 0;
  if (t === q) return 100;
  if (t.startsWith(q)) return 80;
  if (` ${t}`.includes(` ${q}`)) return 60;
  if (t.includes(q)) return 40;
  // Every query word starts a word of the text, in any order.
  const words = t.split(" ");
  if (q.split(" ").every((w) => words.some((tw) => tw.startsWith(w)))) return 30;
  return 0;
}

/**
 * Search titles first, then ancestor paths, then summaries. Exact titles and
 * prefixes rank above broader matches; ties keep skills before groups and
 * then catalog order, so results never jump around between keystrokes.
 */
export function searchTree(tree: SkillTree, query: string, limit = 8): SearchHit[] {
  const q = norm(query);
  if (!q) return [];
  const order = [...tree.nodes.keys()];
  const hits: (SearchHit & { order: number })[] = [];
  for (const [i, id] of order.entries()) {
    const node = tree.nodes.get(id)!;
    if (node.kind === "root") continue;
    const ancestors = pathTo(tree, id).slice(1, -1);
    const title = matchText(node.title, q);
    const path = Math.max(0, ...ancestors.map((a) => matchText(a.title, q))) * 0.25;
    const summary = matchText(node.summary, q) * 0.2;
    const score = Math.max(title, path, summary);
    if (score > 0) hits.push({ node, path: ancestors.map((a) => a.title).join(" › "), score, order: i });
  }
  hits.sort((a, b) => b.score - a.score || KIND_RANK[a.node.kind] - KIND_RANK[b.node.kind] || a.order - b.order);
  return hits.slice(0, limit).map(({ order: _order, ...hit }) => hit);
}
