export interface FoodSearchResult {
  name: string;
  servingLabel: string;
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  barcode: string | null;
}

interface OffNutriments {
  "energy-kcal_serving"?: number;
  "energy-kcal_100g"?: number;
  proteins_serving?: number;
  proteins_100g?: number;
  carbohydrates_serving?: number;
  carbohydrates_100g?: number;
  fat_serving?: number;
  fat_100g?: number;
}

interface OffProduct {
  product_name?: string;
  generic_name?: string;
  serving_size?: string;
  code?: string;
  nutriments?: OffNutriments;
}

function productToResult(product: OffProduct): FoodSearchResult | null {
  const name = product.product_name || product.generic_name;
  if (!name) return null;

  const n = product.nutriments ?? {};
  const hasServing = n["energy-kcal_serving"] != null;
  const servingLabel = hasServing ? product.serving_size || "1 serving" : "100g";

  return {
    name,
    servingLabel,
    calories: Math.round((hasServing ? n["energy-kcal_serving"] : n["energy-kcal_100g"]) || 0),
    proteinG: Math.round((hasServing ? n.proteins_serving : n.proteins_100g) || 0),
    carbsG: Math.round((hasServing ? n.carbohydrates_serving : n.carbohydrates_100g) || 0),
    fatG: Math.round((hasServing ? n.fat_serving : n.fat_100g) || 0),
    barcode: product.code ?? null,
  };
}

const FIELDS = "product_name,generic_name,serving_size,code,nutriments";

export async function searchFoodDatabase(query: string): Promise<{ ok: true; results: FoodSearchResult[] } | { ok: false; error: string }> {
  const trimmed = query.trim();
  if (!trimmed) return { ok: true, results: [] };

  const url = `https://world.openfoodfacts.org/cgi/search.pl?search_terms=${encodeURIComponent(trimmed)}&json=1&page_size=10&fields=${FIELDS}`;

  let response: Response;
  try {
    response = await fetch(url, { headers: { "User-Agent": "LevelUpAthletics/1.0" } });
  } catch {
    return { ok: false, error: "Couldn't reach the food database. Check your connection." };
  }

  if (!response.ok) {
    return { ok: false, error: `Food database error (${response.status}).` };
  }

  const payload = await response.json();
  const products: OffProduct[] = payload?.products ?? [];
  const results = products.map(productToResult).filter((r): r is FoodSearchResult => r !== null);
  return { ok: true, results };
}

export async function lookupBarcode(barcode: string): Promise<{ ok: true; result: FoodSearchResult } | { ok: false; error: string }> {
  const url = `https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(barcode)}.json?fields=${FIELDS}`;

  let response: Response;
  try {
    response = await fetch(url, { headers: { "User-Agent": "LevelUpAthletics/1.0" } });
  } catch {
    return { ok: false, error: "Couldn't reach the food database. Check your connection." };
  }

  if (!response.ok) {
    return { ok: false, error: `Food database error (${response.status}).` };
  }

  const payload = await response.json();
  if (payload?.status !== 1 || !payload?.product) {
    return { ok: false, error: "No product found for that barcode." };
  }

  const result = productToResult(payload.product);
  if (!result) return { ok: false, error: "That product has no name on file." };
  return { ok: true, result };
}
