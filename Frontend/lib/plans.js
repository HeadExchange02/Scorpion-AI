/**
 * Monthly hiring plans shown on the landing page and /hire.
 * Set `price` (for example "$790") to show a figure; null shows "Quoted monthly".
 */
export const HIRE_PLANS = [
  { key: "solo", name: "Solo", line: "One AI employee for one job.", price: null, features: ["1 agent, set up around your tools", "Runs 24 hours, every day", "Human approval on sensitive steps", "Monitoring and fixes included"] },
  { key: "team", name: "Team", line: "Several agents that hand work to each other.", price: null, featured: true, features: ["Up to 3 agents working together", "Connected to your CRM, inbox and calendar", "Escalation rules for your staff", "Monthly performance review"] },
  { key: "unlimited", name: "Unlimited", line: "Add an agent whenever there is a new job.", price: null, features: ["No limit on the number of agents", "New agents added on request", "Priority changes and tuning", "Direct line to the builder"] },
];
