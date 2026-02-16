"use client";

import { useQuery } from "convex/react";
import { api } from "../../../convex/_generated/api";

interface GraphStatsProps {
  visibleCount: number;
  linkCount?: number;
}

export function GraphStats({ visibleCount, linkCount }: GraphStatsProps) {
  const totalCount = useQuery(api.companies.getTotalCount);
  const topInvestors = useQuery(api.companies.getTopInvestors, { limit: 5 });

  return (
    <div className="px-3 py-2 bg-card/60 backdrop-blur-sm border border-border/30 rounded-lg space-y-1.5 max-w-xs">
      <div className="flex items-center gap-3">
        <span className="text-xs text-muted-foreground">
          <span className="text-foreground font-medium">{visibleCount}</span>
          {totalCount !== undefined && (
            <> / {totalCount.toLocaleString()}</>
          )}
          {" "}companies
        </span>
        {linkCount !== undefined && linkCount > 0 && (
          <span className="text-xs text-muted-foreground">
            <span className="text-foreground font-medium">{linkCount}</span> connections
          </span>
        )}
      </div>

      {topInvestors && topInvestors.length > 0 && (
        <div className="border-t border-border/20 pt-1.5">
          <span className="text-[10px] text-muted-foreground/70 uppercase tracking-wider">Top Investors</span>
          <div className="flex flex-wrap gap-x-3 gap-y-0.5 mt-0.5">
            {topInvestors.slice(0, 5).map((inv: any) => (
              <span key={inv.slug} className="text-[10px] text-muted-foreground">
                {inv.name} <span className="text-foreground/60">({inv.portfolioSize})</span>
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
