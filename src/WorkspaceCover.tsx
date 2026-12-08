export function WorkspaceCover({ art, title, active, select }: {
  art: "people" | "scripts";
  title: string;
  active: boolean;
  select: () => void;
}) {
  return (
    <button type="button" className="workspace-tile" aria-current={active ? "page" : undefined} onClick={select}>
      <img src={`/art/ui/workspace-${art}.webp`} alt="" draggable={false} />
      <span>{title}</span>
    </button>
  );
}
