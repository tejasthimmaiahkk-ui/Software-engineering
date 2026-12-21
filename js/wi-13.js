// What if…? questions for Part 13: Performance and scale
export const WHATIF = {
  'perf-bigo': [
    ['What if my O(n²) code is only ever run on 50 items?', 'Then it is fine, and probably faster than a clever alternative. 50 squared is 2,500 steps, which is nothing. Write it down as an assumption, because "only 50 items" has a habit of becoming 50,000 a year later.'],
    ['What if the data grows 1,000x?', 'O(n) work grows 1,000x, O(n log n) a bit more, and O(n²) grows a million times: a 1 ms job becomes about 17 minutes. That is why the growth class matters more than today\'s timing.'],
    ['What if two algorithms have the same Big-O?', 'Then constant factors, memory use and cache behaviour decide, and only a benchmark on realistic data can tell you. Big-O narrows the choice; measurement makes it.'],
    ['What if the slow part is a database query inside a loop?', 'That is the N+1 problem: one query per item instead of one query for all items. Fetch in a single query (a join or an IN list) and the cost drops from n round trips to one.'],
    ['What if an interviewer asks for the complexity of my solution?', 'Give time and space, say what n is, mention the worst case and any average-case assumption (like hashing). Then say how you would change it if n were 100x bigger; that is the senior part of the answer.']
  ],
  'perf-concurrency': [
    ['What if I double the cores and nothing gets faster?', 'The work is either serial (a lock, a single-threaded step) or not CPU-bound at all, for example waiting on the database. Profile first; more cores only help the parallel, CPU-heavy part.'],
    ['What if my server mostly waits on network calls?', 'Use async I/O or a modest thread pool so one machine can keep thousands of requests waiting cheaply. Adding cores does little when the CPU is idle.'],
    ['What if 99% of the work is parallel?', 'Amdahl still caps you at 100x, and you reach half of that only around 100 cores. In practice coordination costs (locks, merging results, network) grow with cores and eat into it further.'],
    ['What if I spawn one thread per request?', 'It works at small scale, then memory and context switching collapse the server under load. Use a bounded pool or async I/O, and decide what happens when the pool is full (queue, reject, or shed).'],
    ['What if the AI agent adds parallelism to a loop that touches shared data?', 'You may get race conditions that tests rarely catch. Ask it to show what data each parallel task reads and writes, and to make tasks independent or protect shared state explicitly.']
  ],
  'perf-race': [
    ['What if my tests always pass but production totals are slightly wrong?', 'Classic sign of a race condition: it only appears when timing lines up under real concurrency. Look for read-modify-write on shared data without a lock, atomic operation or transaction.'],
    ['What if I put one big lock around everything?', 'It will be correct and slow: every thread queues on that lock, so your program is effectively single-threaded again. Lock the smallest region that protects the shared data, or avoid sharing.'],
    ['What if two threads each hold a lock the other needs?', 'Deadlock: both wait forever. Prevent it by always taking locks in the same global order, using timeouts, or designing so a thread never holds two locks at once.'],
    ['What if two users book the last seat at the same moment?', 'It is the same race at database level. Use a transaction with a conditional update ("set booked if still free"), a unique constraint, or optimistic locking with a version number, so one booking wins and the other gets a clear error.'],
    ['What if I use an atomic counter instead of a lock?', 'For a single counter that is the right tool: the CPU does read-add-write as one indivisible step, which is faster than a lock. It does not help when several values must change together; that still needs a lock or a transaction.']
  ],
  'perf-measure': [
    ['What if I optimize the code I think is slow without profiling?', 'You will usually optimize the wrong thing. Studies and experience agree that intuition about hot spots is poor; ten minutes with a profiler beats a day of guessing.'],
    ['What if the average latency is fine but users still complain?', 'Look at p95 and p99. A 100 ms average can hide 1% of requests taking 5 seconds, and a page that makes 50 calls will hit that slow 1% on most loads.'],
    ['What if fixing the biggest bottleneck only helps a little?', 'Then another bottleneck was close behind, or the work you sped up overlaps with waiting elsewhere. Profile again after every change; the constraint moves.'],
    ['What if the profile shows the time is spent waiting, not computing?', 'Then the bottleneck is I/O: database, network or disk. Look at query plans, batching, caching and parallel requests rather than tuning code.'],
    ['What if we skip load testing before launch?', 'You will learn your real capacity from your users, during your busiest moment. Even a rough load test tells you which component breaks first and roughly when.']
  ],
  'perf-ladder': [
    ['What if we start with microservices and sharding on day one?', 'You pay the complexity cost (deployments, networking, data consistency, on-call) for scale you do not have, and you move slower while finding product fit. Start simple, keep the code modular, and climb the ladder when measurements say so.'],
    ['What if we just buy a much bigger server?', 'Often a great answer: vertical scaling is quick and needs no redesign. It stops working at the biggest available machine, and it is still a single point of failure, so plan the next step before you hit the ceiling.'],
    ['What if the app servers keep user sessions in memory?', 'Then a user must keep hitting the same server, and losing that server logs people out. Move sessions to a shared store (or signed tokens) so servers are stateless and interchangeable.'],
    ['What if users see old data after adding read replicas or a cache?', 'That is replication lag or stale cache. For things users just changed, read from the primary or update the cache on write ("read your own writes"); accept a little staleness only where it does not matter.'],
    ['What if our traffic is 100x higher for one hour a year (a sale, an exam result)?', 'Design for that peak specifically: autoscaling with warm-up, a queue to level the load, a CDN for static pages, and load shedding for non-critical features. Load test at the peak level before the day.'],
    ['What if we pick the wrong shard key?', 'You get hot shards (one celebrity user or one big customer overloads a shard) or every query must hit all shards. Choose a key that spreads load evenly and matches how you most often query; changing it later means moving all the data.']
  ],
  'perf-patterns': [
    ['What if the cache goes down?', 'With cache-aside, every request falls through to the database, which may not survive the sudden load. Size the database to survive at least a partial cache loss, and warm caches gradually after restarts.'],
    ['What if a deploy changes a script but the CDN keeps serving the old one?', 'Use versioned file names (a content hash in the name) so each deploy points to new URLs and old copies never need purging.'],
    ['What if the queue keeps growing?', 'Workers are slower than producers. Add workers, speed up processing, or shed low-priority work, and alert on queue age, not just length, because old messages mean slow results for users.'],
    ['What if one deployment stamp fails?', 'Only the customers on that stamp are affected, which is the point: stamps limit the blast radius. You need a way to move or fail over those customers.'],
    ['What if we have no plan for overload?', 'The usual result is that every request slows down until timeouts and retries pile up and nothing succeeds. Rejecting a share of requests quickly keeps the rest working.']
  ],
  'perf-envelope': [
    ['What if my estimate is off by 2x?', 'That is fine; the goal is the right power of ten. The design for 50 requests per second and for 100 is the same, but 50 and 50,000 are different systems.'],
    ['What if I forget the peak factor?', 'You size for the average and fall over every evening. Traffic is usually lumpy by hour, by weekday and around events, so size for the peak and add headroom for failures.'],
    ['What if I mix up bits and bytes?', 'Your bandwidth is off by 8x. Network speeds are usually quoted in bits per second, file sizes in bytes; write the unit on every line.'],
    ['What if storage looks tiny for text but huge for images?', 'Normal: a message is a few hundred bytes, a photo a few hundred kilobytes, a video many megabytes. Media changes the design, usually pushing you to object storage and a CDN.'],
    ['What if an interviewer asks me to estimate system scale?', 'State assumptions out loud, round to friendly numbers (a day is about 10⁵ seconds), show each multiplication with units, and sanity-check the result against something familiar. The reasoning matters more than the exact number.']
  ],
  'perf-cost': [
    ['What if our servers run at 10% CPU all day?', 'You are paying for about ten times the compute you use. Right-size to smaller machines, consolidate, or use autoscaling so capacity follows load.'],
    ['What if we use spot instances for the main web servers?', 'They can be reclaimed at short notice, so you risk sudden capacity loss. Use them for interruptible work like batch jobs and CI, or as a top-up layer over reliable on-demand or reserved capacity.'],
    ['What if the egress bill is larger than compute?', 'You are sending a lot of data out, often media or large API responses. Put a CDN in front, compress, cache, and avoid moving data between clouds or regions unnecessarily.'],
    ['What if cost per request rises as we grow?', 'The design does not scale economically: perhaps an expensive per-call API, a database plan priced by load, or logs that grow faster than traffic. Find the line item growing fastest and redesign that part.'],
    ['What if the AI agent adds a paid API call in a hot loop?', 'A few cents per call times millions of requests is a big bill. Ask for calls to be batched or cached, set budget alerts, and review any new paid dependency before shipping.']
  ]
};
