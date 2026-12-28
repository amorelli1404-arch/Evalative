import type { Page, Route } from "@playwright/test";

/**
 * The account service, for the tests of /dashboard: the few answers a page
 * needs, given inside the test's own browser. The build under test has the
 * address http://localhost:9, where nothing listens. The shapes are those of
 * lib/api/client.ts; every figure is made up for the test.
 */
const SERVICE = "http://localhost:9";
const ID = "11111111-1111-4111-8111-111111111111";

export const ADDRESS = { street: "100 Test Street", city: "Austin", state: "TX", zip: "78701" };
export const NOT_FOUND = "We found no data for this address. Check the street, city and ZIP code.";
export const TOO_EARLY = "These figures are from December 3, 2026. You can update them again from January 2, 2027.";
export const VALUE = 512_300;
export const NEW_VALUE = 534_900;
export const RENT = 2_650;
export const NEW_RENT = 2_790;

type Outcome = "found" | "not found" | "answer lost" | "account full";

interface Options {
  /** How adding an address goes, one after another; the last one stays. */
  adding?: Outcome[];
  /** How "Update again" goes. */
  updating?: "fresh figures" | "too early";
  /** The account already has the home. */
  hasHome?: boolean;
  /** What the lookup found for sale near the home. */
  comparables?: readonly { address: string; price: number }[];
  /** The person owns an agency with nothing in it yet. Left out, they work in no agency. */
  ownsAgency?: boolean;
}

function home(state: "synced" | "failed") {
  const isFound = state === "synced";
  return {
    id: ID, address_line1: ADDRESS.street, city: ADDRESS.city, state: ADDRESS.state, zip_code: ADDRESS.zip,
    data_sync_status: state, primary_goal: "undecided", estimated_mortgage_balance: null, estimated_mortgage_rate: null,
    living_area_sqft: isFound ? 1840 : null, bedrooms: isFound ? 3 : null, bathrooms: isFound ? "2.0" : null, year_built: isFound ? 1996 : null,
    property_type: isFound ? "single_family" : null, last_synced_at: isFound ? "2026-12-03T15:00:00Z" : null, last_sync_error: isFound ? null : NOT_FOUND,
  };
}

const comparable = ({ address, price }: { address: string; price: number }) => ({
  formatted_address: address, listing_price: String(price), distance_miles: "0.4", square_footage: 1800, bedrooms: 3, bathrooms: "2.0", days_on_market: 20, listed_date: null, correlation: null, latitude: null, longitude: null,
});

function marketData(value: number, comparables: Options["comparables"] = []) {
  return {
    current_avm_value: String(value), current_avm_confidence: "0.820", current_avm_as_of: "2026-12-03",
    current_avm_value_low: String(value - 30_000), current_avm_value_high: String(value + 30_000), subject_latitude: null, subject_longitude: null,
    comparables: comparables.map(comparable), market_velocity: { median_days_on_market: 24, comp_count: 6, estimated_inventory_level: "medium" },
    mortgage_rate: { rate_type: "30yr_fixed", current_rate_percent: "6.25", current_as_of: "2026-12-17", rate_30_days_ago_percent: null, change_30_days_percent: null },
  };
}

const marketIntelligence = (rent: number) => ({
  rental_comparables: [], price_trend: { state: "TX", points: [], source: "fhfa_hpi_state_nsa", has_sufficient_history: false },
  rental_trend: { points: [{ recorded_at: "2026-12-03", monthly_rent: String(rent) }], has_sufficient_history: false },
});

function portfolio(homes: ReturnType<typeof home>[], value: number) {
  const properties = homes.map((one) => ({
    property_id: one.id, address_line1: one.address_line1, city: one.city, state: one.state, zip_code: one.zip_code, portfolio_group: null, data_sync_status: one.data_sync_status,
    current_value: one.data_sync_status === "synced" ? String(value) : null, mortgage_balance: null, estimated_equity: null, monthly_rent: null, monthly_mortgage_payment: null, monthly_net_cash_flow: null, gross_rental_yield_pct: null,
  }));
  const count = homes.filter((one) => one.data_sync_status === "synced").length;
  const none = { total_mortgage_balance: null, total_mortgage_balance_property_count: 0, total_estimated_equity: null, total_estimated_equity_property_count: 0, total_monthly_rental_income: null, total_monthly_rental_income_property_count: 0, total_monthly_net_cash_flow: null, total_monthly_net_cash_flow_property_count: 0 };
  return { properties, total_portfolio_value: count ? String(value) : null, total_portfolio_value_property_count: count, ...none };
}

