import { v } from "convex/values";
import { action, internalMutation } from "./_generated/server";
import { internal } from "./_generated/api";

// Curated VC → YC company investment data for immediate graph richness
const SEED_DATA: {
  investor: { name: string; slug: string; type: "vc" | "angel" | "corporate" };
  companies: string[]; // company slugs
  roundType?: string;
}[] = [
  {
    investor: { name: "Sequoia Capital", slug: "sequoia-capital", type: "vc" },
    companies: ["stripe", "airbnb", "doordash", "dropbox", "instacart", "brex", "reddit", "zapier", "gusto", "faire"],
  },
  {
    investor: { name: "Andreessen Horowitz", slug: "andreessen-horowitz", type: "vc" },
    companies: ["airbnb", "coinbase", "instacart", "reddit", "brex", "faire", "solugen", "retool"],
  },
  {
    investor: { name: "Accel", slug: "accel", type: "vc" },
    companies: ["dropbox", "brex", "webflow", "vercel", "quora"],
  },
  {
    investor: { name: "Y Combinator Continuity", slug: "yc-continuity", type: "vc" },
    companies: ["stripe", "airbnb", "doordash", "coinbase", "instacart", "cruise", "reddit", "brex", "ginkgo-bioworks"],
  },
  {
    investor: { name: "Khosla Ventures", slug: "khosla-ventures", type: "vc" },
    companies: ["stripe", "doordash", "instacart", "openai"],
  },
  {
    investor: { name: "Tiger Global", slug: "tiger-global", type: "vc" },
    companies: ["brex", "faire", "webflow", "gusto", "razorpay"],
  },
  {
    investor: { name: "Lightspeed Venture Partners", slug: "lightspeed-venture-partners", type: "vc" },
    companies: ["ginkgo-bioworks", "faire", "razorpay"],
  },
  {
    investor: { name: "Index Ventures", slug: "index-ventures", type: "vc" },
    companies: ["dropbox", "figma-2", "plaid"],
  },
  {
    investor: { name: "General Catalyst", slug: "general-catalyst", type: "vc" },
    companies: ["stripe", "airbnb", "gusto", "livongo"],
  },
  {
    investor: { name: "DST Global", slug: "dst-global", type: "vc" },
    companies: ["airbnb", "stripe", "doordash"],
  },
  {
    investor: { name: "Founders Fund", slug: "founders-fund", type: "vc" },
    companies: ["stripe", "airbnb"],
  },
  {
    investor: { name: "Ribbit Capital", slug: "ribbit-capital", type: "vc" },
    companies: ["coinbase", "brex", "razorpay"],
  },
  {
    investor: { name: "Kleiner Perkins", slug: "kleiner-perkins", type: "vc" },
    companies: ["figma-2", "coinbase"],
  },
  {
    investor: { name: "Thrive Capital", slug: "thrive-capital", type: "vc" },
    companies: ["stripe", "instacart", "vercel"],
  },
  {
    investor: { name: "GV (Google Ventures)", slug: "gv-google-ventures", type: "vc" },
    companies: ["stripe", "gitlab"],
  },
  {
    investor: { name: "Benchmark", slug: "benchmark", type: "vc" },
    companies: ["dropbox", "quora", "weebly"],
  },
  {
    investor: { name: "Greylock Partners", slug: "greylock-partners", type: "vc" },
    companies: ["dropbox", "coinbase"],
  },
  {
    investor: { name: "SV Angel", slug: "sv-angel", type: "vc" },
    companies: ["airbnb", "stripe", "dropbox", "doordash", "coinbase", "twitch", "reddit"],
  },
  {
    investor: { name: "IVP", slug: "ivp", type: "vc" },
    companies: ["coinbase", "gitlab", "razorpay"],
  },
  {
    investor: { name: "Coatue Management", slug: "coatue-management", type: "vc" },
    companies: ["instacart", "brex", "faire"],
  },
];

export const upsertSeedBatch = internalMutation({
  args: {
    investorName: v.string(),
    investorSlug: v.string(),
    investorType: v.string(),
    companySlugs: v.array(v.string()),
    roundType: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    // Upsert investor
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

    let linked = 0;
    for (const companySlug of args.companySlugs) {
      const company = await ctx.db
        .query("companies")
        .withIndex("by_slug", (q) => q.eq("slug", companySlug))
        .first();

      if (!company) continue;

      // Check if edge already exists
      const existing = await ctx.db
        .query("investorCompanyEdges")
        .withIndex("by_investor", (q) => q.eq("investorId", investor!._id))
        .filter((q) => q.eq(q.field("companyId"), company._id))
        .first();

      if (!existing) {
        await ctx.db.insert("investorCompanyEdges", {
          investorId: investor._id,
          companyId: company._id,
          roundType: args.roundType,
        });
        linked++;
      }
    }

    return { investorId: investor._id, linked };
  },
});

export const seed = action({
  args: {},
  handler: async (ctx) => {
    let totalLinked = 0;

    for (const entry of SEED_DATA) {
      const result = await ctx.runMutation(internal.seedInvestors.upsertSeedBatch, {
        investorName: entry.investor.name,
        investorSlug: entry.investor.slug,
        investorType: entry.investor.type,
        companySlugs: entry.companies,
        roundType: entry.roundType,
      });
      totalLinked += result.linked;
    }

    return {
      investors: SEED_DATA.length,
      totalLinked,
    };
  },
});
