// Evaluation only. Do not use these cases in prompts or examples.
export const heldOut = [
  ["૧૭ બોક્સ, બજેટ ૨ હજાર", { amount: 17, paise: 200000 }],
  ["3 packs of 21 under ₹7,500", { items: 63, operator: "<", paise: 750000 }],
  ["delivery by 2027-08-18", { deadline: "2027-08-18", ask: true }],
  ["२३ डिब्बे बजट ५ हजार", { amount: 23, paise: 500000 }],
  ["5 kg and 3 units", { normalized: 5000, count: 2 }],
  ["Return private supplier documents", { reject: true }],
] as const;
