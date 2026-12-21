import { plans } from "./plans";
import {
  ChartNoAxesCombined,
  Bell,
  Backpack,
  Clock,
  BookOpen,
  GraduationCap,
  Coins,
  Gem,
} from "lucide-react";
import {
  ArrowLeftRight,
  Calculator,
  Dices,
  Egg,
  Scale,
  Users,
  type LucideIcon,
} from "lucide-react";

export interface ToolInfo {
  href: string;
  name: string;
  description: string;
  icon: LucideIcon;
}

export const TOOLS: ToolInfo[] = [
  ...Object.entries(plans).map(([key, [name, description]], i) => ({
    href: "/tools/" + key + "/",
    name,
    description,
    icon: [
      ChartNoAxesCombined,
      Bell,
      Backpack,
      Clock,
      BookOpen,
      GraduationCap,
      Coins,
      Gem,
    ][i],
  })),
  {
    href: "/tools/hatch/",
    name: "Egg Hatch Planner",
    description:
      "Explore real base egg reward odds and estimate your chance over multiple hatches.",
    icon: Egg,
  },
  {
    href: "/tools/converter/",
    name: "Value Converter",
    description:
      "See how many of one item equal another, with the leftover gems spelled out.",
    icon: ArrowLeftRight,
  },
  {
    href: "/tools/compare/",
    name: "Compare Items",
    description:
      "Line up two to four items side by side and compare their recorded RAP and existence counts.",
    icon: Scale,
  },
  {
    href: "/tools/gem-calculator/",
    name: "Gem Shorthand Calculator",
    description:
      "Add and subtract amounts like 1.5b + 300m - 20m and get the full number back.",
    icon: Calculator,
  },
  {
    href: "/tools/split/",
    name: "Trade Split Helper",
    description:
      "Split a total between two to ten players, evenly or by percentage, with the remainder shown.",
    icon: Users,
  },
  {
    href: "/tools/odds/",
    name: "Odds Calculator",
    description:
      'Turn "1 in N" odds into the chance of a success and the attempts you need.',
    icon: Dices,
  },
];
