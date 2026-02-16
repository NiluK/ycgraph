import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

export default defineSchema({
  companies: defineTable({
    ycId: v.optional(v.string()),
    name: v.string(),
    slug: v.string(),
    batch: v.optional(v.string()),
    batchKey: v.optional(v.string()),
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
    // New fields
    ycPartnerSlug: v.optional(v.string()),
    stage: v.optional(v.string()),
    subindustry: v.optional(v.string()),
    allLocations: v.optional(v.array(v.string())),
    formerNames: v.optional(v.array(v.string())),
    launchedAt: v.optional(v.string()),
    ycUrl: v.optional(v.string()),
    foundedYear: v.optional(v.number()),
  })
    .index("by_slug", ["slug"])
    .index("by_batch_key", ["batchKey"])
    .index("by_status", ["status"])
    .index("by_industry", ["industry"])
    .index("by_top_company", ["topCompany"])
    .index("by_yc_partner", ["ycPartnerSlug"])
    .searchIndex("search_name", { searchField: "name" }),

  founders: defineTable({
    name: v.string(),
    slug: v.string(),
    title: v.optional(v.string()),
    linkedinUrl: v.optional(v.string()),
    twitterUrl: v.optional(v.string()),
    avatarUrl: v.optional(v.string()),
  })
    .index("by_slug", ["slug"])
    .searchIndex("search_name", { searchField: "name" }),

  founderCompanyEdges: defineTable({
    founderId: v.id("founders"),
    companyId: v.id("companies"),
  })
    .index("by_founder", ["founderId"])
    .index("by_company", ["companyId"]),

  batches: defineTable({
    key: v.string(),
    label: v.string(),
    companyCount: v.number(),
    year: v.number(),
    season: v.string(),
  }).index("by_key", ["key"]),

  importJobs: defineTable({
    type: v.string(),
    status: v.string(),
    progress: v.number(),
    totalItems: v.number(),
    processedItems: v.number(),
    errorMessage: v.optional(v.string()),
    createdAt: v.number(),
    completedAt: v.optional(v.number()),
  }).index("by_status", ["status"]),

  // New tables

  ycPartners: defineTable({
    name: v.string(),
    slug: v.string(),
    title: v.optional(v.string()),
    avatarUrl: v.optional(v.string()),
  }).index("by_slug", ["slug"]),

  investors: defineTable({
    name: v.string(),
    slug: v.string(),
    type: v.string(), // "vc" | "angel" | "corporate"
    website: v.optional(v.string()),
    logoUrl: v.optional(v.string()),
  })
    .index("by_slug", ["slug"])
    .searchIndex("search_name", { searchField: "name" }),

  fundingRounds: defineTable({
    companyId: v.id("companies"),
    roundType: v.string(),
    amount: v.optional(v.number()),
    currency: v.optional(v.string()),
    date: v.optional(v.string()),
    sourceUrl: v.optional(v.string()),
  }).index("by_company", ["companyId"]),

  investorCompanyEdges: defineTable({
    investorId: v.id("investors"),
    companyId: v.id("companies"),
    roundType: v.optional(v.string()),
    isLead: v.optional(v.boolean()),
  })
    .index("by_investor", ["investorId"])
    .index("by_company", ["companyId"]),

  acquisitions: defineTable({
    acquirerId: v.id("companies"),
    acquiredId: v.id("companies"),
    date: v.optional(v.string()),
    price: v.optional(v.number()),
  })
    .index("by_acquirer", ["acquirerId"])
    .index("by_acquired", ["acquiredId"]),

  scrapeJobs: defineTable({
    type: v.string(),
    status: v.string(),
    progress: v.number(),
    totalItems: v.number(),
    processedItems: v.number(),
    errorMessage: v.optional(v.string()),
    createdAt: v.number(),
    completedAt: v.optional(v.number()),
  }).index("by_status", ["status"]),
});
