"use client";

import Link from "next/link";
import { CategoryArtwork } from "@/components/CategoryArtwork";
import { Magnetic } from "@/components/Magnetic";
import { marketplaceCategories } from "@/lib/marketplace";

export function CategoryGrid() {
  return (
    <div className="overview-category-list">
      {marketplaceCategories.map((category, index) => (
        <article key={category.label} className="overview-category-row">
          <Magnetic strength={0.14} className="category-magnet">
            <Link
              href={`/bounties?search=${encodeURIComponent(category.query)}`}
              className="category-tile"
            >
              <span className="category-button">
                <CategoryArtwork index={index} />
              </span>
              <strong>{category.label}</strong>
              <span>{category.description}</span>
            </Link>
          </Magnetic>
        </article>
      ))}
    </div>
  );
}
