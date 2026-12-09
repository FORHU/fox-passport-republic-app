
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import {
  getCategoryBySlug,
  getEventsByCategory,
  getTrendingEventsByCategory,
} from "@/shared/lib/server/data";
import CategoryDetailClient from "@/features/category/components/CategoryDetailClient";
import { categoryLabel } from "@/shared/lib/categoryLabel";
import { DEFAULT_SHARE_IMAGE } from "@/shared/lib/seo";

const CATEGORY_GRADIENTS: Record<string, string> = {
  birthday: "from-lime-300 via-green-400 to-emerald-500",
  wedding: "from-pink-300 via-rose-400 to-red-400",
  corporate: "from-emerald-400 via-teal-500 to-cyan-500",
  social: "from-indigo-400 via-purple-500 to-pink-500",
  other: "from-amber-200 via-yellow-400 to-orange-500",
};

interface CategoryDetailPageProps {
  params: Promise<{ id: string }>;
}

export async function generateMetadata({
  params,
}: CategoryDetailPageProps): Promise<Metadata> {
  const { id } = await params;
  const category = await getCategoryBySlug(id);

  if (!category) {
    return {
      title: "Category Not Found",
      robots: { index: false, follow: false },
    };
  }

  // The API's name is the stored value ("beach_resort"), not display text.
  const name = categoryLabel(category.name) || "Event";
  const title = `${name} experiences`;
  const description =
    category.tagline ||
    `Explore ${name.toLowerCase()} events, venues, and experiences on FoxPassport.`;

  return {
    title,
    description,
    alternates: {
      canonical: `/categories/${id}`,
    },
    openGraph: {
      title,
      description,
      url: `/categories/${id}`,
      type: "website",
      // The site's default share card, listed explicitly: setting `openGraph`
      // and `twitter` here replaces the layout's, image included (app#508).
      images: [DEFAULT_SHARE_IMAGE],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [DEFAULT_SHARE_IMAGE],
    },
  };
}

export default async function CategoryDetailPage({
  params,
}: CategoryDetailPageProps) {
  const { id } = await params;
  const category = await getCategoryBySlug(id);

  if (!category) {
    notFound();
  }

  // Fetch related data
  const [events, trending] = await Promise.all([
    getEventsByCategory(category.slug),
    getTrendingEventsByCategory(category.slug),
  ]);

  // Enrich category with design data (similar to the hook)
  const categoryWithDesign = {
    ...category,
    title: category.name,
    tagline: category.tagline || "Explore experiences",
    color: category.color || "#C4E85A",
    spots: category.spotLabel || "Explore",
    gradient:
      CATEGORY_GRADIENTS[category.name?.toLowerCase()] ||
      category.gradient ||
      "from-white to-gray-500",
    children: (category.subCategories || []).map(
      (sub: { image?: string; [key: string]: unknown }) => ({
        ...sub,
        image:
          sub.image ||
          "https://images.unsplash.com/photo-1576610616656-d3aa5d1f4534?w=800",
      }),
    ),
    events,
    trending,
  };

  return <CategoryDetailClient category={categoryWithDesign} />;
}
