const nonProductCategories = new Set(["korting", "statiegeld", "onbekend"]);

export function suggestReceiptCategory(items: { category: string }[]) {
  const productCategories = new Map<string, string>();

  for (const item of items) {
    const category = item.category.trim();
    const key = category.toLocaleLowerCase("nl-BE");

    if (key && !nonProductCategories.has(key) && !productCategories.has(key)) {
      productCategories.set(key, category);
    }
  }

  if (productCategories.size > 1) return "Gemengd";
  return productCategories.values().next().value ?? "";
}
