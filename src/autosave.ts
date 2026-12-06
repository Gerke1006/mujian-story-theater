import { api, type Spec } from "./types";

const prefix = "gezhi/edit-pending/";
type Snapshot = Spec & {id:string};
export type Saved = {id:string;draft:boolean;draftReason?:string};
const edits = new Map<string,Snapshot>();
const writers = new Map<string,Promise<Saved | undefined>>();

// Keep an immediately recoverable copy while a debounced SQLite write is pending.
export function recordEdit(draft:Snapshot) {
  edits.set(draft.id,draft);
  try { localStorage.setItem(prefix+draft.id, JSON.stringify(draft)); } catch { /* SQLite still works. */ }
}
export function flushEdit(id:string):Promise<Saved | undefined> {
  const running = writers.get(id);
  if (running) return running;
  const write = async () => {
    let saved:Saved | undefined;
    while (edits.has(id)) {
      const pending = edits.get(id)!;
      saved = await api<Saved>("drafts",pending);
      if (edits.get(id) === pending) {
        edits.delete(id);
        try {
          if (localStorage.getItem(prefix+id) === JSON.stringify(pending)) localStorage.removeItem(prefix+id);
        } catch { /* SQLite write already succeeded. */ }
      }
    }
    return saved;
  };
  const promise = write().finally(()=>writers.delete(id));
  writers.set(id,promise);
  return promise;
}
export async function recoverEdits() {
  try {
    for (const key of Object.keys(localStorage)) {
      if (!key.startsWith(prefix)) continue;
      const id = key.slice(prefix.length);
      try {
        const snapshot = JSON.parse(localStorage.getItem(key) || "null");
        if (snapshot?.id === id && !edits.has(id)) edits.set(id,snapshot);
      } catch { /* A damaged recovery entry must not block other drafts. */ }
    }
  } catch { /* Browser storage is optional. */ }
  await Promise.all([...edits.keys()].map(flushEdit));
}
