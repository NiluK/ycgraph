import { v } from "convex/values";
import { query } from "./_generated/server";

export const getBySlug = query({
  args: { slug: v.string() },
  handler: async (ctx, args) => {
    return await ctx.db
      .query("companies")
      .withIndex("by_slug", (q) => q.eq("slug", args.slug))
      .first();
  },
});

export const search = query({
  args: { query: v.string(), limit: v.optional(v.number()) },
  handler: async (ctx, args) => {
    const limit = args.limit || 20;
    const results = await ctx.db
      .query("companies")
      .withSearchIndex("search_name", (q) => q.search("name", args.query))
      .take(limit);
    return results;
  },
});

export const getTopCompanies = query({
  args: {},
  handler: async (ctx) => {
    return await ctx.db
      .query("companies")
      .withIndex("by_top_company", (q) => q.eq("topCompany", true))
      .collect();
  },
});

export const getBatches = query({
  args: {},
  handler: async (ctx) => {
    const batches = await ctx.db.query("batches").collect();
    return batches.sort((a, b) => {
      if (b.year !== a.year) return b.year - a.year;
      const seasonOrder: Record<string, number> = { Winter: 0, Spring: 1, Summer: 2, Fall: 3, IK: 4 };
      return (seasonOrder[b.season] || 0) - (seasonOrder[a.season] || 0);
    });
  },
});

export const getByBatchKey = query({
  args: { batchKey: v.string() },
  handler: async (ctx, args) => {
    return await ctx.db
      .query("companies")
      .withIndex("by_batch_key", (q) => q.eq("batchKey", args.batchKey))
      .collect();
  },
});

export const getIndustries = query({
  args: {},
  handler: async (ctx) => {
    const companies = await ctx.db.query("companies").collect();
    const industryCounts: Record<string, number> = {};
    for (const company of companies) {
      if (company.industry) {
        industryCounts[company.industry] = (industryCounts[company.industry] || 0) + 1;
      }
    }
    return Object.entries(industryCounts)
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count);
  },
});

export const getStatuses = query({
  args: {},
  handler: async (ctx) => {
    const companies = await ctx.db.query("companies").collect();
    const statusCounts: Record<string, number> = {};
    for (const company of companies) {
      const status = company.status || "Unknown";
      statusCounts[status] = (statusCounts[status] || 0) + 1;
    }
    return Object.entries(statusCounts)
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count);
  },
});

export const getTotalCount = query({
  args: {},
  handler: async (ctx) => {
    const companies = await ctx.db.query("companies").collect();
    return companies.length;
  },
});

// --- New queries ---

export const getFounders = query({
  args: { companyId: v.id("companies") },
  handler: async (ctx, args) => {
    const edges = await ctx.db
      .query("founderCompanyEdges")
      .withIndex("by_company", (q) => q.eq("companyId", args.companyId))
      .collect();

    const founders = [];
    for (const edge of edges) {
      const founder = await ctx.db.get(edge.founderId);
      if (founder) founders.push(founder);
    }
    return founders;
  },
});

export const getFundingRounds = query({
  args: { companyId: v.id("companies") },
  handler: async (ctx, args) => {
    const rounds = await ctx.db
      .query("fundingRounds")
      .withIndex("by_company", (q) => q.eq("companyId", args.companyId))
      .collect();

    // Enrich with investor names
    const enrichedRounds = [];
    for (const round of rounds) {
      const investorEdges = await ctx.db
        .query("investorCompanyEdges")
        .withIndex("by_company", (q) => q.eq("companyId", args.companyId))
        .filter((q) => q.eq(q.field("roundType"), round.roundType))
        .collect();

      const investors = [];
      for (const edge of investorEdges) {
        const investor = await ctx.db.get(edge.investorId);
        if (investor) {
          investors.push({ name: investor.name, slug: investor.slug, isLead: edge.isLead });
        }
      }

      enrichedRounds.push({ ...round, investors });
    }

    return enrichedRounds.sort((a, b) => {
      if (a.date && b.date) return b.date.localeCompare(a.date);
      return 0;
    });
  },
});

