# How software gets built

An illustrated, interactive field guide to software engineering at a senior level: deciding **what** to build and **how** to build it, for people who direct the work while AI agents write much of the code.

16 parts (requirements, design, domain modeling, architecture, data, distributed systems, APIs, testing, delivery, reliability, security, scale, teams, building with AI, system design), 92 live demos, a "What if…?" question set with hidden answers after every topic, and a searchable glossary of 870+ terms.

Open `index.html` through any static web server (it uses ES modules, so opening the file directly from disk won't run the demos), or view it on GitHub Pages.

## Sources
Distilled from free software engineering books and references: *Software Engineering at Google*, *Site Reliability Engineering*, *Building Secure & Reliable Systems*, the *SWEBOK Guide v4.0*, Eric Evans's *Domain-Driven Design Reference*, Marco Tulio Valente's *Software Engineering: A Modern Approach*, Mikito Takada's *Distributed Systems for Fun and Profit*, and Microsoft's *Cloud Design Patterns*. Links are in the page footer. The text is original explanation, not copied from the books.

## Structure
- `parts/NN-*.html`: one HTML fragment per part
- `js/d-NN.js`: demos for that part; `js/wi-NN.js`: What if questions; `js/gl-NN.js`: glossary terms
- `js/core.js`: demo helpers; `js/main.js`: What if, glossary, navigation
- `tools/build.py` assembles `index.html` from `src/` and `parts/`; `tools/test.mjs` smoke-tests every demo with jsdom
