"use client";

import { useRef, useState, useEffect, useCallback, useMemo } from "react";
import dynamic from "next/dynamic";

const ForceGraph2D = dynamic(
  () => import("react-force-graph-2d"),
  {
    ssr: false,
    loading: () => (
      <div className="w-full h-full bg-[#0a0a0a] flex items-center justify-center">
        <div className="text-muted-foreground text-sm">Loading graph...</div>
      </div>
    ),
  }
);

// Status → color mapping
const STATUS_COLORS: Record<string, string> = {
  Active: "#F26522",
  Public: "#10b981",
  "Public Company": "#10b981",
  Acquired: "#6366f1",
  Inactive: "#6b7280",
  Dead: "#6b7280",
};

// Edge type → color mapping
export const EDGE_TYPE_COLORS: Record<string, string> = {
  founder: "#F59E0B",    // amber/orange — thickest
  coinvestor: "#3B82F6",  // blue
  acquisition: "#EF4444", // red
  partner: "#22C55E",     // green
  batch: "#6B7280",       // gray — faintest
};

export const EDGE_TYPE_LABELS: Record<string, string> = {
  founder: "Shared Founder",
  coinvestor: "Co-Investor",
  acquisition: "Acquisition",
  partner: "Same YC Partner",
  batch: "Same Batch",
};

function getNodeColor(status: string | null): string {
  if (!status) return "#F26522";
  return STATUS_COLORS[status] || "#F26522";
}

export interface GraphNode {
  id: string;
  name: string;
  slug: string;
  batch: string | null;
  status: string | null;
  industry: string | null;
  topCompany: boolean;
  oneLiner: string | null;
  logoUrl: string | null;
  teamSize: number | null;
  partnerSlug?: string | null;
  stage?: string | null;
  x?: number;
  y?: number;
}

export interface GraphLink {
  source: string | GraphNode;
  target: string | GraphNode;
  type: string;
}

export interface GraphData {
  nodes: GraphNode[];
  links: GraphLink[];
}

interface ForceGraphProps {
  data: GraphData;
  onNodeClick?: (node: GraphNode) => void;
  highlightNodeId?: string | null;
  width: number;
  height: number;
}

