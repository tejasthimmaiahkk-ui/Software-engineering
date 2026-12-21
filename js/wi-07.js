export const WHATIF = {
  'dist-latency': [
    ["What if I move my database to a faster server in another region?", "Every query now pays a cross-region round trip of tens of milliseconds, which dwarfs any CPU speed-up. Keep the database next to the code that calls it, and move data closer to users with caches or read replicas instead."],
    ["What if a page makes 40 small API calls one after another?", "At even 5 ms each that is 200 ms of pure waiting, and on mobile it can be seconds. Batch the calls, run independent ones in parallel, or add an endpoint that returns everything the page needs."],
    ["What if a remote call times out: did the work happen?", "You cannot know. The request may have been lost, or processed with the reply lost. Design the operation so retrying is safe (idempotent), or have a way to look up the outcome."],
    ["What if I just keep everything on one big machine?", "Often the right call. One well-sized server avoids partial failure entirely and can handle far more than most products need. Distribute when you have a concrete reason: availability targets, data size, or users far apart."],
    ["What if an interviewer asks me to estimate latency for a design?", "Use orders of magnitude: memory nanoseconds, SSD tens of microseconds, same datacenter half a millisecond, cross-continent around 100 ms. Then count the sequential network hops; that is usually what dominates."]
  ],
  'dist-cap': [
    ["What if someone says their database is \"CA\"?", "It means they assume partitions never happen, which is only true on a single machine. Any replicated system over a real network must decide what to do during a partition, so ask them which one it does."],
    ["What if a shopping cart is AP and two devices add items during a partition?", "Each side accepts its write, and when the network heals the carts must be merged. Amazon's Dynamo merged by union, so nothing is lost, though a deleted item might occasionally reappear."],
    ["What if a username must be unique across the world?", "That needs agreement, so it needs a consistent (CP) operation for that one check, even if the rest of the profile is eventually consistent. Mixing models per piece of data is normal and smart."],
    ["What if users complain their edit vanished right after saving?", "That is a missing read-your-writes guarantee: the read went to a replica that had not caught up. Route a user's reads to the leader for a short time after they write, or carry a version they must see."],
    ["What if there is no partition, does CAP still matter?", "CAP itself only bites during partitions, but PACELC reminds you that waiting for replicas to agree costs latency every day. Every synchronous replication choice trades speed for consistency."]
  ],
  'dist-time': [
    ["What if I use the database server's NOW() for every timestamp?", "Using one clock source removes skew between app servers, which helps a lot. It still will not order events across different databases, and the clock can still jump, so use sequence numbers when order truly matters."],
    ["What if two users edit the same document field at the same moment?", "Those edits are concurrent and one must win, merge, or be shown as a conflict. Last-writer-wins silently drops one; vector clocks can detect the conflict, and CRDTs or operational transforms can merge it."],
    ["What if a server's clock jumps backwards one second?", "Durations measured with wall-clock time go negative, timeouts misfire and \"newest\" records look older. Measure durations with a monotonic clock, which never goes backwards."],
    ["What if Lamport says A is 3 and B is 4: did A cause B?", "Not necessarily. Lamport clocks guarantee cause implies smaller number, not the reverse. To tell causation from coincidence you need vector clocks."],
    ["What if an agent builds offline sync for a mobile app?", "Ask how conflicts are detected and resolved, not just how data is uploaded. Per-field versions, server-assigned sequence numbers or CRDTs are the usual answers; \"latest timestamp wins\" usually loses user data."]
  ],
  'dist-consensus': [
    ["What if I run a 4-node cluster instead of 3?", "A majority of 4 is 3, so it still tolerates only one failure, while costing more and creating more ways to split 2 and 2. Use odd sizes: 3 or 5 for most systems."],
    ["What if the network splits a 5-node cluster 2 and 3?", "The 3-node side has a majority and can elect a leader and keep committing. The 2-node side cannot, so it stops accepting writes, which is exactly what keeps the data consistent."],
    ["What if the old leader was just paused by garbage collection and wakes up?", "It still thinks it leads, but its term is old. Other nodes reject its messages, and storage that checks fencing tokens rejects its writes, so it learns it was replaced and steps down."],
    ["What if I use two-phase commit across three microservices?", "If the coordinator crashes after participants prepare, they hold locks and wait, possibly for a long time. Most teams prefer sagas with compensating actions for business workflows."],
    ["What if an agent offers to write its own leader election with a database flag?", "Decline. Without leases and fencing, a slow node can keep acting as leader after a new one is chosen. Use a tested coordination service or a lock with expiry and a fencing token."],
    ["What if a node in the minority keeps timing out and raising its term?", "When the partition heals, its high term can force the real leader to step down and trigger a needless election. Real Raft implementations add a pre-vote step so a node checks it could win before raising its term."]
  ],
  'dist-failure': [
    ["What if I don't set a timeout at all?", "Many client libraries then wait forever or for minutes. One hung dependency will hold your threads until your service stops answering, turning someone else's problem into your outage."],
    ["What if every layer retries three times?", "A user request through three layers can become 3 × 3 × 3 = 27 calls to the bottom service, exactly when it is already failing. Retry at one layer, usually the one closest to the user, and cap the total."],
    ["What if I retry a POST that creates an order?", "You may create two orders. Only retry operations that are idempotent, or send an idempotency key so the server can recognise the repeat."],
    ["What if 10,000 phones reconnect the moment a server restarts?", "That synchronized reconnect can knock it straight back over. Exponential backoff with jitter on the client spreads them out, and the server can shed or rate-limit the excess."],
    ["What if the error is a 400 Bad Request?", "Do not retry: the request itself is wrong and will fail the same way every time. Retry timeouts, connection errors, 503 and 429 (after the Retry-After delay)."]
  ],
  'dist-breaker': [
    ["What if the breaker trips but the dependency was fine and only one call was slow?", "The threshold is too sensitive. Trip on a failure rate over a minimum number of calls in a window, not on a single error, and tune it with real traffic."],
    ["What if there is no sensible fallback when the dependency is down?", "Then fail fast with a clear error. A quick \"try again in a minute\" is far better than a 30 second spinner that ties up resources and may cascade."],
    ["What if one slow third-party API shares a connection pool with my database calls?", "When the API slows down it can take every connection, and your database calls queue behind it. Give each dependency its own pool (a bulkhead)."],
    ["What if traffic doubles suddenly and the service is at capacity?", "Shed load: reject the excess quickly with 503 and serve the rest well, ideally dropping low-priority work like prefetches first. Trying to serve everyone makes everyone time out."],
    ["What if I only test the happy path?", "Cascading failures only show up under failure. Inject latency and errors into dependencies in staging (or carefully in production) to check breakers, timeouts and fallbacks actually work."]
  ],
  'dist-queues': [
    ["What if work arrives at 120 jobs per second and we can process 100?", "The queue grows by 20 per second forever, and waiting time grows with it. A queue only smooths bursts; you must add capacity, reduce work, or push back."],
    ["What if we run workers at 95% utilisation to save money?", "Average waits become many times the service time because any burst has nowhere to go. Keeping utilisation around 70 to 80% buys predictable latency for modest cost."],
    ["What if I need to size a thread pool for 300 requests per second at 40 ms each?", "Little's law: 300 × 0.04 = 12 requests in flight on average. Add headroom for bursts and slow outliers, so perhaps 20 to 30 threads."],
    ["What if the queue fills up with no limit?", "Memory runs out and the broker or service crashes, losing more than if you had rejected work early. Bound the queue and decide what happens when it is full."],
    ["What if two consumers need the same event, say billing and email?", "Use publish/subscribe: each subscriber gets its own copy and reads at its own pace. With a plain queue, each message would go to only one of them."]
  ],
  'dist-exactly': [
    ["What if the broker promises exactly-once delivery?", "Read the fine print: it usually means exactly-once within that broker's own transactions. As soon as your handler calls an outside system, you are back to at-least-once and need idempotent handling."],
    ["What if the server charges the card, then crashes before saving the idempotency key?", "The retry will charge again. The key and the effect must be committed together, in the same transaction, or the external call must itself carry the key (payment providers accept one)."],
    ["What if I save an order and then publish an \"order placed\" event, and the publish fails?", "The order exists but nobody downstream hears about it. Use the outbox pattern: write the event to a table in the same transaction and publish it from there, retrying until it succeeds."],
    ["What if step 3 of a 4-step saga fails?", "Run the compensating actions for steps 2 and 1 in reverse: cancel the hotel, refund the payment. Design compensations up front, and remember the in-between states are visible to users."],
    ["What if one malformed message makes the consumer crash every time?", "Without a limit it is retried forever and blocks everything behind it. After a few attempts, move it to a dead-letter queue and alert someone."],
    ["What if an AI agent writes a webhook handler?", "Ask what happens when the same webhook arrives twice or out of order, because providers retry. The handler should deduplicate by event ID and check current state before acting."]
  ]
};
