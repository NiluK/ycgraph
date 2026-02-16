import { v } from "convex/values";
import { action, internalAction, internalMutation, internalQuery } from "./_generated/server";
import { internal } from "./_generated/api";

// --- Internal mutations ---

export const upsertFounder = internalMutation({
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
      // Update with any new data
      await ctx.db.patch(founder._id, founderData);
    }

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

export const upsertYcPartner = internalMutation({
  args: {
    name: v.string(),
    slug: v.string(),
    title: v.optional(v.string()),
    avatarUrl: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    let partner = await ctx.db
      .query("ycPartners")
      .withIndex("by_slug", (q) => q.eq("slug", args.slug))
      .first();

    if (!partner) {
      const id = await ctx.db.insert("ycPartners", args);
      partner = (await ctx.db.get(id))!;
    } else {
      await ctx.db.patch(partner._id, args);
    }

    return partner._id;
  },
});

export const setCompanyPartner = internalMutation({
  args: {
    companyId: v.id("companies"),
    partnerSlug: v.string(),
  },
  handler: async (ctx, args) => {
    await ctx.db.patch(args.companyId, { ycPartnerSlug: args.partnerSlug });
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

export const getAllCompanySlugs = internalQuery({
  args: {},
  handler: async (ctx) => {
    const companies = await ctx.db.query("companies").collect();
    return companies.map((c) => ({ slug: c.slug, id: c._id }));
  },
});

export const createScrapeJob = internalMutation({
  args: {
    type: v.string(),
    totalItems: v.number(),
  },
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
      Object.entries(updates).filter(([, v]) => v !== undefined)
    );
    if (Object.keys(filtered).length > 0) {
      await ctx.db.patch(jobId, filtered);
    }
  },
});

// --- Scraping actions ---

export const scrapeCompanyPage = internalAction({
  args: {
    slug: v.string(),
  },
  handler: async (ctx, args) => {
    const { load } = await import("cheerio");

    const company = await ctx.runQuery(internal.scrape.getCompanyBySlug, {
      slug: args.slug,
    });
    if (!company) {
      return { success: false, error: `Company not found: ${args.slug}` };
    }

    try {
      const response = await fetch(
        `https://www.ycombinator.com/companies/${args.slug}`
      );
      if (!response.ok) {
        return { success: false, error: `HTTP ${response.status}` };
      }

      const html = await response.text();
      const $ = load(html);

      // Extract founders
      const founders: {
        name: string;
        title: string;
        linkedinUrl?: string;
        twitterUrl?: string;
        avatarUrl?: string;
      }[] = [];

      // YC company pages have founder cards in a section
      $(".ycdc-card, [class*='founder']").each((_, el) => {
        const name = $(el).find("h3, .font-bold").first().text().trim();
        const title = $(el)
          .find(".text-sm, .text-gray-500")
          .first()
          .text()
          .trim();
        if (!name) return;

        const linkedinUrl =
          $(el).find('a[href*="linkedin.com"]').attr("href") || undefined;
        const twitterUrl =
          $(el)
            .find('a[href*="twitter.com"], a[href*="x.com"]')
            .attr("href") || undefined;
        const avatarUrl = $(el).find("img").first().attr("src") || undefined;

        founders.push({ name, title, linkedinUrl, twitterUrl, avatarUrl });
      });

      // Extract YC Group Partner
      let partnerName: string | undefined;
      let partnerSlug: string | undefined;

      // Look for "Group Partner" or "YC Partner" text on the page
      $("span, div, p").each((_, el) => {
        const text = $(el).text().trim();
        if (
          text.includes("Group Partner") ||
          text.includes("YC Partner")
        ) {
          // The partner name is typically in a sibling or nearby element
          const parent = $(el).parent();
          const nameEl = parent.find("a, .font-bold, h4").first();
          const name = nameEl.text().trim();
          if (name && name !== text) {
            partnerName = name;
            partnerSlug = name
              .toLowerCase()
              .replace(/[^a-z0-9\s]/g, "")
              .replace(/\s+/g, "-");
          }
        }
      });

      // Save founders
      for (const founder of founders) {
        const founderSlug = founder.name
          .toLowerCase()
          .replace(/[^a-z0-9\s]/g, "")
          .replace(/\s+/g, "-");

        await ctx.runMutation(internal.scrape.upsertFounder, {
          name: founder.name,
          slug: founderSlug,
          title: founder.title || undefined,
          linkedinUrl: founder.linkedinUrl,
          twitterUrl: founder.twitterUrl,
          avatarUrl: founder.avatarUrl,
          companyId: company._id,
        });
      }

      // Save partner
      if (partnerName && partnerSlug) {
        await ctx.runMutation(internal.scrape.upsertYcPartner, {
          name: partnerName,
          slug: partnerSlug,
        });
        await ctx.runMutation(internal.scrape.setCompanyPartner, {
          companyId: company._id,
          partnerSlug,
        });
      }

      return {
        success: true,
        founders: founders.length,
        partner: partnerName || null,
      };
    } catch (err: any) {
      return { success: false, error: err.message };
    }
  },
});

export const scrapeFoundersBatch = internalAction({
  args: {
    slugs: v.array(v.string()),
  },
  handler: async (ctx, args) => {
    let scraped = 0;
    let failed = 0;

    for (const slug of args.slugs) {
      // Rate limit: 1 req/sec
      await new Promise((resolve) => setTimeout(resolve, 1000));

      const result = await ctx.runAction(internal.scrape.scrapeCompanyPage, {
        slug,
      });
      if (result.success) {
        scraped++;
      } else {
        console.error(`Failed to scrape ${slug}: ${result.error}`);
        failed++;
      }
    }

    return { scraped, failed };
  },
});

export const scrapeAllFounders = action({
  args: {},
  handler: async (ctx): Promise<{ total: number; scraped: number; failed: number }> => {
    const companies: { slug: string; id: string }[] = await ctx.runQuery(internal.scrape.getAllCompanySlugs, {});
    const slugs: string[] = companies.map((c: { slug: string }) => c.slug);

    const jobId = await ctx.runMutation(internal.scrape.createScrapeJob, {
      type: "founders",
      totalItems: slugs.length,
    });

    const BATCH_SIZE = 20;
    let processedItems = 0;
    let totalScraped = 0;
    let totalFailed = 0;

    for (let i = 0; i < slugs.length; i += BATCH_SIZE) {
      const batch = slugs.slice(i, i + BATCH_SIZE);

      try {
        const result = await ctx.runAction(
          internal.scrape.scrapeFoundersBatch,
          { slugs: batch }
        );
        totalScraped += result.scraped;
        totalFailed += result.failed;
      } catch (err: any) {
        console.error(`Batch starting at ${i} failed:`, err.message);
        totalFailed += batch.length;
      }

      processedItems += batch.length;
      const progress = Math.round((processedItems / slugs.length) * 100);

      await ctx.runMutation(internal.scrape.updateScrapeJob, {
        jobId,
        progress,
        processedItems,
      });
    }

    await ctx.runMutation(internal.scrape.updateScrapeJob, {
      jobId,
      status: "completed",
      progress: 100,
      processedItems: slugs.length,
      completedAt: Date.now(),
    });

    return { total: slugs.length, scraped: totalScraped, failed: totalFailed };
  },
});
