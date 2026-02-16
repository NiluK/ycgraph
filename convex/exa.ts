import { v } from "convex/values";
import { action, internalAction, internalMutation, internalQuery } from "./_generated/server";
import { internal } from "./_generated/api";

const EXA_BASE = "https://api.exa.ai";

// --- Internal queries/mutations ---

export const getCompaniesForEnrichment = internalQuery({
  args: { limit: v.number(), offset: v.optional(v.number()) },
  handler: async (ctx, args) => {
    const companies = await ctx.db.query("companies").collect();
    const offset = args.offset || 0;

    // Filter to companies that don't have founders yet
    const unenriched = [];
    for (const company of companies) {
      const hasFounders = await ctx.db
        .query("founderCompanyEdges")
        .withIndex("by_company", (q) => q.eq("companyId", company._id))
        .first();
      if (!hasFounders) {
        unenriched.push({ slug: company.slug, name: company.name, id: company._id });
      }
    }

    return unenriched.slice(offset, offset + args.limit);
  },
});

export const upsertFounderFromExa = internalMutation({
  args: {
    name: v.string(),
    slug: v.string(),
    title: v.optional(v.string()),
    linkedinUrl: v.optional(v.string()),
    twitterUrl: v.optional(v.string()),
    avatarUrl: v.optional(v.string()),
    companyId: v.id("companies"),
  },
  handler: async (ctx, args) => {
    const { companyId, ...founderData } = args;

    let founder = await ctx.db
      .query("founders")
      .withIndex("by_slug", (q) => q.eq("slug", founderData.slug))
      .first();

    if (!founder) {
      const founderId = await ctx.db.insert("founders", founderData);
      founder = (await ctx.db.get(founderId))!;
    } else {
      // Merge — only update fields that are missing
      const updates: Record<string, string | undefined> = {};
      if (!founder.title && founderData.title) updates.title = founderData.title;
      if (!founder.linkedinUrl && founderData.linkedinUrl) updates.linkedinUrl = founderData.linkedinUrl;
      if (!founder.twitterUrl && founderData.twitterUrl) updates.twitterUrl = founderData.twitterUrl;
      if (!founder.avatarUrl && founderData.avatarUrl) updates.avatarUrl = founderData.avatarUrl;
      if (Object.keys(updates).length > 0) {
        await ctx.db.patch(founder._id, updates);
      }
    }

    // Create edge if not exists
    const existingEdge = await ctx.db
      .query("founderCompanyEdges")
      .withIndex("by_founder", (q) => q.eq("founderId", founder!._id))
      .filter((q) => q.eq(q.field("companyId"), companyId))
      .first();

    if (!existingEdge) {
      await ctx.db.insert("founderCompanyEdges", {
        founderId: founder._id,
        companyId,
      });
    }

    return founder._id;
  },
});

export const updateScrapeJob = internalMutation({
  args: {
    jobId: v.id("scrapeJobs"),
    status: v.optional(v.string()),
    progress: v.optional(v.number()),
    processedItems: v.optional(v.number()),
    errorMessage: v.optional(v.string()),
    completedAt: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const { jobId, ...updates } = args;
    const filtered = Object.fromEntries(
      Object.entries(updates).filter(([, val]) => val !== undefined)
    );
    if (Object.keys(filtered).length > 0) {
      await ctx.db.patch(jobId, filtered);
    }
  },
});

export const createScrapeJob = internalMutation({
  args: { type: v.string(), totalItems: v.number() },
  handler: async (ctx, args) => {
    return await ctx.db.insert("scrapeJobs", {
      type: args.type,
      status: "running",
      progress: 0,
      totalItems: args.totalItems,
      processedItems: 0,
      createdAt: Date.now(),
    });
  },
});

// --- Exa API helpers ---

interface ExaSearchResult {
  title: string;
  url: string;
  author?: string;
  text?: string;
  highlights?: string[];
  summary?: string;
  image?: string;
}

