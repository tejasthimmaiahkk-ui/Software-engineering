export const WHATIF = {
  'api-styles': [
    ["What if I pick GraphQL for a simple app with one client?", "You take on schema tooling, query cost limits and harder caching for little gain. A few well-shaped REST endpoints, or a BFF, is usually simpler until you have many clients with different needs."],
    ["What if outside developers will use my API?", "REST with an OpenAPI description is the safest default: every language has an HTTP client, it is easy to try with curl, and caching and status codes work as people expect."],
    ["What if my mobile app needs data from five services for one screen?", "Avoid five round trips over the mobile network. Put a BFF or GraphQL layer in the datacenter that fans out on the fast internal network and returns one tailored response."],
    ["What if I use gRPC between my backend services?", "Good fit: compact, fast, typed, with generated clients and streaming. Keep a REST or GraphQL edge for browsers and third parties, since gRPC is awkward to call from them directly."],
    ["What if I rely on webhooks to know a payment succeeded?", "Webhooks can arrive late, twice or out of order, and sometimes not at all. Verify the signature, deduplicate by event ID, and reconcile by polling the provider for anything you missed."]
  ],
  'api-contracts': [
    ["What if the docs never promised an order, so I change the sort?", "Hyrum's law says someone depends on the current order anyway. Treat observable behaviour as part of the contract: announce it, measure, and change it behind a version or flag."],
    ["What if I need to rename a field?", "Add the new name alongside the old, return both, migrate clients, watch usage of the old name fall to zero, then remove it. Renaming in place breaks every existing client at once."],
    ["What if old versions of my app stay installed for years?", "Your API must keep serving them, so breaking changes need a new version and a long overlap, and new response fields must be ones old apps can ignore. Some teams add a minimum-supported-version check that asks very old apps to update."],
    ["What if I add a new value to an enum?", "Old clients with an exhaustive switch may crash or show nothing. Define from day one that clients must handle unknown values with a fallback, and still roll new values out carefully."],
    ["What if an agent \"cleans up\" an API by removing unused fields?", "Unused by your code is not unused by your consumers. Check real traffic or contract tests before removing anything, and go through deprecation even for small removals."],
    ["What if there are no contract tests between teams?", "Breaks are found in production by the consumer. Consumer-driven contract tests catch them in the provider's build, before deploy, which is the cheapest place to fix them."]
  ],
  'api-chains': [
    ["What if each of 10 services in a chain is 99.9% available?", "Together they are about 99.0%, which is roughly seven hours of failure a month instead of 43 minutes. Long synchronous chains quietly destroy reliability."],
    ["What if the checkout calls the email service synchronously?", "A slow email provider now slows or breaks checkout, though the user does not need the email to finish buying. Put the email on a queue and send it in the background."],
    ["What if I make everything async?", "Simple reads become complicated, users cannot get an immediate answer, and debugging means following messages across systems. Keep sync for what the user is waiting to see, async for side effects."],
    ["What if one request fans out to 50 backends in parallel?", "Latency becomes the slowest of the 50, so rare slowness becomes common: if each is slow 1% of the time, about 40% of requests hit at least one slow one. Use timeouts, hedged requests, or fewer dependencies."],
    ["What if nobody can explain the whole order flow in our event-driven system?", "That is the classic cost of choreography. Add an orchestrator for the core flow, or at least distributed tracing and a living diagram, so the flow is visible somewhere."]
  ],
  'api-design': [
    ["What if every error returns 200 with {\"success\": false}?", "Clients, proxies and monitoring all believe the request worked, retries and alerts break, and every client must parse bodies to find failures. Use real status codes plus a consistent error body."],
    ["What if a report takes three minutes to generate?", "Do not hold the HTTP connection open. Return 202 Accepted with a status URL to poll, or notify via webhook when the report is ready."],
    ["What if one customer's script sends 5,000 requests a second?", "Without per-client rate limits it degrades the service for everyone. Rate-limit per API key, return 429 with Retry-After, and set quotas per plan."],
    ["What if my bucket size is huge but the refill rate is small?", "Clients can fire a big burst at once and then crawl. Size the bucket for the largest burst your backend can absorb safely, and the refill for the sustained rate you can afford."],
    ["What if I design the API around my database tables?", "Every schema change becomes an API change, and clients must understand your storage model. Design around what consumers do (place an order, track a delivery) and map to tables inside."]
  ],
  'api-paging': [
    ["What if a user wants to jump straight to page 50?", "Offset pagination allows it, cursor pagination does not. For admin tables that is often worth offset's costs; for infinite feeds, cursors are better and nobody jumps to page 50."],
    ["What if I sort by created_at and two items have the same timestamp?", "Items can be skipped or repeated at page boundaries because the order is not unique. Add a tie-breaker such as the ID and use (created_at, id) as the cursor."],
    ["What if a client asks for 100,000 items per page?", "One request can exhaust memory and hold the database for seconds. Enforce a maximum page size on the server, whatever the client asks for."],
    ["What if the cursor is just the raw ID in the URL?", "It works, but clients start building cursors themselves and you can never change the format. Make cursors opaque (encode them) so you are free to change what is inside."]
  ]
};
