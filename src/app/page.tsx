"use client";

import Link from "next/link";
import { useQuery } from "convex/react";
import { api } from "../../convex/_generated/api";
import { ArrowRight, Network, Users, DollarSign, BarChart3, Search } from "lucide-react";

export default function LandingPage() {
  const totalCount = useQuery(api.companies.getTotalCount);
  const topInvestors = useQuery(api.companies.getTopInvestors, { limit: 3 });

  return (
    <div className="min-h-screen bg-background flex flex-col">
      {/* Header */}
      <header className="border-b border-border/50 px-6 py-4">
        <div className="max-w-6xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-primary flex items-center justify-center">
              <Network className="w-4.5 h-4.5 text-white" />
            </div>
            <span className="font-display text-lg font-bold">YCGraph</span>
          </div>
          <div className="flex items-center gap-4">
            <Link
              href="/analytics"
              className="text-sm text-muted-foreground hover:text-foreground transition-colors"
            >
              Analytics
            </Link>
            <Link
              href="/graph"
              className="text-sm text-muted-foreground hover:text-foreground transition-colors"
            >
              Open Graph
            </Link>
          </div>
        </div>
      </header>

      {/* Hero */}
      <main className="flex-1 flex items-center justify-center px-6">
        <div className="max-w-2xl text-center space-y-8">
          <div className="space-y-4">
            <h1 className="font-display text-5xl md:text-6xl font-bold tracking-tight">
              The YC Ecosystem,{" "}
              <span className="text-primary text-glow-orange">Visualized</span>
            </h1>
            <p className="text-lg text-muted-foreground max-w-lg mx-auto leading-relaxed">
              Explore {totalCount ? totalCount.toLocaleString() : "5,600"}+ Y Combinator companies
              through founder networks, investor connections, and batch analytics.
            </p>
          </div>

          {/* Live stats */}
          {totalCount && (
            <div className="flex items-center justify-center gap-6 text-sm text-muted-foreground">
              <span>
                <span className="text-foreground font-medium">{totalCount.toLocaleString()}</span> companies
              </span>
              {topInvestors && topInvestors.length > 0 && (
                <span>
                  <span className="text-foreground font-medium">{topInvestors.length}+</span> investors tracked
                </span>
              )}
            </div>
          )}

          <div className="flex items-center justify-center gap-3">
            <Link
              href="/graph"
              className="inline-flex items-center gap-2 px-6 py-3 bg-primary text-primary-foreground font-medium rounded-lg hover:opacity-90 transition-opacity glow-orange-sm"
            >
              Explore the Graph
              <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              href="/analytics"
              className="inline-flex items-center gap-2 px-6 py-3 border border-border/50 text-foreground font-medium rounded-lg hover:bg-card/50 transition-colors"
            >
              View Analytics
              <BarChart3 className="w-4 h-4" />
            </Link>
          </div>

          {/* Feature highlights */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-8">
            <div className="p-4 bg-card/50 border border-border/30 rounded-xl text-left">
              <Users className="w-5 h-5 text-primary mb-2" />
              <h3 className="text-sm font-medium">Founder Networks</h3>
              <p className="text-xs text-muted-foreground mt-1">
                Discover serial founders connecting multiple YC companies across batches.
              </p>
            </div>
            <div className="p-4 bg-card/50 border border-border/30 rounded-xl text-left">
              <DollarSign className="w-5 h-5 text-primary mb-2" />
              <h3 className="text-sm font-medium">Investor Connections</h3>
              <p className="text-xs text-muted-foreground mt-1">
                See which VCs share portfolios across YC companies. Filter by investor.
              </p>
            </div>
            <div className="p-4 bg-card/50 border border-border/30 rounded-xl text-left">
              <BarChart3 className="w-5 h-5 text-primary mb-2" />
              <h3 className="text-sm font-medium">Batch Analytics</h3>
              <p className="text-xs text-muted-foreground mt-1">
                Track YC trends over time: batch sizes, industry evolution, success rates.
              </p>
            </div>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="border-t border-border/30 px-6 py-4 text-center">
        <p className="text-xs text-muted-foreground">
          Data from{" "}
          <a
            href="https://www.ycombinator.com/companies"
            target="_blank"
            rel="noopener noreferrer"
            className="text-primary hover:underline"
          >
            Y Combinator
          </a>
          . Not affiliated with or endorsed by YC.
        </p>
      </footer>
    </div>
  );
}
