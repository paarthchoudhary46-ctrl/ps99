import type { VideoEntry } from '@/lib/types';

// Display the original upload day in UTC. Older strategies may depend on past events.
const picks: [string, string, string, string, VideoEntry["category"]][] = [
  ["EiAPLCchL-A", "Guide to Selling & Pricing Pets & Items in Pet Sim 99", "DV Plays", "2024-01-05", "values"],
  ["DbTyTob8qDg", "How to Play Pet Simulator 99 in Roblox in 2026", "PatchRealm", "2026-12-08", "tutorial"],
  ["Mb_Eq8QjIIE", "Update 100 • Halloween games, Titanic and Gargantuan pets", "Trevaless' Tales", "2026-10-31", "news"],
  ["Dyrv9qk0Qcw", "New Event Balance in Pet Simulator 99", "It's BRO", "2026-07-27", "news"],
  ["AFvfKXJo_Vk", "Everything You Need to Know About the Pets vs Coins Update", "Gamerzdude", "2026-07-25", "news"],
  ["RztyAGnq3uE", "I Got Every Insane Pet in Pet Sim 99 Xmas Update!", "NightFoxx", "2025-12-23", "highlights"],
  ["sDKomb_9kX8", "Christmas Update • Easy Huges, Titanics & More", "Canned Unicorn", "2025-12-21", "guide"],
  ["PhHXOpwyLLo", "Titanic quad hatch with 1,001 eggs in Pet Sim 99", "LcLc", "2024-06-25", "highlights"],
  ["oJ9Lta-AB1M", "How to Get Your First Huge in Pet Simulator 99! (F2P)", "friyllie", "2024-03-12", "guide"],
  ["CcC1hiK9SEM", "RAP values and how to trade safely in Pet Sim 99", "Mateo Roblox", "2024-01-15", "values"],
  ["GusbUqNoawg", "I Improved My Diamond Farm Method in Pet Simulator 99", "RAMBLING RAMUL", "2024-01-05", "tutorial"],
  ["SDngY9kV_m4", "Pet Simulator 99! • Reveal Trailer", "BIG Games", "2023-11-19", "highlights"],
];
export const VIDEOS: VideoEntry[] = picks.map(([youtubeId, title, channel, day, category]) => ({
  id: youtubeId, youtubeId, title, channel, category, publishedAt: day + "T00:00:00Z",
  featured: youtubeId === "EiAPLCchL-A", isSample: false,
}));
