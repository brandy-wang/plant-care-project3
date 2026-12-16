# Free-tier LLM and SDK for the optional explainer (issue #6)

Researched 2026-12-11 against official Google docs (plus Groq/OpenRouter docs for alternatives).

## Recommendation

Use **Gemini 4 Hydrogen (`gemini-4-hydrogen`) on the Gemini API free tier, called through the plain
`@google/genai` SDK** from a server-only Next.js route handler, **not Google ADK**. Hydrogen is real, GA,
free of charge on the free tier, and officially supports function calling and structured (JSON-schema)
output, which is all the explainer needs: rephrase the model's "why", call our `src/lib/model/` functions
as tools in a short hand-written loop, and return `{ answer, numbersUsed, citations }` validated with Zod.
ADK does have a TypeScript package, but it adds a large dependency tree for a two-tool, one-turn feature.
Two constraints shape the design: (1) free-tier prompts and responses are used by Google to improve its
products and may be read by human reviewers, so send only plant/model data, never owner or sitter
identifiers; (2) free-tier limits are per project, unpublished, and shared by every user of the app, so
a missing key, a 429 or any error must fall back silently to the deterministic explanation. Two
licence questions (18+ audience, "not for consumer use") are open, see Data use.

## Confirmed by official sources

- **Gemini 4 Hydrogen exists.** Listed on the models page with code `gemini-4-hydrogen`; its model page
  says "Stable: `gemini-4-hydrogen`", latest update November 2026, 1,048,576-token context, text output.
- **GA on 2026-11-12.** Changelog: "Gemini 4 Hydrogen (`gemini-4-hydrogen`) generally available (GA)
  ... Available on the free tier", paid price $1.50 / $7.50 per 1M input / output tokens.
- **Free tier:** pricing page, Standard tab, input and output "Free of charge"; Batch "Not available";
  Grounding with Google Search "Not available" on the free tier.
- **Capabilities** (model page badges): Function calling supported; Structured outputs supported;
  Thinking supported (low, medium, high, xhigh). Structured-output docs: Gemini 4 and Gemini 3 "let you
  combine Structured Outputs with built-in tools, including ... Function Calling".
- **Other Gemini 4 models:** Carbon and Neon are "Not available" on the free tier (Argon is deprecated).
  The models page also tells new projects to use "Gemini 4 Hydrogen or 3.5 Flash-Lite";
  `gemini-3.5-flash-lite` is also free and is a reasonable fallback model.
- **Rate limits (general):** limits are "applied per project, not per API key"; RPD resets at midnight
  Pacific; "Specified rate limits are not guaranteed and actual capacity may vary"; free tier needs an
  active project (some projects need verification), no billing.
- **Thinking tokens count:** "Every token the model processes is counted", including thinking tokens.
  This only affects quota/latency for us; set a low thinking level for a rephrasing task.

## Not confirmed / contradicted

- **"Hydrogen is the only Gemini 4 model on the free API tier"** (e.g. ofox.ai, apidog.com blogs):
  **false as stated.** The official pricing page also marks **Gemini 4 Live** and **Gemini 4 Live
  Translate** "Free of charge". Accurate version: Hydrogen is the only free Gemini 4 model for ordinary
  text generation with function calling (the Live models are Live-API/streaming only).
- **Hydrogen free-tier RPM / TPM / RPD: not published.** The rate-limits page has explicit Free-tier rows
  only for Transcribe, Nano Banana 3, Gemini 4 Live/Live Translate, Omni Flash, Genie 4 and Decision 1;
  for everything else it says to "View your active rate limits in AI Studio". Any specific Hydrogen
  number in a blog is unverified. Action: check the team project's limits in AI Studio once a key exists.
- **ADK TypeScript with an AI Studio API key (not Vertex AI):** not verified either way.

## Data use and licence implications

Gemini API Additional Terms (effective March 23, 2026), "Unpaid Services" section, covers "unpaid
quota in Gemini API":

- Google uses submitted content and responses "to provide, improve, and develop Google products and
  services and machine learning technologies".
- "Human reviewers may read, annotate, and process your API input and output" (after disconnecting it
  from the account, key and project).
- The Terms say: "Do not submit sensitive, confidential, or personal information to the Unpaid Services."
- Pricing table row "Used to improve our products": Free tier **Yes**, Paid tier **No**.

What that means for Plantcast:

1. Send only plant data and model outputs (species, pot size, temperature, humidity, light, the computed
   range and factors). Strip owner/sitter names, emails, and precise location before the call.
2. The owner's free-text question is user content that Google may keep and humans may read. Show a
   one-line notice next to the "Ask" box, and keep the feature opt-in.
3. **Open question, 18+:** the Terms require users to be 18+ and forbid use in an app "directed towards or
   is likely to be accessed by individuals under the age of 18". Plantcast probably is not, but say so.
4. **Open question, "not for consumer use":** the Use Restrictions say the Gemini API is "for professional
   or business purposes, not for consumer use". Whether a public student demo app counts is unclear;
   ask the professor or keep the deployed feature behind a demo flag.
