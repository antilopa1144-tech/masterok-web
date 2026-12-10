import { defineCollection } from "astro:content";
import { glob } from "astro/loaders";
import { z } from "astro/zod";

const guides = defineCollection({
  loader: glob({ pattern: "**/*.mdx", base: "./src/content/guides" }),
  schema: z.object({
    title: z.string(),
    description: z.string(),
    publishedDate: z.string(),
    readingMinutes: z.number(),
    category: z.string(),
    relatedToolHref: z.string(),
    relatedToolLabel: z.string(),
  }),
});

export const collections = { guides };
