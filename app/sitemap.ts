import type { MetadataRoute } from "next";

import { appBaseUrl } from "@/lib/instagram/config";
import { prisma } from "@/lib/prisma";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = appBaseUrl();

  const staticRoutes: MetadataRoute.Sitemap = [
    {
      url: baseUrl,
      changeFrequency: "weekly",
      priority: 1,
    },
    {
      url: `${baseUrl}/privacy`,
      changeFrequency: "yearly",
      priority: 0.3,
    },
    {
      url: `${baseUrl}/brand/signin`,
      changeFrequency: "monthly",
      priority: 0.5,
    },
    {
      url: `${baseUrl}/brand/signup`,
      changeFrequency: "monthly",
      priority: 0.8,
    },
    {
      url: `${baseUrl}/creator/signin`,
      changeFrequency: "monthly",
      priority: 0.5,
    },
    {
      url: `${baseUrl}/creator/signup`,
      changeFrequency: "monthly",
      priority: 0.6,
    },
  ];

  const brands = await prisma.brand.findMany({
    where: { campaigns: { some: { isActive: true } } },
    select: { slug: true, updatedAt: true },
  });

  const applyRoutes: MetadataRoute.Sitemap = brands.map((brand) => ({
    url: `${baseUrl}/apply/${brand.slug}`,
    lastModified: brand.updatedAt,
    changeFrequency: "weekly",
    priority: 0.7,
  }));

  return [...staticRoutes, ...applyRoutes];
}
