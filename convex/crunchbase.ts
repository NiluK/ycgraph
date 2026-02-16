import { v } from "convex/values";
import { action, internalMutation, internalQuery } from "./_generated/server";
import { internal } from "./_generated/api";

const CRUNCHBASE_BASE = "https://api.crunchbase.com/api/v4";

// --- Internal helpers ---

export const getCompaniesForEnrichment = internalQuery({
  args: { limit: v.number() },
  handler: async (ctx, args) => {
    // Get top companies first, then any others
    const topCompanies = await ctx.db
      .query("companies")
      .withIndex("by_top_company", (q) => q.eq("topCompany", true))
      .collect();

    // Check which haven't been enriched yet (no funding rounds)
    const unenriched = [];
    for (const company of topCompanies) {
      const hasRounds = await ctx.db
        .query("fundingRounds")
        .withIndex("by_company", (q) => q.eq("companyId", company._id))
        .first();
      if (!hasRounds) {
        unenriched.push({ slug: company.slug, id: company._id });
      }
      if (unenriched.length >= args.limit) break;
    }

    return unenriched;
  },
});

export const upsertInvestorAndEdge = internalMutation({
  args: {
    investorName: v.string(),
    investorSlug: v.string(),
    investorType: v.string(),
    companyId: v.id("companies"),
    roundType: v.optional(v.string()),
    isLead: v.optional(v.boolean()),
  },
  handler: async (ctx, args) => {
    let investor = await ctx.db
      .query("investors")
      .withIndex("by_slug", (q) => q.eq("slug", args.investorSlug))
      .first();

    if (!investor) {
      const id = await ctx.db.insert("investors", {
        name: args.investorName,
        slug: args.investorSlug,
        type: args.investorType,
      });
      investor = (await ctx.db.get(id))!;
    }

    // Check if edge exists
    const existing = await ctx.db
      .query("investorCompanyEdges")
      .withIndex("by_investor", (q) => q.eq("investorId", investor!._id))
      .filter((q) => q.eq(q.field("companyId"), args.companyId))
      .first();

    if (!existing) {
      await ctx.db.insert("investorCompanyEdges", {
        investorId: investor._id,
        companyId: args.companyId,
        roundType: args.roundType,
        isLead: args.isLead,
      });
    }

    return investor._id;
  },
});

export const upsertFundingRound = internalMutation({
  args: {
    companyId: v.id("companies"),
    roundType: v.string(),
    amount: v.optional(v.number()),
    currency: v.optional(v.string()),
    date: v.optional(v.string()),
    sourceUrl: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    // Check if round already exists (same company + type + date)
    const existing = await ctx.db
      .query("fundingRounds")
      .withIndex("by_company", (q) => q.eq("companyId", args.companyId))
      .filter((q) =>
        q.and(
          q.eq(q.field("roundType"), args.roundType),
          q.eq(q.field("date"), args.date)
        )
      )
      .first();

    if (!existing) {
      await ctx.db.insert("fundingRounds", args);
    }
  },
});

export const upsertAcquisition = internalMutation({
  args: {
    acquirerSlug: v.string(),
    acquiredSlug: v.string(),
    date: v.optional(v.string()),
    price: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const acquirer = await ctx.db
      .query("companies")
      .withIndex("by_slug", (q) => q.eq("slug", args.acquirerSlug))
      .first();
    const acquired = await ctx.db
      .query("companies")
      .withIndex("by_slug", (q) => q.eq("slug", args.acquiredSlug))
      .first();

    if (!acquirer || !acquired) return null;

    // Check if already exists
    const existing = await ctx.db
      .query("acquisitions")
      .withIndex("by_acquirer", (q) => q.eq("acquirerId", acquirer._id))
      .filter((q) => q.eq(q.field("acquiredId"), acquired._id))
      .first();

    if (!existing) {
      await ctx.db.insert("acquisitions", {
        acquirerId: acquirer._id,
        acquiredId: acquired._id,
        date: args.date,
        price: args.price,
      });
    }
  },
});

// --- Crunchbase API actions ---

export const enrichFromCrunchbase = action({
  args: {
    limit: v.optional(v.number()),
  },
  handler: async (ctx, args): Promise<{ enriched: number; failed: number; total: number }> => {
    const apiKey = process.env.CRUNCHBASE_API_KEY;
    if (!apiKey) {
      throw new Error("CRUNCHBASE_API_KEY environment variable not set");
    }

    const limit = args.limit || 50;
    const companies: { slug: string; id: any }[] = await ctx.runQuery(
      internal.crunchbase.getCompaniesForEnrichment,
      { limit }
    );

    let enriched = 0;
    let failed = 0;

    for (const company of companies) {
      try {
        // Rate limit to stay within free tier (200 calls/min)
        await new Promise((resolve) => setTimeout(resolve, 500));

        const response = await fetch(
          `${CRUNCHBASE_BASE}/entities/organizations/${company.slug}?card_ids=funding_rounds&user_key=${apiKey}`
        );

        if (!response.ok) {
          console.error(
            `Crunchbase ${company.slug}: HTTP ${response.status}`
          );
          failed++;
          continue;
        }

        const data = await response.json();
        const fundingRounds =
          data?.cards?.funding_rounds?.items || [];

        for (const round of fundingRounds) {
          const roundType =
            round.identifier?.value || round.funding_type || "Unknown";
          const amount = round.money_raised?.value_usd || undefined;
          const date = round.announced_on?.value || undefined;

          await ctx.runMutation(internal.crunchbase.upsertFundingRound, {
            companyId: company.id,
            roundType,
            amount,
            currency: "USD",
            date,
          });

          // Extract investors from the round
          const investors = round.lead_investors || [];
          for (const inv of investors) {
            const investorName = inv.identifier?.value || inv.name;
            if (!investorName) continue;

            const investorSlug = investorName
              .toLowerCase()
              .replace(/[^a-z0-9\s]/g, "")
              .replace(/\s+/g, "-");

            await ctx.runMutation(internal.crunchbase.upsertInvestorAndEdge, {
              investorName,
              investorSlug,
              investorType: "vc",
              companyId: company.id,
              roundType,
              isLead: true,
            });
          }
        }

        enriched++;
      } catch (err: any) {
        console.error(`Failed to enrich ${company.slug}:`, err.message);
        failed++;
      }
    }

    return { enriched, failed, total: companies.length };
  },
});

export const enrichAcquisitions = action({
  args: {},
  handler: async (ctx) => {
    const apiKey = process.env.CRUNCHBASE_API_KEY;
    if (!apiKey) {
      throw new Error("CRUNCHBASE_API_KEY environment variable not set");
    }

    // Known YC acquisitions (company slug → acquired company slugs)
    const knownAcquisitions: { acquirer: string; acquired: string; date?: string }[] = [
      { acquirer: "stripe", acquired: "paystack", date: "2020-10-15" },
      { acquirer: "airbnb", acquired: "hotel-tonight", date: "2019-03-01" },
      { acquirer: "doordash", acquired: "caviar", date: "2019-08-01" },
      { acquirer: "twitch", acquired: "curse", date: "2016-08-16" },
      { acquirer: "dropbox", acquired: "mailbox", date: "2013-03-15" },
    ];

    let created = 0;
    for (const acq of knownAcquisitions) {
      await ctx.runMutation(internal.crunchbase.upsertAcquisition, {
        acquirerSlug: acq.acquirer,
        acquiredSlug: acq.acquired,
        date: acq.date,
      });
      created++;
    }

    return { created };
  },
});
