export const WHATIF = {
  'dom-language': [
    ['What if the business experts themselves use two words for the same thing?', 'Ask them which one they mean and agree on one, or discover that there really are two concepts. Either way, write the decision in the glossary; the disagreement is often a hidden requirement.'],
    ['What if we just make one Customer table for everyone because it is simpler?', 'It is simpler for about a month. Then every team adds fields, "status" gets four meanings, and every change needs four teams to agree. Separate models with translation cost less over the system\'s life.'],
    ['What if two bounded contexts need the same customer\'s email address?', 'Each keeps its own copy in its own model, and one context is the source of truth that publishes changes. Duplicated data across contexts is normal; duplicated ownership is the problem.'],
    ['What if the code uses developer words like "UserRecord" while the business says "Member"?', 'Every conversation now needs mental translation, and requirements get lost in it. Rename the code to match the business language; the agent can do the rename safely across the codebase.'],
    ['What if a startup has only one team? Do bounded contexts still matter?', 'The boundaries matter even when one team owns them all, as modules rather than services. Drawing them early makes it cheap to split the work later when the team grows.']
  ],
  'dom-blocks': [
    ['What if I make Address an entity with its own ID?', 'Usually a mistake: you now have to track address identity, updates and sharing for no benefit. Treat it as a value object; when a customer moves, replace the address value.'],
    ['What if an aggregate contains the customer, all their orders and all their payments?', 'It becomes huge: every change locks it and every load is slow. Make Order its own aggregate and refer to the Customer by ID.'],
    ['What if two aggregates must change together in one business action?', 'Prefer changing one aggregate per transaction and updating the other through a domain event (eventual consistency). If they truly must be consistent at every moment, the boundary may be wrong.'],
    ['What if all business logic sits in services and entities are just getters and setters?', 'That is an anemic domain model. The rules get scattered across services and are easy to bypass; move behaviour into the entities and aggregates that own the data.'],
    ['What if another team\'s code updates line items with SQL directly?', 'Then the Order root cannot protect its invariants, and the model lies about what is guaranteed. Make the repository the only way in and treat direct table access as a bug.']
  ],
  'dom-strategic': [
    ['What if we build our own payment system because the provider\'s fee feels high?', 'Payments are generic and heavily regulated; building them costs years and a security burden. Spend that effort on the core domain unless payments are your actual business.'],
    ['What if the core domain is outsourced to a vendor?', 'You hand your competitive advantage to someone else and cannot change it at your own pace. Core is the one thing you should own and understand deeply.'],
    ['What if we are downstream of a team that ignores our requests?', 'That is a conformist situation whether you like it or not. Either accept their model, or protect yourself with an anticorruption layer so their changes stop at the boundary.'],
    ['What if a shared kernel keeps growing?', 'It is turning into a shared monolith that couples both teams. Shrink it back to the few truly shared concepts and give each context its own model for the rest.'],
    ['What if the legacy system is a big ball of mud that we cannot rewrite?', 'Draw a boundary around it, put an anticorruption layer in front, and build new features outside it. Over time you can move pieces out (the strangler approach) without a risky big-bang rewrite.']
  ],
  'dom-patterns': [
    ['What if an agent wraps everything in factories and interfaces "for flexibility"?', 'Ask which change each one makes easier. Patterns without a real problem add files and indirection and make the code harder for people and agents to follow.'],
    ['What if I use a Singleton for the database connection?', 'It works, but it hides a global dependency and makes tests share state. Create one instance at startup and pass it in; you still get one connection pool.'],
    ['What if my switch statement on payment type grows every month?', 'That is the classic smell for Strategy (or simple polymorphism): one class per payment method behind an interface, chosen once.'],
    ['What if an interviewer asks for the difference between Adapter, Facade and Decorator?', 'Adapter changes an interface to one you expect, Facade gives a simpler interface to a whole subsystem, and Decorator keeps the same interface while adding behaviour.'],
    ['What if I find a pattern that is not in the Gang of Four book?', 'Plenty exist: repository, circuit breaker, retry, outbox. A pattern is just a named, proven solution; what matters is that the team shares the name and the reason.']
  ],
  'dom-state': [
    ['What if two requests try to ship and cancel the same order at the same moment?', 'Both may read "Paid" and both succeed unless the transition is protected. Use a transaction with a version check (optimistic locking) so the second transition sees the new state and is rejected.'],
    ['What if the business adds a new state, like "On hold"?', 'Add it to the transition table with its allowed events, and the compiler or tests show every place that must handle it. With boolean flags you would hunt through every if statement.'],
    ['What if I store the state as free text in the database?', 'Typos and unknown values will appear. Use an enum or a constrained column, and validate transitions in one place.'],
    ['What if someone needs to know when and why an order became Cancelled?', 'Record each transition as an event with a timestamp and reason. The history is invaluable for support, audits and debugging.'],
    ['What if a lifecycle has dozens of states and parallel parts?', 'Look at hierarchical state machines (statecharts) or a workflow engine. Keep the rule: every state and transition is explicit, never implied by a combination of flags.']
  ]
};
