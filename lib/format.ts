const formatter = new Intl.NumberFormat("nl-BE", { style: "currency", currency: "EUR" });

// The minus always stands in front of the euro sign, on every page.
export const euro = {
  format: (value: number) => (value < 0 ? "−" : "") + formatter.format(Math.abs(value)),
};