function extractLinkedInUrl(url: string, text?: string): string | undefined {
  // If the result URL itself is LinkedIn
  if (url.includes("linkedin.com/in/")) return url;

  // Search text for LinkedIn URLs
  if (text) {
    const match = text.match(/https?:\/\/(?:www\.)?linkedin\.com\/in\/[a-zA-Z0-9_-]+/);
    if (match) return match[0];
  }
  return undefined;
}

function extractTwitterUrl(text?: string): string | undefined {
  if (!text) return undefined;
  const match = text.match(/https?:\/\/(?:www\.)?(?:twitter\.com|x\.com)\/[a-zA-Z0-9_]+/);
  return match ? match[0] : undefined;
}

function parseFounderFromResult(
  result: ExaSearchResult,
  companyName: string
): { name: string; title?: string; linkedinUrl?: string; twitterUrl?: string; avatarUrl?: string } | null {
  // Extract name from title — usually "Name - Title at Company" or "Name | LinkedIn"
  let name = result.title || "";

  // Clean common suffixes
  name = name
    .replace(/\s*[\|–—-]\s*LinkedIn.*$/i, "")
    .replace(/\s*[\|–—-]\s*X.*$/i, "")
    .replace(/\s*[\|–—-]\s*Twitter.*$/i, "")
    .replace(/\s*@\w+$/, "")
    .trim();

  // If name has " - Title at Company" pattern, split it
  const dashMatch = name.match(/^(.+?)\s*[\|–—-]\s*(.+)$/);
  let title: string | undefined;
  if (dashMatch) {
    name = dashMatch[1].trim();
    title = dashMatch[2].trim();
  }

  // Skip if name looks bogus (too short, has numbers, etc.)
  if (!name || name.length < 2 || /^\d+$/.test(name)) return null;
  // Skip if name is actually the company name
  if (name.toLowerCase() === companyName.toLowerCase()) return null;

  const linkedinUrl = extractLinkedInUrl(result.url, result.text);
  const twitterUrl = extractTwitterUrl(result.text);
  const avatarUrl = result.image || undefined;

  // Try to extract title from summary/text if we don't have one
  if (!title && result.summary) {
    const titleMatch = result.summary.match(
      new RegExp(`(?:(?:Co-?)?Founder|CEO|CTO|COO|CPO|President)(?:\\s+(?:&|and)\\s+\\w+)?\\s+(?:at|of|@)\\s+${escapeRegex(companyName)}`, "i")
    );
    if (titleMatch) {
      title = titleMatch[0];
    }
  }

  return { name, title, linkedinUrl, twitterUrl, avatarUrl };
}

function escapeRegex(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function slugify(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, "")
    .replace(/\s+/g, "-")
    .replace(/^-+|-+$/g, "");
}

// --- Actions ---

export const searchFounders = internalAction({
  args: {
    companyName: v.string(),
    companySlug: v.string(),
    companyId: v.id("companies"),
  },
  handler: async (ctx, args) => {
    const apiKey = process.env.EXA_API_KEY;
    if (!apiKey) {
      throw new Error("EXA_API_KEY environment variable not set");
    }

    const query = `founder of ${args.companyName}`;

    const response = await fetch(`${EXA_BASE}/search`, {
      method: "POST",
      headers: {
        "x-api-key": apiKey,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        query,
        category: "people",
        numResults: 5,
        contents: {
          text: { maxCharacters: 500 },
          summary: { query: `Who is this person and what is their role at ${args.companyName}?` },
        },
      }),
    });

    if (!response.ok) {
      const text = await response.text();
      throw new Error(`Exa API error ${response.status}: ${text}`);
    }

    const data = await response.json();
    const results: ExaSearchResult[] = data.results || [];

    let foundersAdded = 0;

    for (const result of results) {
      const founder = parseFounderFromResult(result, args.companyName);
      if (!founder) continue;

      const founderSlug = slugify(founder.name);
      if (!founderSlug) continue;

      await ctx.runMutation(internal.exa.upsertFounderFromExa, {
        name: founder.name,
        slug: founderSlug,
        title: founder.title,
        linkedinUrl: founder.linkedinUrl,
        twitterUrl: founder.twitterUrl,
        avatarUrl: founder.avatarUrl,
        companyId: args.companyId,
      });

      foundersAdded++;
    }

    return { company: args.companyName, foundersAdded, resultsReturned: results.length };
  },
});