const CORS = { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*" };
const answer = (route: Route, status: number, body: unknown) => route.fulfill({ status, headers: CORS, contentType: "application/json", body: JSON.stringify(body) });

/** Somebody who does not work in an agency workspace: everything they save stays in their browser. */
const NO_AGENCY = { agency: null, role: null, contact: {}, team: [], invitations: [], invitations_for_you: [], seat_limit: 10, seats_used: 0, deletion_requested_at: null, billing: null };

export const AGENCY_NAME = "Test Street Realty";
const AGENCY_ID = "22222222-2222-4222-8222-222222222222";
const AN_AGENCY = {
  ...NO_AGENCY,
  agency: { id: AGENCY_ID, agency_name: AGENCY_NAME, contact_name: null, phone: null, email: null, website: null, license_number: null, logo: null, brand_color: null },
  role: "owner",
  team: [{ id: ID, name: "Test Owner", email: "owner@example.com", role: "owner", joined_at: "2026-12-01T15:00:00Z", is_you: true }],
  seats_used: 1,
};

/** Answers every request of the page to the service. Gives back what was asked, as "POST /properties". */
export async function answerForTheService(page: Page, { adding = ["found"], updating = "fresh figures", hasHome = false, comparables, ownsAgency = false }: Options = {}): Promise<string[]> {
  const asked: string[] = [];
  let homes = hasHome ? [home("synced")] : [];
  let value = VALUE;
  let rent = RENT;
  let additions = 0;
  let deletionRequestedAt: string | null = null;

  const add = (route: Route) => {
    const outcome = adding[Math.min(additions++, adding.length - 1)];
    if (outcome === "account full") return answer(route, 402, { detail: "Your current plan allows 1 property. Upgrade your subscription to add more." });
    const isKnown = homes.length > 0;
    homes = [home(outcome === "not found" ? "failed" : "synced")];
    return outcome === "answer lost" ? route.abort() : answer(route, isKnown ? 200 : 201, homes[0]);
  };
  const update = (route: Route) => {
    if (updating === "too early") return answer(route, 409, { detail: TOO_EARLY });
    value = NEW_VALUE;
    rent = NEW_RENT;
    return answer(route, 202, homes[0]);
  };
  const agency = (route: Route) => answer(route, 200, ownsAgency ? { ...AN_AGENCY, deletion_requested_at: deletionRequestedAt } : NO_AGENCY);
  /** Asking a second time keeps the first date. */
  const requestDeletion = (route: Route, at: string | null) => {
    if (!ownsAgency) return answer(route, 403, { detail: "You do not work in this agency." });
    deletionRequestedAt = at;
    return agency(route);
  };

  await page.route(`${SERVICE}/**`, (route) => {
    const request = route.request();
    if (request.method() === "OPTIONS") return route.fulfill({ status: 204, headers: CORS });
    const { pathname } = new URL(request.url());
    const call = `${request.method()} ${pathname.replace(ID, "{id}")}`;
    asked.push(call);
    switch (call) {
      case "GET /properties": return answer(route, 200, homes);
      case "POST /properties": return add(route);
      case "GET /properties/{id}": return homes.length ? answer(route, 200, homes[0]) : answer(route, 404, { detail: "This home was not found." });
      case "POST /properties/{id}/resync": return update(route);
      case "PATCH /properties/{id}/mortgage-info":
        homes = homes.map((one) => ({ ...one, ...request.postDataJSON() }));
        return answer(route, 200, homes[0]);
      case "GET /properties/{id}/market-data": return answer(route, 200, marketData(value, comparables));
      case "GET /properties/{id}/market-intelligence": return answer(route, 200, marketIntelligence(rent));
      case "GET /portfolio": return answer(route, 200, portfolio(homes, value));
      case "GET /properties/{id}/decision-journal": return answer(route, 200, []);
      case "GET /agency": return agency(route);
      case "GET /agency/records": return answer(route, 200, { records: [], next_after: 0, has_more: false });
      case "GET /agency/records/removed": return answer(route, 200, { records: [] });
      case "POST /agency/deletion-request": return requestDeletion(route, deletionRequestedAt ?? "2026-12-27T15:00:00Z");
      case "DELETE /agency/deletion-request": return requestDeletion(route, null);
      case "GET /notifications": return answer(route, 200, { unread_count: 0, notifications: [] });
      case "GET /alerts": case "GET /reports": return answer(route, 200, []);
      default: return answer(route, 409, { detail: "Not part of this test." });
    }
  });
  return asked;
}
