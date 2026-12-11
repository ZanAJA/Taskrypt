export const marketplaceCategories = [
  { label: "Development", query: "Development", description: "Apps, integrations, and product engineering" },
  { label: "Smart contracts", query: "Smart contracts", description: "Protocol work and contract reviews" },
  { label: "Design", query: "Design", description: "Interfaces, systems, and accessibility" },
  { label: "Data", query: "Data", description: "Indexers, metadata, and analytics" },
  { label: "Research", query: "Research", description: "Technical analysis and documentation" },
  { label: "Security", query: "Security", description: "Audits, hardening, and threat review" }
] as const;

export const popularSearches = ["Frontend", "Security", "Indexer", "Design"] as const;
