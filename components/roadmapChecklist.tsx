"use client";

import { summarizeProgress } from "@/lib/roadmap/progress";
import { roadmapFor } from "@/lib/roadmap/roadmapItems";
import type { RoadmapItem, RoadmapItemKind } from "@/types/progress";

interface Props {
  roleId: string;
  roleTitle: string;
  checkedItems: string[];
  onChange: (roleId: string, itemId: string, checked: boolean) => void;
}

const GROUPS: { kind: RoadmapItemKind; title: string }[] = [
  { kind: "course", title: "Courses" },
  { kind: "certification", title: "Certifications" },
  { kind: "milestone", title: "Milestones" },
];

/** Every item on one saved role's roadmap, each with a checkbox. */
export default function RoadmapChecklist({ roleId, roleTitle, checkedItems, onChange }: Props) {
  const roadmap = roadmapFor(roleId);
  if (!roadmap) return null;
  const checked = new Set(checkedItems);
  const summary = summarizeProgress(roleId, checkedItems);

  return (
    <details className="roadmap" open>
      <summary>
        Roadmap <span className="roadmap-count">{summary.done} of {summary.total} steps done</span>
      </summary>
      <div className="roadmap-groups">
        {GROUPS.map(({ kind, title }) => {
          const items = roadmap.required.filter((i) => i.kind === kind);
          if (items.length === 0) return null;
          return (
            <fieldset key={kind} className="roadmap-group">
              <legend>{title}</legend>
              {items.map((item) => (
                <Item key={item.id} item={item} roleId={roleId} roleTitle={roleTitle} checked={checked.has(item.id)} onChange={onChange} />
              ))}
            </fieldset>
          );
        })}
        {roadmap.optional.length > 0 && (
          <fieldset className="roadmap-group optional">
            <legend>Optional</legend>
            <div className="optional-items">
              {roadmap.optional.map((item) => (
                <Item key={item.id} item={item} roleId={roleId} roleTitle={roleTitle} checked={checked.has(item.id)} onChange={onChange} />
              ))}
            </div>
          </fieldset>
        )}
      </div>
    </details>
  );
}

export function Item({
  item,
  roleId,
  roleTitle,
  checked,
  onChange,
}: {
  item: RoadmapItem;
  roleId: string;
  roleTitle: string;
  checked: boolean;
  onChange: Props["onChange"];
}) {
  return (
    <label className={`roadmap-item${checked ? " checked" : ""}${item.optional ? " is-optional" : ""}`}>
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(roleId, item.id, e.target.checked)}
        aria-label={`${item.label} (${roleTitle})`}
      />
      <span>
        <span className="item-label">{item.label}</span>
        {item.detail && <span className="item-detail">{item.detail}</span>}
      </span>
    </label>
  );
}
