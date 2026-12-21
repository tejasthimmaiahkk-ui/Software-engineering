export const WHATIF = {
  'des-complexity': [
    ['What if the problem itself is complicated, like payroll or tax?', 'Then the complexity is essential and you cannot design it away. The goal becomes hiding it: one deep payroll module with a simple interface, so the rest of the system never has to learn the rules.'],
    ['What if I split a big class into ten small classes? Isn\'t smaller always simpler?', 'Not necessarily. If each small class exposes everything it does, a reader now has to learn ten interfaces and how they fit together. Smaller pieces help only when each one hides something.'],
    ['What if an AI agent writes the code? Does complexity still matter?', 'More than ever. The agent also has a limited context window, so a codebase where one change needs ten files is harder for it too, and you still have to review and debug what it writes.'],
    ['What if two senior engineers each add their favourite pattern to the same codebase?', 'You lose conceptual integrity: two ways to do the same thing, and every newcomer must learn both. Pick one convention, write it down, and migrate the other.'],
    ['What if a module\'s secret leaks, for example callers start parsing its file format directly?', 'The secret is now part of the interface whether you meant it or not, and changing the format breaks those callers. Close the leak by giving callers a proper method and deprecating the direct access.']
  ],
  'des-coupling': [
    ['What if two modules never call each other but both read the same database table?', 'They are still tightly coupled through the table: renaming a column breaks both. Shared databases are one of the most common forms of hidden coupling between services.'],
    ['What if I aim for zero coupling?', 'Then nothing could work together. Modules must depend on something; the goal is to depend on small, stable interfaces rather than on internals that change often.'],
    ['What if a small feature needs changes in eight modules?', 'That is the change ripple telling you the code is split along the wrong lines. The things that change together for this feature probably belong in one module.'],
    ['What if I find a dependency cycle between two packages?', 'Break it by extracting the shared part into a third module both depend on, or by inverting one dependency with an interface. Cycles stop you from testing or deploying either side alone.'],
    ['What if the team has 100 developers instead of 5?', 'Coupling then becomes a people problem as well: every tangled dependency is a meeting. Low coupling is what lets teams work in parallel without stepping on each other.']
  ],
  'des-solid': [
    ['What if I apply SOLID to a 200-line script?', 'You will probably make it worse. SOLID pays off when code lives long and changes often; for a small script, a few plain functions are clearer than interfaces and injection.'],
    ['What if my subclass overrides a method to throw "not supported"?', 'That breaks Liskov substitution: code that trusts the parent type will crash. It usually means the inheritance is wrong; split the interface or use composition instead.'],
    ['What if the database will never change? Is dependency inversion still worth it?', 'Often yes, for tests alone: business rules that depend on an interface can be tested with an in-memory fake in milliseconds. But keep it light; one interface per real boundary, not per class.'],
    ['What if every class gets its own interface "just in case"?', 'That is ceremony, not design: twice the files and no extra flexibility. Introduce an interface where you have, or clearly expect, more than one implementation or a test double.'],
    ['What if "single responsibility" is read as "one method per class"?', 'That is a common misreading. Responsibility means one reason to change, one group of people who ask for changes, and such a module can contain many methods.']
  ],
  'des-heuristics': [
    ['What if DRY and "keep things separate" seem to conflict?', 'Ask whether the duplicated code represents the same knowledge. If one business rule is copied, unify it. If two things merely look alike today and change for different reasons, let them stay apart.'],
    ['What if YAGNI makes me skip something I really do need later?', 'Cheap-to-add features cost little to defer. YAGNI should not be applied to decisions that are expensive to reverse, like data formats, public APIs or security, so think harder about those up front.'],
    ['What if the agent extracts a shared abstraction after seeing two similar functions?', 'Push back unless the two clearly share a purpose. Two examples rarely show the real variation points; a third example usually reveals that the first abstraction was wrong.'],
    ['What if an interviewer asks me to name design principles?', 'Name a few, but show judgement: give a case where the rule helps and a case where blindly following it hurts. That is the difference between memorising and understanding.'],
    ['What if the code is slow and someone says "premature optimization"?', 'It is not premature once you have measured a real problem. Profile, find the hot spot, and optimise that spot, keeping the rest of the code clear.']
  ],
  'des-models': [
    ['What if the diagram and the code disagree?', 'The code is the truth, and the diagram is now misleading. Either update it, generate it from the code, or delete it; a stale diagram does more harm than none.'],
    ['What if I skip diagrams entirely and let the agent code straight away?', 'For small changes that is fine. For anything with several services or an unusual flow, a ten-line diagram reviewed first is the cheapest place to catch a wrong design.'],
    ['What if I need to explain the system to a new teammate in ten minutes?', 'Draw one box diagram of the main parts and one sequence diagram of the most important request. Those two cover most of what a newcomer needs.'],
    ['What if the sequence diagram shows the user waiting on five services in a row?', 'That is a latency and reliability warning: the slowest service sets the response time and any outage breaks the request. Look for steps that can run in parallel or move to an async queue.'],
    ['What if I must follow strict UML notation?', 'Use it if your organisation needs it, but clarity matters more than notation. A consistent, labelled sketch that the team understands beats a perfectly notated diagram nobody reads.']
  ],
  'des-errors': [
    ['What if I catch every exception and log it, then carry on?', 'The program continues with data that may be wrong, and the real failure surfaces later, far from its cause. Catch only what you can handle meaningfully; let the rest fail loudly.'],
    ['What if a payment request times out and the client retries?', 'Without an idempotency key the customer may be charged twice. With one, the server recognises the retry and returns the original result instead of charging again.'],
    ['What if failing fast would crash a medical device or a car?', 'Then you fail safe: move to the least harmful state, alert, and degrade gracefully. Fail fast is right inside a program\'s logic; fail safe is the rule for the physical world.'],
    ['What if every internal function re-validates all its inputs?', 'The code gets noisy and slow, and the checks drift out of sync. Validate once at the boundary, convert to trusted types, and let internal code rely on those contracts.'],
    ['What if "not found" is thrown as an exception?', 'If not finding something is a normal outcome, a result value (or an optional) is usually clearer, because the caller is forced to handle it. Keep exceptions for the genuinely unexpected.']
  ]
};
