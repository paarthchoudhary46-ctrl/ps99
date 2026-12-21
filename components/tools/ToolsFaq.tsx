import { ChevronDown } from "lucide-react";

const FAQ: { question: string; answer: string }[] = [
  {
    question: "Where do the item values come from?",
    answer:
      "Item prices are recorded RAP observations, which can change over time. RAP is not a guarantee of a fair trade.",
  },
  {
    question: "Are the results exact?",
    answer:
      "Rates and expected returns are estimates. Converter and compare results are only as accurate as the item values behind them.",
  },
  {
    question: "Is anything I type saved or sent anywhere?",
    answer:
      "Calculations run in your browser. Search loads public catalogue data. Inventory quantities, favourite variants and alerts stay on this browser.",
  },
  {
    question: "What does shorthand like 1.5b mean?",
    answer:
      "Letters after a number multiply it: k is thousand, m is million, b is billion and t is trillion. So 1.5b is 1,500,000,000 gems.",
  },
];

export function ToolsFaq() {
  return (
    <section aria-labelledby="tools-faq-heading" className="mt-12">
      <h2 id="tools-faq-heading" className="font-display text-xl font-semibold">
        Frequently asked questions
      </h2>
      <div className="mt-4 divide-y divide-border overflow-hidden rounded-2xl border border-border bg-surface">
        {FAQ.map((item) => (
          <details key={item.question} className="group">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-4 px-5 py-4 text-sm font-medium transition-colors duration-150 hover:bg-surface-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary/60 [&::-webkit-details-marker]:hidden">
              {item.question}
              <ChevronDown
                className="h-4 w-4 shrink-0 text-muted transition-transform duration-200 group-open:rotate-180"
                aria-hidden="true"
              />
            </summary>
            <p className="px-5 pb-4 text-sm leading-relaxed text-muted">
              {item.answer}
            </p>
          </details>
        ))}
      </div>
    </section>
  );
}
