import { bg, canStartTemplate } from "../shared/catalog.mjs";
import { Tags } from "./Tags";
import { date, type Card, type Library, type Spec } from "./types";
import { I } from "./ui";

type ScriptGroup = { key: string; spec?: Spec; stories: Card[] };

export function Scripts({ library, edit, resume, setup }: {
  library: Library;
  edit: (mode: "import" | "edit", spec?: Spec) => void;
  resume: (id: string) => void;
  setup: (spec: Spec) => void;
}) {
  const groups = new Map<string, ScriptGroup>();
  for (const spec of [...library.templates, ...(library.examples ?? [])]) {
    if (spec.id) groups.set(spec.id, { key: spec.id, spec, stories: [] });
  }
  for (const story of library.runs) {
    const theme = story.templateTheme ?? story.theme;
    const matches = !story.templateId
      ? [...groups.values()].filter(g => g.spec?.title === story.title && g.spec.theme === theme)
      : [];
    const key = story.templateId || (matches.length === 1 ? matches[0].key : JSON.stringify([story.title, theme]));
    const group = groups.get(key) ?? { key, stories: [] };
    group.stories.push(story);
    groups.set(key, group);
  }

  return <section aria-labelledby="script-collection">
    <div className="collection-heading">
      <h2 id="script-collection">剧本</h2>
      <div className="collection-actions">
        <button onClick={() => edit("import")}><I n="upload" />导入 Prompt</button>
        <button className="primary" onClick={() => edit("edit")}><I n="plus" />新建设定</button>
      </div>
    </div>
    {groups.size ? <div className="grid script-shelf">
      {[...groups.values()].map(({ key, spec, stories: [latest, ...earlier] }) => {
        const title = spec?.title.trim() || latest?.title || (spec?.pendingImport ? "未解析的 Prompt" : "未命名设定");
        return <article className="world-card script-card" key={key}>
          <div className="cover">
            <img src={bg(spec?.theme ?? latest?.templateTheme ?? latest?.theme ?? "city", spec?.initialScene)} alt="" />
            {spec?.draft && <span className="draft-tab">草稿</span>}
          </div>
          <div className="card-body script-card-body">
            <h3>{title}</h3>
            <Tags items={spec?.tags} />
            {(latest || spec?.opening || spec?.draftReason) && <p>
              {latest ? `上次进度 · 第 ${latest.turn} 轮 · ${date(latest.updated)}` : spec?.opening || spec?.draftReason}
            </p>}
            <div className="actions">
              {spec && <button onClick={() => edit("edit", spec)}>{spec.builtin ? "编辑副本" : "编辑"}</button>}
              {spec && canStartTemplate(spec) && <button className={latest ? undefined : "primary"} onClick={() => setup(spec)}>开新局</button>}
              {latest && <button className="primary" onClick={() => resume(latest.id)} aria-label={`继续故事 ${title}`}>继续故事</button>}
            </div>
            {earlier.length > 0 && <details className="script-branches">
              <summary>其他存档（{earlier.length}）</summary>
              {earlier.map(story => <button key={story.id} className="story-row" onClick={() => resume(story.id)}>
                <span>第 {story.turn} 轮 · {date(story.updated)}</span><I n="right" size={14} />
              </button>)}
            </details>}
          </div>
        </article>;
      })}
    </div> : <div className="workspace-empty"><I n="book" size={20} /><h2>还没有剧本</h2></div>}
  </section>;
}
