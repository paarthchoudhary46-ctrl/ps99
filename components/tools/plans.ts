export const plans = {
  market: [
    "Market movers",
    "Explore a RAP heatmap of the highest-priced variants in each group.",
  ],
  alerts: [
    "Price alerts",
    "Track gem targets for your watchlist while this page is open.",
  ],
  inventory: [
    "Inventory worth",
    "Build a private inventory on this browser and total the latest available RAP.",
  ],
  daycare: [
    "Exclusive Daycare",
    "Project earnings from the daily quotes shown in your game.",
  ],
  enchants: [
    "Enchant builder",
    "Plan a loadout and check repeated enchant powers against published thresholds.",
  ],
  mastery: [
    "Mastery planner",
    "Explore perk milestones and estimate time from your measured XP rate.",
  ],
  profit: [
    "Egg profitability",
    "Compare expected base reward value with your cost per hatch.",
  ],
  farming: [
    "Gem farming",
    "Turn a timed farming session into an hourly rate and a savings plan.",
  ],
} as const;
export type Plan = keyof typeof plans;
