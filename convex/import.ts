import { v } from "convex/values";
import { action, internalMutation } from "./_generated/server";
import { internal } from "./_generated/api";

function normalizeBatch(batch: string | null | undefined): { key: string; label: string; year: number; season: string } | null {
  if (!batch) return null;

  // Handle formats like "W24", "S23", "Winter 2024", "Summer 2023", "IK12"
  const shortMatch = batch.match(/^([SWFI])\s*(\d{2})$/i);
  if (shortMatch) {
    const seasonLetter = shortMatch[1].toUpperCase();
    const yearShort = parseInt(shortMatch[2]);
    const year = yearShort >= 50 ? 1900 + yearShort : 2000 + yearShort;
    const seasonMap: Record<string, string> = { W: "Winter", S: "Summer", F: "Fall", I: "IK" };
    const season = seasonMap[seasonLetter] || seasonLetter;
    return { key: `${seasonLetter}${shortMatch[2]}`, label: `${season} ${year}`, year, season };
  }

  const longMatch = batch.match(/^(Winter|Summer|Fall|Spring|IK)\s+(\d{4})$/i);
  if (longMatch) {
    const season = longMatch[1];
    const year = parseInt(longMatch[2]);
    const letterMap: Record<string, string> = { winter: "W", summer: "S", fall: "F", spring: "S", ik: "I" };
    const letter = letterMap[season.toLowerCase()] || season[0].toUpperCase();
    const shortYear = String(year).slice(-2);
    return { key: `${letter}${shortYear}`, label: `${season} ${year}`, year, season };
  }

  // Fallback — use as-is
  return { key: batch, label: batch, year: 0, season: "Unknown" };
}

export const upsertCompanyBatch = internalMutation({
  args: {
    companies: v.array(v.object({
      name: v.string(),
      slug: v.string(),
      batch: v.optional(v.string()),
      status: v.optional(v.string()),
      industry: v.optional(v.string()),
      industries: v.optional(v.array(v.string())),
      tags: v.optional(v.array(v.string())),
      regions: v.optional(v.array(v.string())),
      teamSize: v.optional(v.number()),
      topCompany: v.optional(v.boolean()),
      oneLiner: v.optional(v.string()),
      longDescription: v.optional(v.string()),
      logoUrl: v.optional(v.string()),
      website: v.optional(v.string()),
      batchKey: v.optional(v.string()),
      stage: v.optional(v.string()),
      subindustry: v.optional(v.string()),
      allLocations: v.optional(v.array(v.string())),
      formerNames: v.optional(v.array(v.string())),
      launchedAt: v.optional(v.string()),
      ycUrl: v.optional(v.string()),
      foundedYear: v.optional(v.number()),
    })),
  },
  handler: async (ctx, args) => {
    let inserted = 0;
    let updated = 0;

    for (const company of args.companies) {
      const existing = await ctx.db
        .query("companies")
        .withIndex("by_slug", (q) => q.eq("slug", company.slug))
        .first();

      if (existing) {
        await ctx.db.patch(existing._id, company);
        updated++;
      } else {
        await ctx.db.insert("companies", company);
        inserted++;
      }
    }

    return { inserted, updated };
  },
});

export const refreshBatchMetadata = internalMutation({
  args: {},
  handler: async (ctx) => {
    // Clear existing batches
    const existingBatches = await ctx.db.query("batches").collect();
    for (const batch of existingBatches) {
      await ctx.db.delete(batch._id);
    }

    // Aggregate from companies
    const companies = await ctx.db.query("companies").collect();
    const batchCounts: Record<string, { label: string; year: number; season: string; count: number }> = {};

    for (const company of companies) {
      if (company.batchKey) {
        if (!batchCounts[company.batchKey]) {
          const normalized = normalizeBatch(company.batch || company.batchKey);
          batchCounts[company.batchKey] = {
            label: normalized?.label || company.batchKey,
            year: normalized?.year || 0,
            season: normalized?.season || "Unknown",
            count: 0,
          };
        }
        batchCounts[company.batchKey].count++;
      }
    }

    for (const [key, data] of Object.entries(batchCounts)) {
      await ctx.db.insert("batches", {
        key,
        label: data.label,
        companyCount: data.count,
        year: data.year,
        season: data.season,
      });
    }

    return { batchCount: Object.keys(batchCounts).length };
  },
});

export const updateImportJob = internalMutation({
  args: {
    jobId: v.id("importJobs"),
    status: v.optional(v.string()),
    progress: v.optional(v.number()),
    processedItems: v.optional(v.number()),
    errorMessage: v.optional(v.string()),
    completedAt: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const { jobId, ...updates } = args;
    const filtered = Object.fromEntries(Object.entries(updates).filter(([, v]) => v !== undefined));
    if (Object.keys(filtered).length > 0) {
      await ctx.db.patch(jobId, filtered);
    }
  },
});

export const createImportJob = internalMutation({
  args: {
    type: v.string(),
    totalItems: v.number(),
  },
  handler: async (ctx, args) => {
    return await ctx.db.insert("importJobs", {
      type: args.type,
      status: "running",
      progress: 0,
      totalItems: args.totalItems,
      processedItems: 0,
      createdAt: Date.now(),
    });
  },
});

export const importCompanies = action({
  args: {},
  handler: async (ctx) => {
    const response = await fetch("https://yc-oss.github.io/api/companies/all.json");
    if (!response.ok) {
      throw new Error(`Failed to fetch YC data: ${response.status}`);
    }

    const data: any[] = await response.json();
    const totalItems = data.length;

    const jobId = await ctx.runMutation(internal.import.createImportJob, {
      type: "companies",
      totalItems,
    });

    const BATCH_SIZE = 100;
    let processedItems = 0;

    for (let i = 0; i < data.length; i += BATCH_SIZE) {
      const chunk = data.slice(i, i + BATCH_SIZE);

      const companies = chunk.map((item: any) => {
        const normalized = normalizeBatch(item.batch);
        return {
          name: item.name || "Unknown",
          slug: item.slug || item.name?.toLowerCase().replace(/\s+/g, "-") || `company-${i}`,
          batch: item.batch || undefined,
          batchKey: normalized?.key || undefined,
          status: item.status || undefined,
          industry: item.industry || undefined,
          industries: item.industries || undefined,
          tags: item.tags || undefined,
          regions: item.regions || undefined,
          teamSize: typeof item.team_size === "number" ? item.team_size : undefined,
          topCompany: item.top_company === true ? true : undefined,
          oneLiner: item.one_liner || undefined,
          longDescription: item.long_description || undefined,
          logoUrl: item.small_logo_url || item.logo_url || undefined,
          website: item.website || undefined,
          stage: item.stage || undefined,
          subindustry: item.subindustry || undefined,
          allLocations: item.all_locations || undefined,
          formerNames: item.former_names || undefined,
          launchedAt: item.launched_at || undefined,
          ycUrl: item.url || undefined,
          foundedYear: typeof item.founded_year === "number" ? item.founded_year : undefined,
        };
      });

      await ctx.runMutation(internal.import.upsertCompanyBatch, { companies });

      processedItems += chunk.length;
      const progress = Math.round((processedItems / totalItems) * 100);

      await ctx.runMutation(internal.import.updateImportJob, {
        jobId,
        progress,
        processedItems,
      });
    }

    // Refresh batch metadata
    await ctx.runMutation(internal.import.refreshBatchMetadata, {});

    await ctx.runMutation(internal.import.updateImportJob, {
      jobId,
      status: "completed",
      progress: 100,
      processedItems: totalItems,
      completedAt: Date.now(),
    });

    return { imported: totalItems };
  },
});
