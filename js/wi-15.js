export const WHATIF = {
  'ai-llm': [
    ['What if I set temperature to 0? Is the output then guaranteed to be the same every time?', 'Usually close, but not guaranteed: tiny numeric differences in the hardware, batching and provider updates can still change the output. Design as if answers can vary, and test with several runs.'],
    ['What if the model confidently cites a library function that does not exist?', 'That is a hallucination: it produced a plausible name, not a looked-up one. Ask for the docs link or source file, run the code, and prefer giving the model the real API docs in its context.'],
    ['What if my document is bigger than the context window?', 'The part that does not fit is simply invisible to the model. Split it and retrieve only the relevant pieces (RAG), summarise sections first, or process it in chunks and combine the results.'],
    ['What if I ask about something that happened after the knowledge cutoff?', 'The model either says it does not know or, worse, guesses from older patterns. Give it the fresh facts in the prompt or a search tool, and treat any unsourced recent claim as unverified.'],
    ['What if the model is great at writing a sorting function but bad at counting words in my essay?', 'Common code appears millions of times in training data, so it predicts it well. Counting needs exact step-by-step tracking that token prediction does poorly; give it a tool (run code) for anything exact.'],
    ['What if a longer prompt always gives better answers?', 'Not always. More context costs more, slows responses, and relevant details buried in the middle of a long prompt can get less attention. Give the model what it needs, ordered with the important parts first and last.']
  ],
  'ai-rag': [
    ['What if I just fine-tune the model on my documents instead of using RAG?', 'Fine-tuning shapes style and format well but is a poor way to store facts: it is costly to update, cannot cite sources, and still hallucinates. Use RAG for knowledge, fine-tuning (if ever) for behaviour.'],
    ['What if the right chunk exists but never shows up in the top-k?', 'That is a retrieval miss, and no prompt tweak will fix it. Try hybrid search (keywords plus meaning), better chunking, adding titles to chunks, or a re-ranker over a larger first set of hits.'],
    ['What if a policy changes but nobody rebuilds the index?', 'The system confidently answers from the old version, with a citation that looks trustworthy. Re-index on document change (or on a schedule), store a "last updated" date with each chunk, and show it to users.'],
    ['What if the question needs facts from five different documents?', 'Plain top-k may only find two of them. Raise k with a re-ranker, break the question into sub-questions and retrieve for each, or let an agent search iteratively.'],
    ['What if a user asks about data they are not allowed to see?', 'Retrieval must respect permissions: filter chunks by the user\'s access rights before they reach the prompt. If a chunk gets into the prompt, assume the model may repeat it.'],
    ['What if the model ignores the passages and answers from memory anyway?', 'Tell it plainly to answer only from the passages and say when the answer is missing, require citations, and check in your eval that every claim maps to a cited chunk.']
  ],
  'ai-agents': [
    ['What if I give a coding agent my production database credentials so it can "just check"?', 'One misread instruction or injected prompt could delete or leak real data. Give it a read-only replica or a sandbox with fake data, and require human approval for anything irreversible.'],
    ['What if the agent loops forever, trying the same fix again and again?', 'Set limits: a maximum number of steps, time or cost per task, and a rule to stop and report when the same error repeats. A stuck agent should ask, not keep spending.'],
    ['What if I split one task across five agents to finish faster?', 'It helps only if the pieces are truly independent (research different libraries, review different files). Tightly coupled work suffers: agents overwrite each other and the coordination cost eats the gain.'],
    ['What if a tool returns a misleading result, like "tests passed" when zero tests ran?', 'An agent without a verification step will report success. Build checks that look at the evidence (how many tests ran, what changed) and ask agents to report what they verified.'],
    ['What if I connect an MCP server I found online?', 'You are giving its code access to whatever the agent can reach, and its tool descriptions go straight into the model\'s context. Treat it like any dependency: trusted source, least privilege, and review what it can do.'],
    ['What if the task needs 50 steps?', 'At 95% per step, a 50-step run succeeds cleanly under 10% of the time. Break it into smaller tasks that each end in a check, so errors are caught early instead of stacking up.']
  ],
  'ai-evals': [
    ['What if I test my AI feature by trying five prompts by hand and it looks fine?', 'That is a vibe check, not an eval. Build a golden set from real inputs, including the nasty ones, and run it on every change so you notice when something gets worse.'],
    ['What if the overall pass rate goes up after a prompt change?', 'Look at which cases flipped. A gain on easy cases can hide a new failure on a critical one (like a refund promise). Track regressions per case, not just the average.'],
    ['What if I use the same model as the judge that produced the answers?', 'Judges tend to favour their own style and longer answers. Use clear rubrics, check the judge against human ratings on a sample, and prefer exact or rule-based checks where they exist.'],
    ['What if a request costs a fraction of a cent? Do I need to care about cost?', 'Multiply by traffic and agent loops: one user action may make ten calls with long prompts, a million times a day. Measure cost per 1,000 requests and per user action, then use caching and smaller models for easy work.'],
    ['What if someone hides instructions in an email my assistant reads?', 'That is indirect prompt injection. Mark external content as untrusted, filter outputs, and above all limit what the assistant can do (no sending, paying or deleting without a human).'],
    ['What if a smaller, cheaper model passes the eval almost as well?', 'Then route to it, at least for the easy cases, and keep the big model for the hard ones. Re-run the eval when anything changes, because the margin can disappear.']
  ],
  'ai-directing': [
    ['What if I just type "add login" and let the agent figure it out?', 'It will, by guessing: which users, which library, which error messages, whether to build password reset too. You then spend the saved time reviewing choices you would not have made.'],
    ['What if the agent says "all tests pass"?', 'Read the tests. Check they cover your acceptance criteria and would fail if the feature broke; a test that only checks a mock was called proves nothing.'],
    ['What if the agent adds a package I have never heard of?', 'Check it exists, who maintains it, how widely it is used, and whether you need it at all. Made-up package names are a known attack route: someone registers the name with malware.'],
    ['What if the change touches 40 files?', 'Ask the agent to split it into smaller steps, each with its own reviewable diff and passing tests. A diff you cannot read carefully is a diff you are approving blind.'],
    ['What if I keep repeating the same instructions in every chat?', 'Put them in a context file in the repo (like AGENTS.md or CLAUDE.md): how to build, run tests, conventions, things never to do. Every session then starts with them.'],
    ['What if an interviewer asks whether AI makes engineers less necessary?', 'A strong answer: it shifts the scarce skill from typing code to deciding what to build, specifying it, and judging the result. Those are exactly the senior skills this site is about.']
  ]
};