export function ForceGraph({
  data,
  onNodeClick,
  highlightNodeId,
  width,
  height,
}: ForceGraphProps) {
  const graphRef = useRef<any>(null);
  const [hoveredNode, setHoveredNode] = useState<string | null>(null);

  // Highlight set for connected nodes
  const highlightSet = useMemo(() => {
    const set = new Set<string>();
    const targetId = hoveredNode || highlightNodeId;
    if (!targetId) return set;

    set.add(targetId);
    for (const link of data.links) {
      const sourceId = typeof link.source === "string" ? link.source : link.source?.id;
      const targetLinkId = typeof link.target === "string" ? link.target : link.target?.id;
      if (sourceId === targetId) set.add(targetLinkId);
      if (targetLinkId === targetId) set.add(sourceId);
    }
    return set;
  }, [hoveredNode, highlightNodeId, data.links]);

  // Collect edge types for highlighted edges
  const highlightEdgeTypes = useMemo(() => {
    const targetId = hoveredNode || highlightNodeId;
    if (!targetId) return new Map<string, Set<string>>();

    const map = new Map<string, Set<string>>();
    for (const link of data.links) {
      const sourceId = typeof link.source === "string" ? link.source : link.source?.id;
      const targetLinkId = typeof link.target === "string" ? link.target : link.target?.id;
      if (sourceId === targetId || targetLinkId === targetId) {
        const neighborId = sourceId === targetId ? targetLinkId : sourceId;
        if (!map.has(neighborId)) map.set(neighborId, new Set());
        map.get(neighborId)!.add(link.type);
      }
    }
    return map;
  }, [hoveredNode, highlightNodeId, data.links]);

  const paintNode = useCallback(
    (node: any, ctx: CanvasRenderingContext2D, globalScale: number) => {
      const isHovered = hoveredNode === node.id;
      const isHighlighted = highlightSet.has(node.id);
      const isSearchHighlight = highlightNodeId === node.id;
      const baseColor = getNodeColor(node.status);

      // Size varies by topCompany and teamSize
      let nodeSize = node.topCompany ? 6 : 4;
      if (node.teamSize && node.teamSize > 100) nodeSize = 7;
      if (node.teamSize && node.teamSize > 500) nodeSize = 8;

      const fontSize = (node.topCompany ? 12 : 10) / globalScale;

      // Node circle
      ctx.beginPath();
      ctx.arc(node.x, node.y, nodeSize, 0, 2 * Math.PI);

      if (isSearchHighlight) {
        ctx.shadowColor = baseColor;
        ctx.shadowBlur = 20;
        ctx.fillStyle = baseColor;
      } else if (isHovered) {
        ctx.shadowColor = baseColor;
        ctx.shadowBlur = 15;
        ctx.fillStyle = baseColor;
      } else if (highlightSet.size > 0 && !isHighlighted) {
        ctx.fillStyle = `${baseColor}33`;
        ctx.shadowBlur = 0;
      } else {
        ctx.fillStyle = baseColor;
        ctx.shadowBlur = 0;
      }

      ctx.fill();
      ctx.shadowColor = "transparent";
      ctx.shadowBlur = 0;

      // Label
      const showLabel =
        isHovered || isSearchHighlight || node.topCompany || globalScale > 2;

      if (showLabel) {
        ctx.font = `${node.topCompany ? "600 " : ""}${fontSize}px "Plus Jakarta Sans", system-ui, sans-serif`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";

        const dimmed = highlightSet.size > 0 && !isHighlighted;
        ctx.fillStyle = dimmed ? "rgba(255,255,255,0.15)" : "rgba(255,255,255,0.9)";

        const label = truncateName(node.name, 20);
        ctx.fillText(label, node.x, node.y + nodeSize + fontSize * 0.8);
      }
    },
    [hoveredNode, highlightSet, highlightNodeId]
  );

  const paintLink = useCallback(
    (link: any, ctx: CanvasRenderingContext2D, globalScale: number) => {
      const sourceId = typeof link.source === "string" ? link.source : link.source?.id;
      const targetId = typeof link.target === "string" ? link.target : link.target?.id;

      const isHighlighted = highlightSet.has(sourceId) && highlightSet.has(targetId);
      const edgeColor = EDGE_TYPE_COLORS[link.type] || "#6B7280";

      // Width by edge type
      let baseWidth = 0.5;
      if (link.type === "founder") baseWidth = 2;
      else if (link.type === "coinvestor") baseWidth = 1.2;
      else if (link.type === "acquisition") baseWidth = 1.5;
      else if (link.type === "partner") baseWidth = 0.8;
      else if (link.type === "batch") baseWidth = 0.3;

      const lineWidth = baseWidth / globalScale;
      const opacity = isHighlighted ? 0.7 : (link.type === "batch" ? 0.04 : 0.12);

      ctx.beginPath();

      // Dashed line for partner edges
      if (link.type === "partner") {
        ctx.setLineDash([4 / globalScale, 4 / globalScale]);
      } else {
        ctx.setLineDash([]);
      }

      ctx.moveTo(link.source.x, link.source.y);
      ctx.lineTo(link.target.x, link.target.y);

      // Parse hex color and apply opacity
      const r = parseInt(edgeColor.slice(1, 3), 16);
      const g = parseInt(edgeColor.slice(3, 5), 16);
      const b = parseInt(edgeColor.slice(5, 7), 16);
      ctx.strokeStyle = `rgba(${r}, ${g}, ${b}, ${opacity})`;
      ctx.lineWidth = isHighlighted ? lineWidth * 2 : lineWidth;
      ctx.stroke();
      ctx.setLineDash([]);
    },
    [highlightSet]
  );

  // Zoom to fit on data change
  useEffect(() => {
    if (graphRef.current && data.nodes.length > 0) {
      setTimeout(() => {
        graphRef.current?.zoomToFit(400, 60);
      }, 500);
    }
  }, [data]);

  // Zoom to highlighted node
  useEffect(() => {
    if (graphRef.current && highlightNodeId) {
      const node = data.nodes.find((n) => n.id === highlightNodeId);
      if (node?.x !== undefined && node?.y !== undefined) {
        graphRef.current.centerAt(node.x, node.y, 500);
        graphRef.current.zoom(3, 500);
      }
    }
  }, [highlightNodeId, data.nodes]);

  const handleNodeClick = useCallback(
    (node: any) => {
      onNodeClick?.(node as GraphNode);
    },
    [onNodeClick]
  );

  if (data.nodes.length === 0) {
    return (
      <div className="w-full h-full bg-[#0a0a0a] flex items-center justify-center">
        <p className="text-muted-foreground text-sm">No companies match the current filters.</p>
      </div>
    );
  }

  return (
    <ForceGraph2D
      ref={graphRef}
      graphData={data}
      width={width}
      height={height}
      backgroundColor="transparent"
      nodeRelSize={4}
      nodeCanvasObject={paintNode}
      nodePointerAreaPaint={(node: any, color: string, ctx: CanvasRenderingContext2D) => {
        ctx.beginPath();
        ctx.arc(node.x, node.y, 8, 0, 2 * Math.PI);
        ctx.fillStyle = color;
        ctx.fill();
      }}
      linkCanvasObject={paintLink}
      linkDirectionalParticles={0}
      onNodeClick={handleNodeClick}
      onNodeHover={(node: any) => setHoveredNode(node?.id || null)}
      cooldownTicks={100}
      d3AlphaDecay={0.02}
      d3VelocityDecay={0.3}
      enableZoomInteraction={true}
      enablePanInteraction={true}
      minZoom={0.3}
      maxZoom={8}
    />
  );
}

function truncateName(name: string, maxLength: number): string {
  if (name.length <= maxLength) return name;
  return name.slice(0, maxLength - 1) + "\u2026";
}