export const enrichFoundersBatch = internalAction({
  args: {
    companies: v.array(
      v.object({
        name: v.string(),
        slug: v.string(),
        id: v.id("companies"),
      })
    ),
  },
  handler: async (ctx, args) => {
    let enriched = 0;
    let failed = 0;

    for (const company of args.companies) {
      try {
        // Rate limit — Exa free tier is generous but let's be respectful
        await new Promise((resolve) => setTimeout(resolve, 300));

        const result = await ctx.runAction(internal.exa.searchFounders, {
          companyName: company.name,
          companySlug: company.slug,
          companyId: company.id,
        });

        if (result.foundersAdded > 0) enriched++;
        else failed++;
      } catch (err: any) {
        console.error(`Exa enrichment failed for ${company.name}:`, err.message);
        failed++;
      }
    }

    return { enriched, failed };
  },
});

export const enrichAllFounders = action({
  args: {
    limit: v.optional(v.number()),
  },
  handler: async (ctx, args): Promise<{ total: number; enriched: number; failed: number }> => {
    const limit = args.limit || 100;
    const companies: { slug: string; name: string; id: any }[] = await ctx.runQuery(
      internal.exa.getCompaniesForEnrichment,
      { limit }
    );

    if (companies.length === 0) {
      return { total: 0, enriched: 0, failed: 0 };
    }

    const jobId = await ctx.runMutation(internal.exa.createScrapeJob, {
      type: "exa-founders",
      totalItems: companies.length,
    });

    const BATCH_SIZE = 10;
    let processedItems = 0;
    let totalEnriched = 0;
    let totalFailed = 0;

    for (let i = 0; i < companies.length; i += BATCH_SIZE) {
      const batch = companies.slice(i, i + BATCH_SIZE);

      try {
        const result = await ctx.runAction(internal.exa.enrichFoundersBatch, {
          companies: batch.map((c) => ({ name: c.name, slug: c.slug, id: c.id })),
        });
        totalEnriched += result.enriched;
        totalFailed += result.failed;
      } catch (err: any) {
        console.error(`Batch starting at ${i} failed:`, err.message);
        totalFailed += batch.length;
      }

      processedItems += batch.length;
      const progress = Math.round((processedItems / companies.length) * 100);

      await ctx.runMutation(internal.exa.updateScrapeJob, {
        jobId,
        progress,
        processedItems,
      });
    }

    await ctx.runMutation(internal.exa.updateScrapeJob, {
      jobId,
      status: "completed",
      progress: 100,
      processedItems: companies.length,
      completedAt: Date.now(),
    });

    return { total: companies.length, enriched: totalEnriched, failed: totalFailed };
  },
});

// Enrich a single company (useful for testing)
export const enrichOne = action({
  args: { slug: v.string() },
  handler: async (ctx, args): Promise<{ company: string; foundersAdded: number; resultsReturned: number }> => {
    const company: any = await ctx.runQuery(internal.exa.getCompanyBySlug, { slug: args.slug });
    if (!company) throw new Error(`Company not found: ${args.slug}`);

    return await ctx.runAction(internal.exa.searchFounders, {
      companyName: company.name,
      companySlug: company.slug,
      companyId: company._id,
    });
  },
});

export const getCompanyBySlug = internalQuery({
  args: { slug: v.string() },
  handler: async (ctx, args) => {
    return await ctx.db
      .query("companies")
      .withIndex("by_slug", (q) => q.eq("slug", args.slug))
      .first();
  },
});
