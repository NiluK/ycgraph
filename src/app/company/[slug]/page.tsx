"use client";

import { useQuery } from "convex/react";
import { api } from "../../../../convex/_generated/api";
import { use } from "react";
import Link from "next/link";
import { ArrowLeft, ExternalLink, Users, MapPin, Tag, Network } from "lucide-react";
import { Button } from "@/components/ui/button";

const STATUS_COLORS: Record<string, string> = {
  Active: "bg-yc-active",
  Public: "bg-yc-public",
  "Public Company": "bg-yc-public",
  Acquired: "bg-yc-acquired",
  Inactive: "bg-yc-inactive",
  Dead: "bg-yc-inactive",
};

export default function CompanyPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = use(params);
  const company = useQuery(api.companies.getBySlug, { slug });

  if (company === undefined) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-muted-foreground animate-pulse">Loading...</div>
      </div>
    );
  }

  if (!company) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-4">
        <p className="text-muted-foreground">Company not found.</p>
        <Link href="/graph">
          <Button variant="outline" size="sm">
            <ArrowLeft className="w-4 h-4 mr-2" />
            Back to Graph
          </Button>
        </Link>
      </div>
    );
  }

  const statusClass = STATUS_COLORS[company.status || ""] || "bg-muted-foreground";

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="border-b border-border/50 px-6 py-4">
        <div className="max-w-3xl mx-auto flex items-center justify-between">
          <Link href="/graph" className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground">
            <ArrowLeft className="w-4 h-4" />
            Back to Graph
          </Link>
          <Link href="/" className="flex items-center gap-2">
            <div className="w-6 h-6 rounded-md bg-primary flex items-center justify-center">
              <Network className="w-3.5 h-3.5 text-white" />
            </div>
            <span className="font-display text-sm font-bold">YCGraph</span>
          </Link>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-6 py-10 space-y-8">
        {/* Company header */}
        <div className="space-y-3">
          <div className="flex items-center gap-3">
            {company.logoUrl && (
              <img
                src={company.logoUrl}
                alt={company.name}
                className="w-12 h-12 rounded-lg bg-muted"
              />
            )}
            <div>
              <h1 className="font-display text-3xl font-bold">{company.name}</h1>
              <div className="flex items-center gap-3 mt-1">
                {company.status && (
                  <span className="flex items-center gap-1.5 text-sm text-muted-foreground">
                    <span className={`w-2 h-2 rounded-full ${statusClass}`} />
                    {company.status}
                  </span>
                )}
                {company.batchKey && (
                  <span className="text-sm text-muted-foreground font-mono">
                    {company.batchKey}
                  </span>
                )}
              </div>
            </div>
          </div>

          {company.oneLiner && (
            <p className="text-lg text-muted-foreground">{company.oneLiner}</p>
          )}
        </div>

        {/* Details grid */}
        <div className="grid grid-cols-2 gap-4">
          {company.industry && (
            <div className="flex items-center gap-2 text-sm">
              <Tag className="w-4 h-4 text-muted-foreground" />
              <span>{company.industry}</span>
            </div>
          )}
          {company.teamSize && (
            <div className="flex items-center gap-2 text-sm">
              <Users className="w-4 h-4 text-muted-foreground" />
              <span>{company.teamSize} employees</span>
            </div>
          )}
          {company.regions && company.regions.length > 0 && (
            <div className="flex items-center gap-2 text-sm col-span-2">
              <MapPin className="w-4 h-4 text-muted-foreground" />
              <span>{company.regions.join(", ")}</span>
            </div>
          )}
        </div>

        {/* Tags */}
        {company.tags && company.tags.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {company.tags.map((tag: string) => (
              <span
                key={tag}
                className="px-2.5 py-1 bg-muted/50 border border-border/50 rounded-md text-xs text-muted-foreground"
              >
                {tag}
              </span>
            ))}
          </div>
        )}

        {/* Long description */}
        {company.longDescription && (
          <div className="border-t border-border/30 pt-6">
            <p className="text-sm text-muted-foreground leading-relaxed whitespace-pre-wrap">
              {company.longDescription}
            </p>
          </div>
        )}

        {/* Links */}
        <div className="flex gap-3 pt-4">
          {company.website && (
            <Button variant="outline" asChild>
              <a href={company.website} target="_blank" rel="noopener noreferrer">
                <ExternalLink className="w-4 h-4 mr-2" />
                Website
              </a>
            </Button>
          )}
          <Button variant="outline" asChild>
            <a
              href={`https://www.ycombinator.com/companies/${company.slug}`}
              target="_blank"
              rel="noopener noreferrer"
            >
              <ExternalLink className="w-4 h-4 mr-2" />
              YC Profile
            </a>
          </Button>
        </div>
      </main>
    </div>
  );
}
