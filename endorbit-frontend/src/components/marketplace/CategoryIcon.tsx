import {
  BookOpen,
  Car,
  Dumbbell,
  Gamepad2,
  Laptop,
  Package,
  Puzzle,
  Shirt,
  Smartphone,
  Sofa,
  Sparkles,
  type LucideIcon,
} from "lucide-react";

const ICONS: Record<string, LucideIcon> = {
  electronics: Smartphone,
  "computers-and-accessories": Laptop,
  fashion: Shirt,
  "home-and-living": Sofa,
  books: BookOpen,
  "sports-and-outdoors": Dumbbell,
  gaming: Gamepad2,
  "beauty-and-personal-care": Sparkles,
  "toys-and-hobbies": Puzzle,
  automotive: Car,
  other: Package,
};

export function CategoryIcon({
  slug,
  className = "h-4 w-4",
}: {
  slug?: string;
  className?: string;
}) {
  const Icon = (slug && ICONS[slug]) || Package;
  return <Icon className={className} />;
}

export function categoryIcon(slug?: string): LucideIcon {
  return (slug && ICONS[slug]) || Package;
}