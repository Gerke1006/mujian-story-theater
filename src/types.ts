import { defaultAvatar, expressions, poses } from "../shared/catalog.mjs";
export type Avatar = typeof defaultAvatar;
export type Persona = {id:string;name:string;description:string;look:Avatar};
export type PlayerChoice = {personaId?:string|null; hidePersona?:boolean; player?:Avatar};
export type RoleSpec = { id: string; name: string; description: string; look: Avatar; present: boolean };
export type PropSpec = { name: string; qty: number; holder: string; use: string; properties: string; worldLink: string; roleIds: string[]; characterLink?: string };
export type Spec = {
  id?: string;
  title: string;
  tags?: string[];
  theme: string;
  original: string;
  world: string;
  rules: string;
  characters: string;
  items: string;
  opening: string;
  openingChoices?:string[];
  secrets: string;
  supplement?: string;
  conflicts: string[];
  builtin?: boolean;
  draft?: boolean;
  draftReason?: string;
  pendingImport?: boolean;
  roles?: RoleSpec[];
  props?: PropSpec[];
  initialScene?: number;
};
export type Config = { base: string; model: string; hasKey: boolean };
export type Card = {
  id: string;
  templateId?: string | null;
  templateTheme?: string | null;
  title: string;
  theme: string;
  turn: number;
  updated: number;
};
export type Library = { examples?: Spec[]; templates: Spec[]; runs: Card[]; personas?:Persona[]; defaultPersonaId?:string|null; config: Config };
export type Actor = {
  name: string;
  description: string;
  relationship: string;
  facts: string[];
  look: Avatar;
};
export type Expression = (typeof expressions)[number];
export type Pose = (typeof poses)[number];
export type ActingCue = { name: string; expression?: Expression; pose?: Pose };
export type DialogueLine = { speaker: string; text: string; expression?: Expression; pose?: Pose; acting?: ActingCue[] };
export type Entry = {
  theme?: string;
  input: string;
  lines: DialogueLine[];
  scene: number;
  stage: string[];
  choices: string[];
};
export type Run = {
  id: string;
  version: number;
  turn: number;
  title: string;
  theme: string;
  player: Avatar | null;
  characters: Actor[];
  items: { name: string; qty: number; use: string; properties?: string }[];
  scene: number;
  history: Entry[];
};
export type Save = { id: string; name: string; turn: number; created: number };
export class TurnConfirmation extends Error {
  constructor(message: string, readonly token: string) {
    super(message);
  }
}
export async function api<T>(path: string, data?: unknown): Promise<T> {
  const r = await fetch(
    "/api/" + path,
    data === undefined
      ? {}
      : {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(data),
        },
  );
  const value = await r.json();
  if (r.status === 409 && typeof value.confirmation === "string") {
    throw new TurnConfirmation(value.error, value.confirmation);
  }
  if (!r.ok) throw Error(value.error || "请求失败");
  return value;
}
export const date = (n: number) =>
  new Date(n).toLocaleString("zh-CN", {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
