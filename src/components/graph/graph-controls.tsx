"use client";

import { useState } from "react";
import { useQuery } from "convex/react";
import { api } from "../../../convex/_generated/api";
import { Search, Filter, X, ChevronDown, ChevronUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";

interface GraphControlsProps {
  selectedBatches: string[];
  onBatchesChange: (batches: string[]) => void;
  selectedIndustries: string[];
  onIndustriesChange: (industries: string[]) => void;
  selectedStatuses: string[];
  onStatusesChange: (statuses: string[]) => void;
  searchQuery: string;
  onSearchChange: (query: string) => void;
  topOnly: boolean;
  onTopOnlyChange: (topOnly: boolean) => void;
  selectedPartner: string | null;
  onPartnerChange: (partner: string | null) => void;
  selectedInvestor: string | null;
  onInvestorChange: (investor: string | null) => void;
}

export function GraphControls({
  selectedBatches,
  onBatchesChange,
  selectedIndustries,
  onIndustriesChange,
  selectedStatuses,
  onStatusesChange,
  searchQuery,
  onSearchChange,
  topOnly,
  onTopOnlyChange,
  selectedPartner,
  onPartnerChange,
  selectedInvestor,
  onInvestorChange,
}: GraphControlsProps) {
  const batches = useQuery(api.companies.getBatches);
  const industries = useQuery(api.companies.getIndustries);
  const statuses = useQuery(api.companies.getStatuses);
  const partners = useQuery(api.companies.getPartners);
  const topInvestors = useQuery(api.companies.getTopInvestors, { limit: 30 });

  const [showBatches, setShowBatches] = useState(false);
  const [showIndustries, setShowIndustries] = useState(false);
  const [showStatuses, setShowStatuses] = useState(false);
  const [showPartners, setShowPartners] = useState(false);
  const [showInvestors, setShowInvestors] = useState(false);
  const [investorSearch, setInvestorSearch] = useState("");

  const hasFilters = selectedBatches.length > 0 || selectedIndustries.length > 0 || selectedStatuses.length > 0 || searchQuery.length > 0 || selectedPartner !== null || selectedInvestor !== null;

  const clearAll = () => {
    onBatchesChange([]);
    onIndustriesChange([]);
    onStatusesChange([]);
    onSearchChange("");
    onTopOnlyChange(true);
    onPartnerChange(null);
    onInvestorChange(null);
    setInvestorSearch("");
  };

  const toggleBatch = (key: string) => {
    onTopOnlyChange(false);
    if (selectedBatches.includes(key)) {
      onBatchesChange(selectedBatches.filter((b) => b !== key));
    } else {
      onBatchesChange([...selectedBatches, key]);
    }
  };

  const toggleIndustry = (name: string) => {
    onTopOnlyChange(false);
    if (selectedIndustries.includes(name)) {
      onIndustriesChange(selectedIndustries.filter((i) => i !== name));
    } else {
      onIndustriesChange([...selectedIndustries, name]);
    }
  };

  const toggleStatus = (name: string) => {
    onTopOnlyChange(false);
    if (selectedStatuses.includes(name)) {
      onStatusesChange(selectedStatuses.filter((s) => s !== name));
    } else {
      onStatusesChange([...selectedStatuses, name]);
    }
  };

  const filteredInvestors = topInvestors?.filter((inv: any) =>
    investorSearch ? inv.name.toLowerCase().includes(investorSearch.toLowerCase()) : true
  );

  return (
    <div className="w-72 bg-card/80 backdrop-blur-sm border border-border/50 rounded-xl p-4 flex flex-col gap-3 max-h-[calc(100vh-120px)] overflow-hidden">
      {/* Search */}
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
        <input
          type="text"
          placeholder="Search companies..."
          value={searchQuery}
          onChange={(e) => {
            onSearchChange(e.target.value);
            if (e.target.value) onTopOnlyChange(false);
          }}
          className="w-full pl-9 pr-8 py-2 bg-muted/50 border border-border/50 rounded-lg text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary/50"
        />
        {searchQuery && (
          <button
            onClick={() => onSearchChange("")}
            className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Quick filters */}
      <div className="flex items-center gap-2">
        <Button
          size="sm"
          variant={topOnly && !hasFilters ? "default" : "outline"}
          onClick={() => {
            clearAll();
            onTopOnlyChange(true);
          }}
          className="text-xs h-7"
        >
          Top Companies
        </Button>
        {hasFilters && (
          <Button
            size="sm"
            variant="ghost"
            onClick={clearAll}
            className="text-xs h-7 text-muted-foreground"
          >
            <X className="w-3 h-3 mr-1" /> Clear
          </Button>
        )}
      </div>

      {/* Active filter badges */}
      {(selectedPartner || selectedInvestor) && (
        <div className="flex flex-wrap gap-1.5">
          {selectedPartner && partners && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-green-500/20 border border-green-500/30 rounded-md text-xs text-green-400">
              Partner: {partners.find((p: any) => p.slug === selectedPartner)?.name || selectedPartner}
              <button onClick={() => onPartnerChange(null)}>
                <X className="w-3 h-3" />
              </button>
            </span>
          )}
          {selectedInvestor && topInvestors && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-blue-500/20 border border-blue-500/30 rounded-md text-xs text-blue-400">
              Investor: {topInvestors.find((i: any) => i.slug === selectedInvestor)?.name || selectedInvestor}
              <button onClick={() => onInvestorChange(null)}>
                <X className="w-3 h-3" />
              </button>
            </span>
          )}
        </div>
      )}

      <ScrollArea className="flex-1">
        <div className="space-y-3 pr-2">
          {/* YC Partner filter */}
          {partners && partners.length > 0 && (
            <div>
              <button
                onClick={() => setShowPartners(!showPartners)}
                className="flex items-center justify-between w-full text-sm font-medium text-foreground/80 hover:text-foreground"
              >
                <span className="flex items-center gap-2">
                  <Filter className="w-3.5 h-3.5" />
                  YC Partner {selectedPartner && "(1)"}
                </span>
                {showPartners ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
              </button>

              {showPartners && (
                <div className="mt-2 max-h-48 overflow-y-auto space-y-1">
                  {partners.map((partner: any) => (
                    <button
                      key={partner.slug}
                      onClick={() => {
                        onTopOnlyChange(false);
                        onPartnerChange(selectedPartner === partner.slug ? null : partner.slug);
                      }}
                      className={`flex items-center gap-2 w-full text-xs py-0.5 cursor-pointer ${
                        selectedPartner === partner.slug
                          ? "text-green-400"
                          : "text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      <span className="flex-1 text-left truncate">{partner.name}</span>
                      <span className="text-muted-foreground/60">{partner.companyCount}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Investor filter */}
          {topInvestors && topInvestors.length > 0 && (
            <div>
              <button
                onClick={() => setShowInvestors(!showInvestors)}
                className="flex items-center justify-between w-full text-sm font-medium text-foreground/80 hover:text-foreground"
              >
                <span className="flex items-center gap-2">
                  <Filter className="w-3.5 h-3.5" />
                  Investor {selectedInvestor && "(1)"}
                </span>
                {showInvestors ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
              </button>

              {showInvestors && (
                <div className="mt-2 space-y-1.5">
                  <input
                    type="text"
                    placeholder="Search investors..."
                    value={investorSearch}
                    onChange={(e) => setInvestorSearch(e.target.value)}
                    className="w-full px-2 py-1 bg-muted/50 border border-border/50 rounded text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary/50"
                  />
                  <div className="max-h-48 overflow-y-auto space-y-1">
                    {filteredInvestors?.map((inv: any) => (
                      <button
                        key={inv.slug}
                        onClick={() => {
                          onTopOnlyChange(false);
                          onInvestorChange(selectedInvestor === inv.slug ? null : inv.slug);
                        }}
                        className={`flex items-center gap-2 w-full text-xs py-0.5 cursor-pointer ${
                          selectedInvestor === inv.slug
                            ? "text-blue-400"
                            : "text-muted-foreground hover:text-foreground"
                        }`}
                      >
                        <span className="flex-1 text-left truncate">{inv.name}</span>
                        <span className="text-muted-foreground/60">{inv.portfolioSize}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Batch filter */}
          <div>
            <button
              onClick={() => setShowBatches(!showBatches)}
              className="flex items-center justify-between w-full text-sm font-medium text-foreground/80 hover:text-foreground"
            >
              <span className="flex items-center gap-2">
                <Filter className="w-3.5 h-3.5" />
                Batch {selectedBatches.length > 0 && `(${selectedBatches.length})`}
              </span>
              {showBatches ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            </button>

            {showBatches && batches && (
              <div className="mt-2 max-h-48 overflow-y-auto space-y-1">
                {batches.map((batch: any) => (
                  <label
                    key={batch.key}
                    className="flex items-center gap-2 text-xs text-muted-foreground hover:text-foreground cursor-pointer py-0.5"
                  >
                    <input
                      type="checkbox"
                      checked={selectedBatches.includes(batch.key)}
                      onChange={() => toggleBatch(batch.key)}
                      className="rounded border-border accent-primary w-3.5 h-3.5"
                    />
                    <span className="flex-1">{batch.label}</span>
                    <span className="text-muted-foreground/60">{batch.companyCount}</span>
                  </label>
                ))}
              </div>
            )}
          </div>

          {/* Industry filter */}
          <div>
            <button
              onClick={() => setShowIndustries(!showIndustries)}
              className="flex items-center justify-between w-full text-sm font-medium text-foreground/80 hover:text-foreground"
            >
              <span className="flex items-center gap-2">
                <Filter className="w-3.5 h-3.5" />
                Industry {selectedIndustries.length > 0 && `(${selectedIndustries.length})`}
              </span>
              {showIndustries ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            </button>

            {showIndustries && industries && (
              <div className="mt-2 max-h-48 overflow-y-auto space-y-1">
                {industries.slice(0, 30).map((ind: any) => (
                  <label
                    key={ind.name}
                    className="flex items-center gap-2 text-xs text-muted-foreground hover:text-foreground cursor-pointer py-0.5"
                  >
                    <input
                      type="checkbox"
                      checked={selectedIndustries.includes(ind.name)}
                      onChange={() => toggleIndustry(ind.name)}
                      className="rounded border-border accent-primary w-3.5 h-3.5"
                    />
                    <span className="flex-1 truncate">{ind.name}</span>
                    <span className="text-muted-foreground/60">{ind.count}</span>
                  </label>
                ))}
              </div>
            )}
          </div>

          {/* Status filter */}
          <div>
            <button
              onClick={() => setShowStatuses(!showStatuses)}
              className="flex items-center justify-between w-full text-sm font-medium text-foreground/80 hover:text-foreground"
            >
              <span className="flex items-center gap-2">
                <Filter className="w-3.5 h-3.5" />
                Status {selectedStatuses.length > 0 && `(${selectedStatuses.length})`}
              </span>
              {showStatuses ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            </button>

            {showStatuses && statuses && (
              <div className="mt-2 space-y-1">
                {statuses.map((s: any) => (
                  <label
                    key={s.name}
                    className="flex items-center gap-2 text-xs text-muted-foreground hover:text-foreground cursor-pointer py-0.5"
                  >
                    <input
                      type="checkbox"
                      checked={selectedStatuses.includes(s.name)}
                      onChange={() => toggleStatus(s.name)}
                      className="rounded border-border accent-primary w-3.5 h-3.5"
                    />
                    <span className="flex-1">{s.name}</span>
                    <span className="text-muted-foreground/60">{s.count}</span>
                  </label>
                ))}
              </div>
            )}
          </div>
        </div>
      </ScrollArea>
    </div>
  );
}
