"use client";

import { useState, useRef, useEffect, useCallback, useMemo } from "react";
import { useQuery } from "convex/react";
import { api } from "../../../convex/_generated/api";
import { ForceGraph, type GraphNode } from "./force-graph";
import { GraphControls } from "./graph-controls";
import { NodeDetailPanel } from "./node-detail-panel";
import { GraphLegend } from "./graph-legend";
import { GraphStats } from "./graph-stats";

const ALL_EDGE_TYPES = ["founder", "coinvestor", "acquisition", "partner", "batch"];

export function GraphContainer() {
  const containerRef = useRef<HTMLDivElement>(null);
  const [dimensions, setDimensions] = useState({ width: 800, height: 600 });

  // Filter state
  const [selectedBatches, setSelectedBatches] = useState<string[]>([]);
  const [selectedIndustries, setSelectedIndustries] = useState<string[]>([]);
  const [selectedStatuses, setSelectedStatuses] = useState<string[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [topOnly, setTopOnly] = useState(true);
  const [selectedPartner, setSelectedPartner] = useState<string | null>(null);
  const [selectedInvestor, setSelectedInvestor] = useState<string | null>(null);

  // Edge type toggles
  const [enabledEdgeTypes, setEnabledEdgeTypes] = useState<Set<string>>(new Set(ALL_EDGE_TYPES));

  // Selection state
  const [selectedNode, setSelectedNode] = useState<GraphNode | null>(null);
  const [highlightNodeId, setHighlightNodeId] = useState<string | null>(null);

  const edgeTypesArray = useMemo(() => Array.from(enabledEdgeTypes), [enabledEdgeTypes]);

  // Fetch graph data
  const graphData = useQuery(api.graph.getGraphData, {
    batchKeys: selectedBatches.length > 0 ? selectedBatches : undefined,
    industries: selectedIndustries.length > 0 ? selectedIndustries : undefined,
    statuses: selectedStatuses.length > 0 ? selectedStatuses : undefined,
    topOnly: topOnly && selectedBatches.length === 0 && selectedIndustries.length === 0 && selectedStatuses.length === 0 && !searchQuery && !selectedPartner && !selectedInvestor,
    searchQuery: searchQuery.trim() || undefined,
    edgeTypes: edgeTypesArray,
    investorSlug: selectedInvestor || undefined,
    partnerSlug: selectedPartner || undefined,
  });

  // Fetch selected company details
  const selectedCompany = useQuery(
    api.companies.getBySlug,
    selectedNode ? { slug: selectedNode.slug } : "skip"
  );

  // Handle resize
  useEffect(() => {
    const updateDimensions = () => {
      if (containerRef.current) {
        const rect = containerRef.current.getBoundingClientRect();
        setDimensions({ width: rect.width, height: rect.height });
      }
    };

    updateDimensions();
    window.addEventListener("resize", updateDimensions);
    return () => window.removeEventListener("resize", updateDimensions);
  }, []);

  const handleNodeClick = useCallback((node: GraphNode) => {
    setSelectedNode(node);
    setHighlightNodeId(node.id);
  }, []);

  const handleCloseDetail = useCallback(() => {
    setSelectedNode(null);
    setHighlightNodeId(null);
  }, []);

  const handleToggleEdgeType = useCallback((type: string) => {
    setEnabledEdgeTypes((prev) => {
      const next = new Set(prev);
      if (next.has(type)) {
        next.delete(type);
      } else {
        next.add(type);
      }
      return next;
    });
  }, []);

  // Handle search result highlighting
  useEffect(() => {
    if (searchQuery && graphData?.nodes.length === 1) {
      setHighlightNodeId(graphData.nodes[0].id);
    } else if (!searchQuery) {
      if (!selectedNode) setHighlightNodeId(null);
    }
  }, [searchQuery, graphData?.nodes, selectedNode]);

  return (
    <div className="relative w-full h-full" ref={containerRef}>
      {/* Graph canvas */}
      <div className="absolute inset-0 bg-[#0a0a0a]">
        {graphData ? (
          <ForceGraph
            data={graphData}
            onNodeClick={handleNodeClick}
            highlightNodeId={highlightNodeId}
            width={dimensions.width}
            height={dimensions.height}
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center">
            <div className="text-muted-foreground text-sm animate-pulse">Loading graph data...</div>
          </div>
        )}
      </div>

      {/* Controls - top left */}
      <div className="absolute top-4 left-4 z-10">
        <GraphControls
          selectedBatches={selectedBatches}
          onBatchesChange={setSelectedBatches}
          selectedIndustries={selectedIndustries}
          onIndustriesChange={setSelectedIndustries}
          selectedStatuses={selectedStatuses}
          onStatusesChange={setSelectedStatuses}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          topOnly={topOnly}
          onTopOnlyChange={setTopOnly}
          selectedPartner={selectedPartner}
          onPartnerChange={setSelectedPartner}
          selectedInvestor={selectedInvestor}
          onInvestorChange={setSelectedInvestor}
        />
      </div>

      {/* Detail panel - top right */}
      {selectedNode && (
        <div className="absolute top-4 right-4 z-10">
          <NodeDetailPanel
            node={selectedNode}
            company={selectedCompany}
            onClose={handleCloseDetail}
          />
        </div>
      )}

      {/* Legend - bottom left */}
      <div className="absolute bottom-4 left-4 z-10">
        <GraphLegend
          enabledEdgeTypes={enabledEdgeTypes}
          onToggleEdgeType={handleToggleEdgeType}
        />
      </div>

      {/* Stats - bottom right */}
      <div className="absolute bottom-4 right-4 z-10">
        <GraphStats
          visibleCount={graphData?.nodes.length || 0}
          linkCount={graphData?.links.length || 0}
        />
      </div>
    </div>
  );
}
