import { defineCollection } from "astro:content";
import { glob } from "astro/loaders";
import { z } from "astro/zod";

function removeDupsAndLowerCase(array: string[]) {
	if (!array.length) return array;
	return Array.from(new Set(array.map((item) => item.toLowerCase())));
}

const post = defineCollection({
	loader: glob({ base: "./src/content/post", pattern: ["**/*.{md,mdx}", "!reading/**"] }),
	schema: ({ image }) =>
		z.object({
			title: z.string(),
			description: z.string(),
			publishDate: z.coerce.date(),
			updatedDate: z.coerce.date().optional(),
			readingTimeMinutes: z.number().int().positive().optional(),
			coverImage: z
				.object({
					src: image(),
					lightSrc: image().optional(),
					themeFilter: z.boolean().optional(),
					alt: z.string(),
					contain: z.boolean().optional(),
					border: z.boolean().optional(),
					shouldInvert: z.boolean().optional(),
				})
				.optional(),
			draft: z.boolean().default(false),
			shareDraft: z.boolean().default(false),
			discussion: z.number().int().positive().optional(),
			tags: z.array(z.string()).default([]).transform(removeDupsAndLowerCase),
			ogImage: z.string().optional(),
			series: z.string().optional(),
		}),
});

export const collections = { post };
