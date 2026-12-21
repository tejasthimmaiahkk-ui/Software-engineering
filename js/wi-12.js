export const WHATIF = {
  'sec-mindset': [
    ["What if our app is too small for anyone to bother attacking?", "Most attacks are automated: bots scan the whole internet for known holes, default passwords and leaked keys, whoever you are. Small apps get hit by the same scripts as big ones, just with fewer people watching."],
    ["What if we have a strong firewall, so the internal network is safe?", "That is the castle-and-moat model, and one phished laptop or compromised dependency puts the attacker inside the walls with access to everything. Zero trust assumes the network is hostile: authenticate and authorize every request and encrypt internal traffic."],
    ["What if a developer needs production database access to debug something?", "Grant it temporarily, for a stated reason, with approval, and log every query (just-in-time access). Standing broad access for everyone is how one stolen laptop becomes a data breach."],
    ["What if security slows the team down too much?", "Make the secure path the easy path: libraries with safe defaults, project templates, automated scanning in CI. Security that depends on everyone remembering a checklist fails; security built into the tools mostly just works."],
    ["What if an AI agent gets write access to production?", "Treat it like any powerful identity: least privilege, short-lived scoped credentials, a human approving destructive actions, and full logging. Agents can be tricked by malicious input, so their permissions decide how bad a mistake can get."]
  ],
  'sec-threat': [
    ["What if we threat model once at the start and never again?", "The model goes stale as soon as the system changes. Revisit it when you add a trust boundary, a new kind of sensitive data, an integration or a major feature; a light review each time beats one big review at the start."],
    ["What if we can't fix every threat we find?", "You don't have to. Rate each by likelihood and impact, fix the serious ones, add detection for the middle ones, and consciously accept the small ones, writing down the decision and who made it."],
    ["What if the threat is our own administrator going rogue?", "That is a legitimate threat, not paranoia. Use separation of duties, require two people for dangerous actions, keep tamper-resistant audit logs, and make sure even admins can't silently read everything."],
    ["What if our webhook URL is secret, so only the payment provider can call it?", "URLs leak through logs, browser history and screenshots, so a secret URL is not authentication. Verify the provider's signature on every webhook and check the amount against your own order."],
    ["What if we apply STRIDE to an AI feature?", "It works well: spoofing (a fake tool response), tampering (poisoned documents in retrieval), information disclosure (the model revealing another user's data), elevation of privilege (prompt injection making an agent call tools it shouldn't). Add the AI-specific threats from the AI part on top."]
  ],
  'sec-auth': [
    ["What if we enforce permissions by hiding the admin button in the frontend?", "Hiding a button is decoration; anyone can call the API directly with a script. Every authorization decision has to be enforced on the server."],
    ["What if we store the access token in localStorage?", "Any cross-site scripting bug can read localStorage and steal the token. Many teams prefer HttpOnly, Secure, SameSite cookies, which scripts cannot read, plus CSRF protection; whichever you choose, keep tokens short-lived."],
    ["What if an employee leaves but their JWT stays valid for 24 more hours?", "They keep access for a day, because self-contained tokens cannot easily be recalled. Use access tokens that last minutes, refresh tokens you can revoke, and a revocation check for sensitive actions."],
    ["What if order IDs were random UUIDs instead of 123, 124?", "Guessing gets much harder, which is a useful extra layer, but it is not access control: IDs leak through URLs, logs and shared links. The server still needs the ownership check."],
    ["What if we build our own login system from scratch?", "Expect to miss something: password storage, rate limits, reset flows, session fixation, MFA, account enumeration. Use a mature identity provider or framework and spend your effort on authorization rules specific to your app."]
  ],
  'sec-secrets': [
    ["What if I push an API key to a public repository and then delete the commit?", "Assume it is already stolen: bots scrape public repositories within minutes, and the key survives in history, forks and caches. Revoke and rotate it at once, then check its usage logs for abuse."],
    ["What if we encrypt passwords instead of hashing them?", "Then anyone who gets the key, an insider or an attacker on your server, can decrypt every password at once. Use a slow, salted password hash; you never need the original back."],
    ["What if we set the bcrypt cost very high to be extra safe?", "Every login burns server CPU and gets slow, and attackers can flood the login endpoint to exhaust it. Tune it so one hash takes a fraction of a second on your servers, and rate limit login attempts."],
    ["What if the database is encrypted at rest? Are we safe from SQL injection?", "No. Encryption at rest protects disks and backups, but the running app decrypts data transparently, so anyone who can make the app run queries sees plaintext. It is one layer, not a fix for application bugs."],
    ["What if the AI coding agent needs an API key to test something?", "Give it a restricted test key through an environment variable or secrets manager, never a production key pasted into the chat. Prompts and transcripts may be stored, so treat anything pasted there as potentially exposed."]
  ],
  'sec-owasp': [
    ["What if we escape quotes in the input instead of using parameterized queries?", "Hand-written escaping misses edge cases: other encodings, numeric fields without quotes, database-specific syntax. Parameterized queries remove the whole class of bug because data never becomes part of the SQL text."],
    ["What if the input is already validated in the frontend?", "Attackers skip your frontend and call the API directly. Frontend validation is for user experience; the server must validate and handle input safely on its own."],
    ["What if we sanitise input once when saving it, so it is safe everywhere?", "Safe depends on where the text ends up: HTML, an attribute, a URL, JavaScript, SQL or a shell. Encode at output for the specific context, ideally automatically through your template engine."],
    ["What if our server downloads a profile picture from a URL the user provides?", "That is a classic SSRF door: the user can supply an internal admin address or the cloud metadata address, and your server fetches it with its own network access. Allow-list domains, block private address ranges after resolving the name, and fetch through an isolated proxy."],
    ["What if the production error page shows a full stack trace?", "It hands attackers your framework versions, file paths, sometimes queries and secrets. Show users a generic message with a reference ID and keep the details in your logs."]
  ],
  'sec-supply': [
    ["What if a package we depend on is abandoned?", "It works today, but nobody will fix its next vulnerability. Watch for the signs (no releases, unanswered issues) and plan to replace it, fork it, or copy in and maintain the small part you use."],
    ["What if we never update dependencies because updates might break things?", "You pile up known vulnerabilities and breaking changes, and the eventual emergency upgrade is huge and risky. Small regular updates with good tests are much cheaper, and automated update pull requests make them routine."],
    ["What if the AI agent suggests a package I have never heard of?", "Check that it really exists in the official registry, is widely downloaded, has a real source repository and recent maintenance. Invented names get registered by attackers precisely because agents keep suggesting them."],
    ["What if we are hit by a flood of millions of requests per second?", "No single server can absorb that; you need a provider at the edge (a CDN or DDoS protection service) that soaks up traffic before it reaches you. Behind it, rate limits and caching protect what is left."],
    ["What if a vulnerability is announced in a deep dependency on a Friday evening?", "With SBOMs you can check in minutes which services include it; without them you are searching repositories all weekend. Then prioritise by exposure: patch or mitigate first where the vulnerable code is reachable from untrusted input."]
  ]
};
