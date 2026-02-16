"use client";

import { EDGE_TYPE_COLORS, EDGE_TYPE_LABELS } from "./force-graph";

const STATUS_ITEMS = [
  { label: "Active", color: "#F26522" },
  { label: "Public", color: "#10b981" },
  { label: "Acquired", color: "#6366f1" },
  { label: "Inactive", color: "#6b7280" },
];

const EDGE_ITEMS = Object.entries(EDGE_TYPE_COLORS).map(([type, color]) => ({
  type,
  label: EDGE_TYPE_LABELS[type] || type,
  color,
}));

interface GraphLegendProps {
  enabledEdgeTypes?: Set<string>;
  onToggleEdgeType?: (type: string) => void;
}

export function GraphLegend({ enabledEdgeTypes, onToggleEdgeType }: GraphLegendProps) {
  return (
    <div className="px-3 py-2.5 bg-card/60 backdrop-blur-sm border border-border/30 rounded-lg space-y-2">
      {/* Node status colors */}
      <div className="flex items-center gap-4">
        {STATUS_ITEMS.map((item) => (
          <div key={item.label} className="flex items-center gap-1.5">
            <div
              className="w-2.5 h-2.5 rounded-full"
              style={{ backgroundColor: item.color }}
            />
            <span className="text-xs text-muted-foreground">{item.label}</span>
          </div>
        ))}
      </div>

      {/* Edge type legend with toggles */}
      <div className="border-t border-border/20 pt-2 flex flex-wrap items-center gap-3">
        {EDGE_ITEMS.map((item) => {
          const enabled = enabledEdgeTypes ? enabledEdgeTypes.has(item.type) : true;
          return (
            <button
              key={item.type}
              onClick={() => onToggleEdgeType?.(item.type)}
              className={`flex items-center gap-1.5 transition-opacity ${
                enabled ? "opacity-100" : "opacity-40"
              }`}
            >
              <div
                className="w-4 h-0.5 rounded"
                style={{
                  backgroundColor: item.color,
                  height: item.type === "founder" ? 3 : item.type === "batch" ? 1 : 2,
                  borderStyle: item.type === "partner" ? "dashed" : "solid",
                }}
              />
              <span className="text-[10px] text-muted-foreground">{item.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
