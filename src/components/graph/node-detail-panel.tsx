"use client";

import { useQuery } from "convex/react";
import { api } from "../../../convex/_generated/api";
import { X, ExternalLink, Users, MapPin, Tag, DollarSign, Link2, User } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import type { GraphNode } from "./force-graph";
import { EDGE_TYPE_COLORS, EDGE_TYPE_LABELS } from "./force-graph";
import type { Id } from "../../../convex/_generated/dataModel";

const STATUS_COLORS: Record<string, string> = {
  Active: "bg-yc-active",
  Public: "bg-yc-public",
  "Public Company": "bg-yc-public",
  Acquired: "bg-yc-acquired",
  Inactive: "bg-yc-inactive",
  Dead: "bg-yc-inactive",
};

interface NodeDetailPanelProps {
  node: GraphNode | null;
  company: any;
  onClose: () => void;
}

export function NodeDetailPanel({ node, company, onClose }: NodeDetailPanelProps) {
  const companyId = (company?._id || node?.id) as Id<"companies"> | undefined;

  const founders = useQuery(
    api.companies.getFounders,
    companyId ? { companyId } : "skip"
  );

  const fundingRounds = useQuery(
    api.companies.getFundingRounds,
    companyId ? { companyId } : "skip"
  );

  const connections = useQuery(
    api.companies.getConnections,
    companyId ? { companyId } : "skip"
  );

  if (!node) return null;

  const data = company || node;
  const statusClass = STATUS_COLORS[data.status || ""] || "bg-muted-foreground";

  // Group connections by edge type
  const connectionsByType: Record<string, { company: { name: string; slug: string; id: string } }[]> = {};
  if (connections) {
    for (const conn of connections) {
      if (!connectionsByType[conn.edgeType]) connectionsByType[conn.edgeType] = [];
      connectionsByType[conn.edgeType].push(conn);
    }
  }

  return (
    <div className="w-80 bg-card/90 backdrop-blur-sm border border-border/50 rounded-xl overflow-hidden animate-slide-in-right">
      {/* Header */}
      <div className="p-4 border-b border-border/50">
        <div className="flex items-start justify-between gap-2">
          <div className="flex-1 min-w-0">
            <h3 className="font-display text-lg font-semibold truncate">
              {data.name}
            </h3>
            <div className="flex items-center gap-2 mt-1">
              {data.status && (
                <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
                  <span className={`w-2 h-2 rounded-full ${statusClass}`} />
                  {data.status}
                </span>
              )}
              {(data.batch || data.batchKey) && (
                <span className="text-xs text-muted-foreground font-mono">
                  {data.batchKey || data.batch}
                </span>
              )}
              {data.ycPartnerSlug && (
                <span className="text-xs text-green-400 font-mono">
                  Partner
                </span>
              )}
            </div>
          </div>
          <Button variant="ghost" size="sm" onClick={onClose} className="shrink-0 -mt-1 -mr-2">
            <X className="w-4 h-4" />
          </Button>
        </div>
      </div>

      <ScrollArea className="max-h-[calc(100vh-250px)]">
        <div className="p-4 space-y-4">
          {/* One-liner */}
          {(data.oneLiner || data.one_liner) && (
            <p className="text-sm text-muted-foreground leading-relaxed">
              {data.oneLiner || data.one_liner}
            </p>
          )}

          {/* Details */}
          <div className="space-y-2">
            {data.industry && (
              <div className="flex items-center gap-2 text-sm">
                <Tag className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
                <span className="text-muted-foreground">{data.industry}</span>
              </div>
            )}

            {data.teamSize && (
              <div className="flex items-center gap-2 text-sm">
                <Users className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
                <span className="text-muted-foreground">{data.teamSize} employees</span>
              </div>
            )}

            {data.regions && data.regions.length > 0 && (
              <div className="flex items-center gap-2 text-sm">
                <MapPin className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
                <span className="text-muted-foreground truncate">
                  {data.regions.join(", ")}
                </span>
              </div>
            )}
          </div>

          {/* Founders */}
          {founders && founders.length > 0 && (
            <div className="pt-2 border-t border-border/30">
              <h4 className="text-xs font-medium text-foreground/70 uppercase tracking-wider mb-2">Founders</h4>
              <div className="space-y-2">
                {founders.map((founder: any) => (
                  <div key={founder._id} className="flex items-center gap-2">
                    {founder.avatarUrl ? (
                      <img
                        src={founder.avatarUrl}
                        alt={founder.name}
                        className="w-6 h-6 rounded-full object-cover"
                      />
                    ) : (
                      <div className="w-6 h-6 rounded-full bg-muted flex items-center justify-center">
                        <User className="w-3 h-3 text-muted-foreground" />
                      </div>
                    )}
                    <div className="flex-1 min-w-0">
                      <span className="text-xs text-foreground">{founder.name}</span>
                      {founder.title && (
                        <span className="text-[10px] text-muted-foreground ml-1">
                          {founder.title}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-1">
                      {founder.linkedinUrl && (
                        <a
                          href={founder.linkedinUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-muted-foreground hover:text-foreground"
                        >
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Funding Rounds */}
          {fundingRounds && fundingRounds.length > 0 && (
            <div className="pt-2 border-t border-border/30">
              <h4 className="text-xs font-medium text-foreground/70 uppercase tracking-wider mb-2">Funding</h4>
              <div className="space-y-1.5">
                {fundingRounds.map((round: any, i: number) => (
                  <div key={i} className="flex items-center gap-2 text-xs">
                    <DollarSign className="w-3 h-3 text-muted-foreground shrink-0" />
                    <span className="text-foreground font-medium">{round.roundType}</span>
                    {round.amount && (
                      <span className="text-muted-foreground">
                        ${(round.amount / 1_000_000).toFixed(1)}M
                      </span>
                    )}
                    {round.investors && round.investors.length > 0 && (
                      <span className="text-muted-foreground/60 truncate">
                        {round.investors.map((inv: any) => inv.name).join(", ")}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Connections */}
          {connections && connections.length > 0 && (
            <div className="pt-2 border-t border-border/30">
              <h4 className="text-xs font-medium text-foreground/70 uppercase tracking-wider mb-2">Connections</h4>
              <div className="space-y-2">
                {Object.entries(connectionsByType).map(([edgeType, conns]) => (
                  <div key={edgeType}>
                    <div className="flex items-center gap-1.5 mb-1">
                      <div
                        className="w-3 h-0.5 rounded"
                        style={{ backgroundColor: EDGE_TYPE_COLORS[edgeType] || "#6B7280" }}
                      />
                      <span className="text-[10px] text-muted-foreground/70">
                        {EDGE_TYPE_LABELS[edgeType] || edgeType}
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-1">
                      {conns.slice(0, 8).map((conn) => (
                        <span
                          key={conn.company.id}
                          className="px-1.5 py-0.5 bg-muted/50 border border-border/50 rounded text-[10px] text-muted-foreground"
                        >
                          {conn.company.name}
                        </span>
                      ))}
                      {conns.length > 8 && (
                        <span className="text-[10px] text-muted-foreground/60">
                          +{conns.length - 8} more
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Tags */}
          {data.tags && data.tags.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {data.tags.slice(0, 8).map((tag: string) => (
                <span
                  key={tag}
                  className="px-2 py-0.5 bg-muted/50 border border-border/50 rounded-md text-xs text-muted-foreground"
                >
                  {tag}
                </span>
              ))}
            </div>
          )}

          {/* Actions */}
          <div className="flex gap-2 pt-2">
            {data.website && (
              <Button variant="outline" size="sm" className="text-xs" asChild>
                <a href={data.website} target="_blank" rel="noopener noreferrer">
                  <ExternalLink className="w-3.5 h-3.5 mr-1.5" />
                  Website
                </a>
              </Button>
            )}
            <Button variant="outline" size="sm" className="text-xs" asChild>
              <a
                href={`https://www.ycombinator.com/companies/${data.slug}`}
                target="_blank"
                rel="noopener noreferrer"
              >
                <ExternalLink className="w-3.5 h-3.5 mr-1.5" />
                YC Profile
              </a>
            </Button>
          </div>
        </div>
      </ScrollArea>
    </div>
  );
}
