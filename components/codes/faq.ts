export interface FaqItem {
  question: string;
  answer: string;
}

export const CODES_FAQ: FaqItem[] = [
  {
    question: 'Why is my Pet Simulator 99 code not working?',
    answer:
      'The most common reasons are that the code has expired, it was typed with a mistake, or it was already redeemed on your account. Copy and paste the code exactly as shown, then restart the game and try again.',
  },
  {
    question: 'How often are the codes checked?',
    answer:
      'The list is reviewed by hand, and the time at the top of the page shows when it was last checked. Codes can expire without warning, so a code marked Active may stop working before the next check.',
  },
  {
    question: 'Can I redeem a code more than once?',
    answer:
      'Most game codes can be redeemed once per account. If a code says it was already used, it will not work again on the same account.',
  },
  {
    question: 'Are these codes official?',
    answer:
      'PS99 Values is an unofficial fan site and is not affiliated with Roblox or BIG Games. Only redeem codes inside the real game, and never share your Roblox login with anyone.',
  },
];
