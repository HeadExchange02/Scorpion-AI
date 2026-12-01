import { z } from "zod";
import { text } from "./common.js";

export const leadSchema = z.object({
  name: text(120).min(2, "Please tell us your name."),
  email: z.string().trim().toLowerCase().pipe(z.email("Enter a valid email address.")).pipe(z.string().max(200)),
  phone: text(40).default(""),
  company: text(160).default(""),
  service: text(120).default(""),
  agentSlug: text(120).default(""),
  budget: text(80).default(""),
  message: text(4000).min(10, "Please add a little more detail."),
  locale: z.enum(["en", "bn"]).default("en"),
  source: text(60).default("contact"),
  consent: z.literal(true, { message: "Please accept the privacy note before sending." }),
  // spam controls
  website: z.string().max(200).default(""),
  elapsedMs: z.coerce.number().int().min(0).max(24 * 60 * 60 * 1000).default(0),
  captchaToken: z.string().max(4000).default(""),
});

export const runAgentSchema = z.object({ input: z.record(z.string(), z.unknown()).default({}) });
