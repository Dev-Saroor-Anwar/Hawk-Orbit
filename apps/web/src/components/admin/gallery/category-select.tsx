import type { GalleryCategory } from "@/lib/api";

import { inputClass } from "../ui";

export function CategorySelect({
  id,
  categories,
  defaultValue,
}: {
  id: string;
  categories: GalleryCategory[];
  defaultValue?: number | null;
}) {
  return (
    <select id={id} name="category_id" defaultValue={defaultValue ?? ""} className={inputClass}>
      <option value="">No category</option>
      {categories.map((category) => (
        <option key={category.id} value={category.id}>
          {category.name}
        </option>
      ))}
    </select>
  );
}
