/** Labels for an access state returned by the API (the API decides; this is display only). */
export const STATE = {
  active: { label: "Active", tone: "success" },
  expired: { label: "Expired", tone: "warning" },
  locked: { label: "Locked", tone: "warning" },
  scheduled: { label: "Starts soon", tone: "muted" },
};

export const BILLING_DAYS = { month: "30 days", year: "1 year", one_time: "lifetime" };
