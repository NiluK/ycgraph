"use client";

import { useQuery } from "convex/react";
import { api } from "../../../convex/_generated/api";
import { Network, ArrowLeft, TrendingUp, BarChart3, Users, PieChart } from "lucide-react";
import Link from "next/link";

const STATUS_COLORS: Record<string, string> = {
  Active: "#F26522",
  Public: "#10b981",
  "Public Company": "#10b981",
  Acquired: "#6366f1",
  Inactive: "#6b7280",
  Unknown: "#4b5563",
};

export default function AnalyticsPage() {
  const analytics = useQuery(api.companies.getAnalyticsData);
  const topInvestors = useQuery(api.companies.getTopInvestors, { limit: 15 });
  const partners = useQuery(api.companies.getPartners);

  if (!analytics) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-muted-foreground animate-pulse">Loading analytics...</div>
      </div>
    );
  }

  const maxBatchCount = Math.max(...analytics.batchTrend.map((b: any) => b.count), 1);
  const maxIndustryCount = Math.max(...analytics.industryBreakdown.map((i: any) => i.count), 1);

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="h-12 border-b border-border/50 px-4 flex items-center justify-between bg-card/50 backdrop-blur-sm sticky top-0 z-20">
        <div className="flex items-center gap-4">
          <Link href="/" className="flex items-center gap-2">
            <div className="w-6 h-6 rounded-md bg-primary flex items-center justify-center">
              <Network className="w-3.5 h-3.5 text-white" />
            </div>
            <span className="font-display text-sm font-bold">YCGraph</span>
          </Link>
          <span className="text-muted-foreground/40">|</span>
          <span className="text-sm text-muted-foreground">Analytics</span>
        </div>
        <Link
          href="/graph"
          className="flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Back to Graph
        </Link>
      </header>

      <main className="max-w-6xl mx-auto px-6 py-8 space-y-8">
        {/* Summary stats */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <StatCard
            label="Total Companies"
            value={analytics.totalCompanies.toLocaleString()}
            icon={<BarChart3 className="w-4 h-4" />}
          />
          <StatCard
            label="Batches"
            value={analytics.batchTrend.length.toString()}
            icon={<TrendingUp className="w-4 h-4" />}
          />
          <StatCard
            label="Industries"
            value={analytics.industryBreakdown.length.toString()}
            icon={<PieChart className="w-4 h-4" />}
          />
          <StatCard
            label="Investors Tracked"
            value={topInvestors?.length.toString() || "0"}
            icon={<Users className="w-4 h-4" />}
          />
        </div>

        {/* Batch Trend */}
        <section className="bg-card/50 border border-border/30 rounded-xl p-6">
          <h2 className="text-lg font-semibold mb-4">Companies per Batch</h2>
          <div className="flex items-end gap-[2px] h-48 overflow-x-auto">
            {analytics.batchTrend.map((batch: any) => {
              const height = (batch.count / maxBatchCount) * 100;
              return (
                <div key={batch.key} className="flex flex-col items-center flex-shrink-0 group" style={{ minWidth: 12 }}>
                  <div className="relative flex-1 w-full flex items-end">
                    <div
                      className="w-full bg-primary/70 hover:bg-primary rounded-t transition-colors"
                      style={{ height: `${height}%`, minHeight: 2 }}
                    />
                  </div>
                  <div className="opacity-0 group-hover:opacity-100 absolute -mt-6 px-1.5 py-0.5 bg-card border border-border rounded text-[10px] text-foreground pointer-events-none whitespace-nowrap z-10">
                    {batch.label}: {batch.count}
                  </div>
                </div>
              );
            })}
          </div>
          <div className="flex justify-between mt-2">
            <span className="text-[10px] text-muted-foreground">
              {analytics.batchTrend[0]?.label}
            </span>
            <span className="text-[10px] text-muted-foreground">
              {analytics.batchTrend[analytics.batchTrend.length - 1]?.label}
            </span>
          </div>
        </section>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Industry Breakdown */}
          <section className="bg-card/50 border border-border/30 rounded-xl p-6">
            <h2 className="text-lg font-semibold mb-4">Top Industries</h2>
            <div className="space-y-2">
              {analytics.industryBreakdown.map((ind: any) => (
                <div key={ind.name} className="flex items-center gap-3">
                  <span className="text-xs text-muted-foreground w-32 truncate shrink-0">{ind.name}</span>
                  <div className="flex-1 h-4 bg-muted/30 rounded overflow-hidden">
                    <div
                      className="h-full bg-primary/60 rounded"
                      style={{ width: `${(ind.count / maxIndustryCount) * 100}%` }}
                    />
                  </div>
                  <span className="text-xs text-muted-foreground w-10 text-right">{ind.count}</span>
                </div>
              ))}
            </div>
          </section>

          {/* Status Breakdown */}
          <section className="bg-card/50 border border-border/30 rounded-xl p-6">
            <h2 className="text-lg font-semibold mb-4">Company Status</h2>
            <div className="space-y-3">
              {analytics.statusBreakdown.map((status: any) => {
                const pct = Math.round((status.count / analytics.totalCompanies) * 100);
                const color = STATUS_COLORS[status.name] || "#4b5563";
                return (
                  <div key={status.name} className="flex items-center gap-3">
                    <div className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: color }} />
                    <span className="text-sm text-muted-foreground flex-1">{status.name}</span>
                    <span className="text-sm text-foreground font-medium">{status.count.toLocaleString()}</span>
                    <span className="text-xs text-muted-foreground w-10 text-right">{pct}%</span>
                  </div>
                );
              })}
            </div>
          </section>
        </div>

        {/* Success Rates by Vintage */}
        <section className="bg-card/50 border border-border/30 rounded-xl p-6">
          <h2 className="text-lg font-semibold mb-4">Success Rates by Batch Year</h2>
          <div className="overflow-x-auto">
            <div className="flex items-end gap-1 h-40 min-w-[600px]">
              {analytics.successRates.map((yr: any) => {
                const total = yr.total;
                if (total === 0) return null;
                return (
                  <div
                    key={yr.year}
                    className="flex flex-col items-center flex-1 group relative"
                  >
                    <div className="w-full flex flex-col items-stretch h-32">
                      <div
                        className="bg-[#6b7280]"
                        style={{ height: `${(yr.inactive / total) * 100}%` }}
                      />
                      <div
                        className="bg-[#6366f1]"
                        style={{ height: `${(yr.acquired / total) * 100}%` }}
                      />
                      <div
                        className="bg-[#10b981]"
                        style={{ height: `${(yr.public / total) * 100}%` }}
                      />
                      <div
                        className="bg-[#F26522]"
                        style={{ height: `${(yr.active / total) * 100}%` }}
                      />
                    </div>
                    <span className="text-[9px] text-muted-foreground mt-1">{yr.year}</span>
                    <div className="opacity-0 group-hover:opacity-100 absolute -top-8 px-1.5 py-0.5 bg-card border border-border rounded text-[10px] text-foreground pointer-events-none whitespace-nowrap z-10">
                      {yr.year}: {yr.activeRate}% active, {yr.acquiredRate}% acquired
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
          <div className="flex items-center gap-4 mt-3">
            <div className="flex items-center gap-1.5">
              <div className="w-3 h-3 rounded bg-[#F26522]" />
              <span className="text-[10px] text-muted-foreground">Active</span>
            </div>
            <div className="flex items-center gap-1.5">
              <div className="w-3 h-3 rounded bg-[#10b981]" />
              <span className="text-[10px] text-muted-foreground">Public</span>
            </div>
            <div className="flex items-center gap-1.5">
              <div className="w-3 h-3 rounded bg-[#6366f1]" />
              <span className="text-[10px] text-muted-foreground">Acquired</span>
            </div>
            <div className="flex items-center gap-1.5">
              <div className="w-3 h-3 rounded bg-[#6b7280]" />
              <span className="text-[10px] text-muted-foreground">Inactive</span>
            </div>
          </div>
        </section>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Top Investors */}
          {topInvestors && topInvestors.length > 0 && (
            <section className="bg-card/50 border border-border/30 rounded-xl p-6">
              <h2 className="text-lg font-semibold mb-4">Top Investors in YC Companies</h2>
              <div className="space-y-2">
                {topInvestors.map((inv: any, i: number) => (
                  <div key={inv.slug} className="flex items-center gap-3">
                    <span className="text-xs text-muted-foreground/50 w-5 text-right">{i + 1}</span>
                    <span className="text-sm text-foreground flex-1 truncate">{inv.name}</span>
                    <span className="text-sm text-primary font-medium">{inv.portfolioSize}</span>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* YC Partners */}
          {partners && partners.length > 0 && (
            <section className="bg-card/50 border border-border/30 rounded-xl p-6">
              <h2 className="text-lg font-semibold mb-4">YC Group Partners</h2>
              <div className="space-y-2">
                {partners.slice(0, 15).map((partner: any, i: number) => (
                  <div key={partner.slug} className="flex items-center gap-3">
                    <span className="text-xs text-muted-foreground/50 w-5 text-right">{i + 1}</span>
                    <span className="text-sm text-foreground flex-1 truncate">{partner.name}</span>
                    <span className="text-sm text-green-400 font-medium">{partner.companyCount}</span>
                  </div>
                ))}
              </div>
            </section>
          )}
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

function StatCard({ label, value, icon }: { label: string; value: string; icon: React.ReactNode }) {
  return (
    <div className="bg-card/50 border border-border/30 rounded-xl p-4">
      <div className="flex items-center gap-2 text-muted-foreground mb-1">
        {icon}
        <span className="text-xs">{label}</span>
      </div>
      <span className="text-2xl font-bold text-foreground">{value}</span>
    </div>
  );
}
