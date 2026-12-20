/** Fields every publishable content table has: draft/published status, ordering and soft delete. */
export const PUBLISHABLE = { status: "text", position: "int", deletedAt: "date", createdBy: "text", updatedBy: "text" };

/** Public queries must use this filter. */
export const publishedFilter = () => ({ status: "published", deletedAt: null });
export const liveFilter = () => ({ deletedAt: null });
