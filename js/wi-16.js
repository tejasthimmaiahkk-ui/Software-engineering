export const WHATIF = {
  'sd-method': [
    ['What if I skip straight to drawing boxes because the problem seems obvious?', 'You will design for the problem in your head, not the one in front of you. Five minutes of clarifying questions often removes half the system, or reveals the one requirement (like "never sell a seat twice") that shapes everything.'],
    ['What if I have no idea what the real numbers are?', 'Estimate anyway and say so: "assuming 10,000 daily users, 10 actions each". A rough number tells you whether you need one server or fifty; you can revise it when data arrives.'],
    ['What if the interviewer (or my manager) keeps changing the requirements mid-design?', 'That is usually the test: real requirements change. Restate the new requirement, say which earlier decisions it affects, and adjust those, rather than starting over or ignoring it.'],
    ['What if I deep-dive the login system because I know it well?', 'Spend deep-dive time on what is novel, risky or under the most load (seat holds, matching, fan-out). Login is usually solved by an existing library or service; say so and move on.'],
    ['What if I hand an AI agent a one-line request instead of these eight steps?', 'It will still produce answers for all eight, by guessing, and the guesses will look confident. Your design review then becomes archaeology. Decide the steps yourself, even briefly, and hand over a design.']
  ],
  'sd-bottleneck': [
    ['What if I fix every possible bottleneck up front?', 'You pay for complexity you may never need: sharding, multiple regions and queues everywhere slow the team down every day. Fix what the next order of magnitude requires, and know what you would do after that.'],
    ['What if the bottleneck is an external service I do not control?', 'You cannot scale it by adding your own servers. Queue calls, cache what you can, negotiate a higher limit, add a fallback provider, or degrade gracefully with a clear "try again soon".'],
    ['What if the cache goes down?', 'Every read suddenly hits the database, which was sized for the cache taking most of the load, so it may fall over too. Plan for cache loss: warm-up, request coalescing, or limiting traffic while it refills.'],
    ['What if I add more app servers but the site is still slow?', 'Then app servers were not the bottleneck. Measure where time goes; usually it is the database, a slow external call inside the request, or lock contention on hot rows.'],
    ['What if removing a single point of failure costs more than the outage would?', 'Then accepting it can be the right call, as long as it is a conscious decision: document it, monitor it, and make recovery fast (a tested restore, a runbook).']
  ],
  'sd-cases': [
    ['What if a URL shortener uses random codes instead of a counter?', 'Codes become unguessable, which is good for privacy, but each new code must be checked for a collision. With 7 base62 characters there are about 3.5 trillion codes, so collisions stay rare for a long time.'],
    ['What if a celebrity with 50 million followers posts on a pure fan-out-on-write feed?', 'One post becomes 50 million feed inserts and the fan-out queue backs up for everyone else. That is the celebrity problem; the usual fix is the hybrid: pull celebrity posts at read time.'],
    ['What if the chat app sorts messages by each phone\'s clock?', 'Phone clocks drift and can be set wrong, so replies can appear before the questions they answer. Let the server assign a sequence number per conversation and sort by that.'],
    ['What if two matching servers pick the same driver at the same moment?', 'Without a lock or lease, one driver gets two riders. Make the assignment an atomic claim that only one matcher can win, with a timeout if the driver does not respond.'],
    ['What if the payment provider times out and we do not know whether the card was charged?', 'Never just retry blindly. Retry with the same idempotency key so the provider deduplicates, query the payment status, and let reconciliation catch anything still unclear.'],
    ['What if I store the ledger balance in one column and update it on every payment?', 'You lose the history of how the balance got there, and concurrent updates can silently overwrite each other. An append-only, double-entry ledger lets you derive and audit every balance.']
  ],
  'sd-review': [
    ['What if an AI-generated design looks complete and professional?', 'Look for what is missing, not what is there: failure modes, cost, operations, consistency, personal data. Polished diagrams are cheap now; answered questions are not.'],
    ['What if the review finds twelve gaps?', 'Prioritise by the cost of being wrong. Fix the gaps that risk data loss, security or money before launch; record the rest as known risks with owners.'],
    ['What if I am the junior person reviewing a senior engineer\'s design?', 'Ask questions rather than making claims: "What happens if the cache is cold?" Good seniors welcome it, and you learn either way.'],
    ['What if every box on the checklist is ticked?', 'Check that the answers are specific: numbers, names, tested procedures. "We will add monitoring later" is a tick that should be a gap.'],
    ['What if the team cannot run the technology the design depends on?', 'That is a real flaw, not a soft concern. A simpler design the team understands, can debug at night and can hire for often beats a theoretically better one.']
  ]
};
