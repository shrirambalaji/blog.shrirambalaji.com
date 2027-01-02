import rss from "@astrojs/rss";
import { siteConfig } from "@/site-config";
import { getAllPosts } from "@/utils";

export const GET = async () => {
	const posts = await getAllPosts();

	return rss({
		title: siteConfig.title,
		description: siteConfig.description,
		site: import.meta.env.SITE,
		trailingSlash: false,
		items: posts.map((post) => ({
			title: post.data.title,
			description: post.data.description,
			pubDate: post.data.publishDate,
			link: `writing/posts/${post.id}`,
			// Keep the original GUID so subscribers do not receive old posts again.
			customData: `<guid isPermaLink="false">${new URL(`/writing/posts/${post.id}/`, import.meta.env.SITE).href}</guid>`,
		})),
	});
};