export const getConnections = query({
  args: { companyId: v.id("companies") },
  handler: async (ctx, args) => {
    const connections: { company: { name: string; slug: string; id: string }; edgeType: string }[] = [];

    // Founder connections
    const founderEdges = await ctx.db
      .query("founderCompanyEdges")
      .withIndex("by_company", (q) => q.eq("companyId", args.companyId))
      .collect();

    for (const edge of founderEdges) {
      const otherEdges = await ctx.db
        .query("founderCompanyEdges")
        .withIndex("by_founder", (q) => q.eq("founderId", edge.founderId))
        .collect();

      for (const otherEdge of otherEdges) {
        if (otherEdge.companyId === args.companyId) continue;
        const company = await ctx.db.get(otherEdge.companyId);
        if (company) {
          connections.push({
            company: { name: company.name, slug: company.slug, id: company._id },
            edgeType: "founder",
          });
        }
      }
    }

    // Investor connections
    const investorEdges = await ctx.db
      .query("investorCompanyEdges")
      .withIndex("by_company", (q) => q.eq("companyId", args.companyId))
      .collect();

    for (const edge of investorEdges) {
      const otherEdges = await ctx.db
        .query("investorCompanyEdges")
        .withIndex("by_investor", (q) => q.eq("investorId", edge.investorId))
        .collect();

      for (const otherEdge of otherEdges) {
        if (otherEdge.companyId === args.companyId) continue;
        const company = await ctx.db.get(otherEdge.companyId);
        if (company) {
          connections.push({
            company: { name: company.name, slug: company.slug, id: company._id },
            edgeType: "coinvestor",
          });
        }
      }
    }

    // Acquisition connections
    const acquiredBy = await ctx.db
      .query("acquisitions")
      .withIndex("by_acquired", (q) => q.eq("acquiredId", args.companyId))
      .collect();
    for (const acq of acquiredBy) {
      const company = await ctx.db.get(acq.acquirerId);
      if (company) {
        connections.push({
          company: { name: company.name, slug: company.slug, id: company._id },
          edgeType: "acquisition",
        });
      }
    }

    const acquired = await ctx.db
      .query("acquisitions")
      .withIndex("by_acquirer", (q) => q.eq("acquirerId", args.companyId))
      .collect();
    for (const acq of acquired) {
      const company = await ctx.db.get(acq.acquiredId);
      if (company) {
        connections.push({
          company: { name: company.name, slug: company.slug, id: company._id },
          edgeType: "acquisition",
        });
      }
    }

    // Deduplicate
    const seen = new Set<string>();
    return connections.filter((c) => {
      const key = `${c.company.id}-${c.edgeType}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  },
});

export const getPartners = query({
  args: {},
  handler: async (ctx) => {
    const partners = await ctx.db.query("ycPartners").collect();

    const enriched = [];
    for (const partner of partners) {
      const companies = await ctx.db
        .query("companies")
        .withIndex("by_yc_partner", (q) => q.eq("ycPartnerSlug", partner.slug))
        .collect();
      enriched.push({
        ...partner,
        companyCount: companies.length,
      });
    }

    return enriched.sort((a, b) => b.companyCount - a.companyCount);
  },
});

export const getTopInvestors = query({
  args: { limit: v.optional(v.number()) },
  handler: async (ctx, args) => {
    const limit = args.limit || 20;
    const investors = await ctx.db.query("investors").collect();

    const enriched = [];
    for (const investor of investors) {
      const edges = await ctx.db
        .query("investorCompanyEdges")
        .withIndex("by_investor", (q) => q.eq("investorId", investor._id))
        .collect();
      enriched.push({
        name: investor.name,
        slug: investor.slug,
        type: investor.type,
        portfolioSize: edges.length,
      });
    }

    return enriched
      .sort((a, b) => b.portfolioSize - a.portfolioSize)
      .slice(0, limit);
  },
});

export const getAnalyticsData = query({
  args: {},
  handler: async (ctx) => {
    const companies = await ctx.db.query("companies").collect();
    const batches = await ctx.db.query("batches").collect();

    // Batch trend — companies per batch over time
    const batchTrend = batches
      .sort((a, b) => {
        if (a.year !== b.year) return a.year - b.year;
        const seasonOrder: Record<string, number> = { Winter: 0, Spring: 1, Summer: 2, Fall: 3, IK: 4 };
        return (seasonOrder[a.season] || 0) - (seasonOrder[b.season] || 0);
      })
      .filter((b) => b.year >= 2005)
      .map((b) => ({ key: b.key, label: b.label, count: b.companyCount, year: b.year }));

    // Industry breakdown
    const industryCounts: Record<string, number> = {};
    for (const c of companies) {
      if (c.industry) {
        industryCounts[c.industry] = (industryCounts[c.industry] || 0) + 1;
      }
    }
    const industryBreakdown = Object.entries(industryCounts)
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 15);

    // Status breakdown
    const statusCounts: Record<string, number> = {};
    for (const c of companies) {
      const status = c.status || "Unknown";
      statusCounts[status] = (statusCounts[status] || 0) + 1;
    }
    const statusBreakdown = Object.entries(statusCounts)
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count);

    // Success rates by batch vintage (year)
    const yearStats: Record<number, { active: number; acquired: number; public: number; inactive: number; total: number }> = {};
    for (const c of companies) {
      const batch = batches.find((b) => b.key === c.batchKey);
      if (!batch || batch.year < 2005) continue;
      if (!yearStats[batch.year]) {
        yearStats[batch.year] = { active: 0, acquired: 0, public: 0, inactive: 0, total: 0 };
      }
      yearStats[batch.year].total++;
      const status = (c.status || "").toLowerCase();
      if (status === "active") yearStats[batch.year].active++;
      else if (status === "acquired") yearStats[batch.year].acquired++;
      else if (status === "public" || status === "public company") yearStats[batch.year].public++;
      else yearStats[batch.year].inactive++;
    }
    const successRates = Object.entries(yearStats)
      .map(([year, stats]) => ({
        year: parseInt(year),
        ...stats,
        activeRate: Math.round((stats.active / stats.total) * 100),
        acquiredRate: Math.round((stats.acquired / stats.total) * 100),
        publicRate: Math.round((stats.public / stats.total) * 100),
      }))
      .sort((a, b) => a.year - b.year);

    return {
      totalCompanies: companies.length,
      batchTrend,
      industryBreakdown,
      statusBreakdown,
      successRates,
    };
  },
});
