import { v } from "convex/values";
import { query } from "./_generated/server";

export const getGraphData = query({
  args: {
    batchKeys: v.optional(v.array(v.string())),
    industries: v.optional(v.array(v.string())),
    statuses: v.optional(v.array(v.string())),
    topOnly: v.optional(v.boolean()),
    searchQuery: v.optional(v.string()),
    edgeTypes: v.optional(v.array(v.string())),
    investorSlug: v.optional(v.string()),
    partnerSlug: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    let companies: any[];

    // If filtering by partner, use index
    if (args.partnerSlug) {
      companies = await ctx.db
        .query("companies")
        .withIndex("by_yc_partner", (q) => q.eq("ycPartnerSlug", args.partnerSlug!))
        .collect();
    } else if (args.searchQuery && args.searchQuery.trim()) {
      companies = await ctx.db
        .query("companies")
        .withSearchIndex("search_name", (q) => q.search("name", args.searchQuery!))
        .take(100);
    } else if (args.topOnly !== false && !args.batchKeys?.length && !args.industries?.length && !args.statuses?.length && !args.investorSlug) {
      companies = await ctx.db
        .query("companies")
        .withIndex("by_top_company", (q) => q.eq("topCompany", true))
        .collect();
    } else if (args.batchKeys?.length === 1) {
      companies = await ctx.db
        .query("companies")
        .withIndex("by_batch_key", (q) => q.eq("batchKey", args.batchKeys![0]))
        .collect();
    } else {
      companies = await ctx.db.query("companies").collect();
    }

    // If filtering by investor, get connected company IDs first
    if (args.investorSlug) {
      const investor = await ctx.db
        .query("investors")
        .withIndex("by_slug", (q) => q.eq("slug", args.investorSlug!))
        .first();

      if (investor) {
        const edges = await ctx.db
          .query("investorCompanyEdges")
          .withIndex("by_investor", (q) => q.eq("investorId", investor._id))
          .collect();
        const investorCompanyIds = new Set(edges.map((e) => e.companyId));
        companies = companies.filter((c) => investorCompanyIds.has(c._id));
      } else {
        companies = [];
      }
    }

    // Apply filters
    if (args.batchKeys?.length && args.batchKeys.length > 1) {
      const batchSet = new Set(args.batchKeys);
      companies = companies.filter((c) => c.batchKey && batchSet.has(c.batchKey));
    }

    if (args.industries?.length) {
      const industrySet = new Set(args.industries);
      companies = companies.filter((c) => c.industry && industrySet.has(c.industry));
    }

    if (args.statuses?.length) {
      const statusSet = new Set(args.statuses);
      companies = companies.filter((c) => c.status && statusSet.has(c.status));
    }

    // Build nodes
    const nodes = companies.map((c) => ({
      id: c._id,
      name: c.name,
      slug: c.slug,
      batch: c.batchKey || c.batch || null,
      status: c.status || null,
      industry: c.industry || null,
      topCompany: c.topCompany || false,
      oneLiner: c.oneLiner || null,
      logoUrl: c.logoUrl || null,
      teamSize: c.teamSize || null,
      partnerSlug: c.ycPartnerSlug || null,
      stage: c.stage || null,
    }));

    const companyIdSet = new Set(nodes.map((n) => n.id));
    const activeEdgeTypes = new Set(args.edgeTypes || ["founder", "coinvestor", "acquisition", "partner", "batch"]);
    const links: { source: string; target: string; type: string }[] = [];

    // 1. Founder links (serial founders connecting companies)
    if (activeEdgeTypes.has("founder")) {
      const founderEdges = await ctx.db.query("founderCompanyEdges").collect();
      const founderToCompanies: Record<string, string[]> = {};

      for (const edge of founderEdges) {
        if (!companyIdSet.has(edge.companyId)) continue;
        if (!founderToCompanies[edge.founderId]) founderToCompanies[edge.founderId] = [];
        founderToCompanies[edge.founderId].push(edge.companyId);
      }

      for (const [, companyIds] of Object.entries(founderToCompanies)) {
        if (companyIds.length < 2) continue;
        for (let i = 0; i < companyIds.length; i++) {
          for (let j = i + 1; j < companyIds.length; j++) {
            links.push({ source: companyIds[i], target: companyIds[j], type: "founder" });
          }
        }
      }
    }

    // 2. Co-investor links (shared investor between two companies)
    if (activeEdgeTypes.has("coinvestor")) {
      const investorEdges = await ctx.db.query("investorCompanyEdges").collect();
      const investorToCompanies: Record<string, string[]> = {};

      for (const edge of investorEdges) {
        if (!companyIdSet.has(edge.companyId)) continue;
        if (!investorToCompanies[edge.investorId]) investorToCompanies[edge.investorId] = [];
        investorToCompanies[edge.investorId].push(edge.companyId);
      }

      for (const [, companyIds] of Object.entries(investorToCompanies)) {
        if (companyIds.length < 2) continue;
        for (let i = 0; i < companyIds.length; i++) {
          for (let j = i + 1; j < companyIds.length; j++) {
            links.push({ source: companyIds[i], target: companyIds[j], type: "coinvestor" });
          }
        }
      }
    }

    // 3. Acquisition links
    if (activeEdgeTypes.has("acquisition")) {
      const acquisitions = await ctx.db.query("acquisitions").collect();
      for (const acq of acquisitions) {
        if (companyIdSet.has(acq.acquirerId) && companyIdSet.has(acq.acquiredId)) {
          links.push({ source: acq.acquirerId, target: acq.acquiredId, type: "acquisition" });
        }
      }
    }

    // 4. Partner links (same YC group partner)
    if (activeEdgeTypes.has("partner")) {
      const partnerGroups: Record<string, string[]> = {};
      for (const node of nodes) {
        if (node.partnerSlug) {
          if (!partnerGroups[node.partnerSlug]) partnerGroups[node.partnerSlug] = [];
          partnerGroups[node.partnerSlug].push(node.id);
        }
      }

      for (const [, ids] of Object.entries(partnerGroups)) {
        if (ids.length < 2 || ids.length > 100) continue;
        // Limit partner links to avoid explosion
        const limit = Math.min(ids.length, 30);
        for (let i = 0; i < limit; i++) {
          for (let j = i + 1; j < limit; j++) {
            links.push({ source: ids[i], target: ids[j], type: "partner" });
          }
        }
      }
    }

    // 5. Batch links (only when batch filter is active)
    if (activeEdgeTypes.has("batch") && args.batchKeys?.length) {
      const batchGroups: Record<string, string[]> = {};
      for (const node of nodes) {
        if (node.batch) {
          if (!batchGroups[node.batch]) batchGroups[node.batch] = [];
          batchGroups[node.batch].push(node.id);
        }
      }

      for (const [, ids] of Object.entries(batchGroups)) {
        if (ids.length > 200) continue;
        for (let i = 0; i < ids.length && i < 50; i++) {
          for (let j = i + 1; j < ids.length && j < 50; j++) {
            links.push({ source: ids[i], target: ids[j], type: "batch" });
          }
        }
      }
    }

    return { nodes, links };
  },
});
