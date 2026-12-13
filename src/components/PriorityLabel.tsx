import type { Priority } from '../types/kanban';
import { PRIORITY_META } from '../utils/kanban';

interface PriorityLabelProps {
  priority: Priority;
}

function PriorityIcon({ priority }: { priority: Priority }) {
  if (priority === 'urgent') {
    return (
      <svg
        width="14"
        height="14"
        viewBox="0 0 14 14"
        fill="none"
        aria-hidden="true"
        className="shrink-0"
      >
        <path
          d="M7 1.75L12.5 11.5H1.5L7 1.75Z"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
        <path d="M7 5.25V8.25" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        <circle cx="7" cy="10" r="0.75" fill="currentColor" />
      </svg>
    );
  }

  const activeBars = priority === 'high' ? 3 : priority === 'medium' ? 2 : 1;

  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 14 14"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      <rect
        x="2"
        y="8.5"
        width="2.2"
        height="3.5"
        rx="0.6"
        fill="currentColor"
        opacity={activeBars >= 1 ? 1 : 0.25}
      />
      <rect
        x="5.9"
        y="5.75"
        width="2.2"
        height="6.25"
        rx="0.6"
        fill="currentColor"
        opacity={activeBars >= 2 ? 1 : 0.25}
      />
      <rect
        x="9.8"
        y="2.75"
        width="2.2"
        height="9.25"
        rx="0.6"
        fill="currentColor"
        opacity={activeBars >= 3 ? 1 : 0.25}
      />
    </svg>
  );
}

export function PriorityLabel({ priority }: PriorityLabelProps) {
  const meta = PRIORITY_META[priority];

  return (
    <span
      className="inline-flex items-center gap-1.5 type-sm font-semibold whitespace-nowrap shrink-0"
      style={{ color: meta.colorVar }}
    >
      <PriorityIcon priority={priority} />
      <span>{meta.label}</span>
    </span>
  );
}
