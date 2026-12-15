import type { TaskKind } from "@/lib/schedule";

const ICONS: Record<TaskKind, { d: string; color: string }> = {
  water: { d: "M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z", color: "#1d4ed8" },
  fertilize: { d: "M9 3h6M10 3v6l-5 9a2 2 0 0 0 2 3h10a2 2 0 0 0 2-3l-5-9V3M7 15h10", color: "#a16207" },
  repot: { d: "M4 9h16l-2 11H6L4 9zm4 0V6a4 4 0 0 1 8 0v3", color: "#9a3412" },
};

export function TaskIcon({ kind }: { kind: TaskKind }) {
  const { d, color } = ICONS[kind];
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="1.8" aria-hidden>
      <path d={d} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