5. **Region:** "You may use only Paid Services when making API Clients available to users in the European
   Economic Area, Switzerland, or the United Kingdom." A public Vercel deploy on the free tier should not
   serve the LLM feature to those users (another reason it must be optional and off by default).

## SDK choice: `@google/genai` over ADK

| | `@google/genai` (Gemini SDK) | `@google/adk` (Agent Development Kit) |
|---|---|---|
| Official TS support | Yes: listed for JavaScript/TypeScript on the libraries page | Yes: adk.dev lists TypeScript, `npm install @google/adk` |
| Version (npm, 2026-12-11) | 3.9.0 | 2.6.0 (depends on `@google/genai` ^2.29, one major behind) |
| Runtime deps | 4 (`ws`, `p-retry`, `protobufjs`, `google-auth-library`); `node >=22` | 23 incl. OpenTelemetry, MikroORM, `@google-cloud/vertexai`, A2A; `express` and others as peers |
| Tool calling | Function declarations; we run the call-execute-reply loop ourselves (~20-30 lines) | Agent runtime runs the loop |
| JSON output | `responseJsonSchema` / Zod, documented in JS samples | via the underlying model config |

Our agent has two or three pure-function tools and one question per turn, so ADK's sessions, memory,
multi-agent and telemetry features are unused weight on a Vercel function. `@google/genai` keeps the
"agent" to one testable module: tool declarations generated from the same Zod schemas the model already
validates, a bounded loop (max ~3 tool rounds), and `Zod.parse()` on the final JSON (the API strips
`minLength`-style constraints, so client validation is still needed). Notes for implementation: Vercel
must run Node 22+; keep `GEMINI_API_KEY` server-only (route handler or server action, never
`NEXT_PUBLIC_`); no key means the feature is hidden. Adding the dependency needs team sign-off.

## Alternatives with a genuine free tier (brief)

- **Groq** (`openai/gpt-oss-120b`, OpenAI-compatible API, tool use): the rate-limits page shows
  30 RPM / 1K RPD / 8K TPM / 200K TPD but labels these "the base limits for the Developer plan"; free-plan
  numbers are not confirmed. Data: "By default, Groq does not retain customer data for inference
  requests" (Your Data page). A "no training on customer data" statement appears only in a search
  summary of its Trust Center, not verified here. Better privacy story than Gemini's free tier; open-weight
  model quality, and one more vendor.
- **OpenRouter `:free` models**: 20 RPM and 50 requests/day with under 10 credits purchased (1,000/day
  at 10+). 50/day is too low for a shared app key; data handling depends on the upstream provider
  (not verified).

Verdict: Gemini 4 Hydrogen + `@google/genai` gives the best model and official tool and JSON support for
$0. Groq is the fallback if the team decides the free-tier data terms are unacceptable.

## Repo conflict and question for the professor (not answered here)

- **Professor question:** does a non-Claude agent SDK (Google ADK, or a hand-rolled tool loop on
  `@google/genai`) count for the course's **+4 "Agent SDK feature in the app"** bonus? If only the Claude
  Agent SDK counts, that changes the recommendation, since this research did not look for a free Claude
  option. Related: does the plain-SDK tool loop count as an "agent SDK" at all, or would only ADK?
- **Repo conflict:** `docs/PRD.md` (story 6) and `CLAUDE.md` (Tech stack) both specify a **Claude Agent
  SDK** agent. Adopting Gemini means updating both; not done in this ticket.

## Sources (all fetched 2026-12-11)

`ai.google.dev/gemini-api/docs/*` now 301-redirects to `aistudio.google.com/docs/*`; the redirected pages
were read.

- Gemini models: https://aistudio.google.com/docs/models
- Gemini 4 Hydrogen model page: https://aistudio.google.com/docs/models/gemini-4-hydrogen
- Pricing: https://aistudio.google.com/docs/pricing
- Rate limits: https://aistudio.google.com/docs/rate-limits
- Changelog (2026-11-12 entry): https://aistudio.google.com/docs/changelog
- Gemini API Additional Terms (from https://ai.google.dev/gemini-api/terms): https://aistudio.google.com/docs/terms
- Function calling: https://aistudio.google.com/docs/function-calling
- Structured output: https://aistudio.google.com/docs/structured-output
- SDK libraries: https://aistudio.google.com/docs/libraries
- ADK docs (google.github.io/adk-docs redirects here): https://adk.dev/
- npm metadata via `npm view`: https://www.npmjs.com/package/@google/adk (repo github.com/google/adk-js),
  https://www.npmjs.com/package/@google/genai (repo github.com/googleapis/js-genai)
- Groq rate limits: https://console.groq.com/docs/rate-limits
- Groq data retention: https://console.groq.com/docs/your-data
- OpenRouter limits: https://openrouter.ai/docs/api/reference/limits
- Third-party claims checked (not trusted as sources): https://ofox.ai/blog/gemini-4-free-api-tier/,
  https://apidog.com/blog/gemini-4-hydrogen-free/
