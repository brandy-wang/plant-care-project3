import type { CareCategoryIcon } from "@/lib/catalog/categories";

const PATHS: Record<CareCategoryIcon, string> = {
  cactus: "M12 21V5a2 2 0 0 1 4 0v8m-4 0H9a2 2 0 0 1-2-2V8m5 13H8m8 0h-4",
  snake: "M12 21c-1-5-1-11 1-17M9 21c-2-4-2-9-1-13M15 21c1-4 2-8 2-12",
  leaf: "M5 19c0-8 6-14 14-14 0 8-6 14-14 14zM5 19l7-7",
  tree: "M12 21v-6m0 0c-4 0-6-3-6-6a6 6 0 0 1 12 0c0 3-2 6-6 6z",
  fern: "M12 21V4m0 3-3-2m3 5-4-2m4 5-4-2m4-6 3-2m-3 5 4-2m-4 5 4-2",
  prayer: "M12 21V9m0 0C9 9 6 7 5 3c4 0 7 2 7 6zm0 0c3 0 6-2 7-6-4 0-7 2-7 6z",
};

export function CategoryIcon({ icon, size = 32 }: { icon: CareCategoryIcon; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="#15803d"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d={PATHS[icon]} />
    </svg>
  );
}
