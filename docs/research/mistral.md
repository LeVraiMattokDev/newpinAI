# Mistral API research for PinAI (2026-11-24)

Method: public docs only (docs.mistral.ai, help.mistral.ai, legal.mistral.ai, mistralai GitHub, OpenAPI spec at https://docs.mistral.ai/openapi.yaml). No authenticated calls. Anything not found is marked "not documented". Several docs pages were summarised by a fetch tool; the OpenAPI spec was parsed directly.

## 1. Chat completions

- Endpoint: `POST https://api.mistral.ai/v1/chat/completions`, `Authorization: Bearer $MISTRAL_API_KEY`. Source: https://docs.mistral.ai/api/endpoint/chat , https://docs.mistral.ai/api
- Request properties (OpenAPI `ChatCompletionRequest`): model, messages, stream (default false), max_tokens, min_tokens, temperature (recommended 0.0-0.7), top_p, top_k, stop, random_seed, n, response_format (text/json_object/json_schema), tools, tool_choice, parallel_tool_calls, presence/frequency/repetition_penalty, logprobs, prediction, metadata, guardrails, prompt_cache_key, service_tier (auto|standard_only), safe_prompt, reasoning_effort, prompt_mode. Source: https://docs.mistral.ai/openapi.yaml
- Reasoning parameter: `reasoning_effort` (schema enum: none, minimal, low, medium, high, xhigh). `prompt_mode` accepts only `"reasoning"`. Source: https://docs.mistral.ai/api/endpoint/chat
  - Per-model accepted values are documented only for some models. `zai-glm-5-3`: low, high, max (https://docs.mistral.ai/capabilities/reasoning). Note `max` is not in the generic schema enum, so the generic schema is not the source of truth per model.
  - For `deepseek-v4-1-flash-1017` and for `zai-glm-5-3-flash` (exact model id), allowed values are not documented on the pages I found. Your local Vibe catalog (none/low/high/max for DeepSeek, low/high/max for GLM) is the only source. Verify with a live call.
- Non-stream response: `id, object, created, model, choices[], usage`. Reasoning: `message.content` becomes an array of chunks: `{type:"thinking", thinking:[{type:"text", text}]}` then `{type:"text", text}`. For `zai-glm-5-3`, content is always a chunk list; for models with `none`, content is a plain string. (https://docs.mistral.ai/capabilities/reasoning). ThinkChunk schema also has optional `signature` and `closed` fields (OpenAPI).
- No `reasoning_content` field exists in the schema. Not documented.
- Multi-turn: docs say to send the full assistant message including ThinkChunk back; stripping it "significantly degrades output quality" (reasoning page, paraphrase).
- Streaming (SSE): `stream:true` gives `text/event-stream`, "data-only server-side events", ending with `data: [DONE]` (https://docs.mistral.ai/api/endpoint/chat). Each event is a `CompletionChunk`: `id, object, created, model, usage?, choices[{index, delta, finish_reason, logprobs?}]`; `delta` = `DeltaMessage {role, content, tool_calls, tool_call_id, index, metadata}` where `content` is string | null | array of ContentChunk (OpenAPI; mistralai/client-python docs/models/completionchunk.md, deltamessage.md).
  - Reasoning stream shape (reasoning page): phase 1 `delta.content` is a list containing a thinking chunk; transition event has a list with the closing thinking chunk plus first text chunk; phase 3 `delta.content` is a plain string. So the client must handle both string and array `content`.
- Usage object (`UsageInfo`, OpenAPI, `additionalProperties:false`): `prompt_tokens, completion_tokens, total_tokens, prompt_audio_seconds, service_tier`. There is NO cached-tokens field in the schema. Cached tokens are billed at 10% of the input price (chat docs), but where they are reported in `usage` is not documented. (The Python SDK UsageInfo also allows extra fields; not documented what they contain.)
- Is usage in the last stream chunk? `CompletionChunk.usage` is optional. Known-limitations page says "`stream_options.include_usage` must be explicitly set to receive token usage in stream events" (https://docs.mistral.ai/resources/known-limitations), but `stream_options` is NOT in the OpenAPI request schema (conflict between docs). Treat as undocumented/ambiguous: test live, and send `stream_options:{include_usage:true}` defensively, with a fallback of counting tokens yourself.

## 2. GET /v1/models

Source: https://docs.mistral.ai/api/endpoint/models. Schema: `{object:"list", data:[model cards]}`; the page's example shows a bare array (docs inconsistent, handle both). Card fields: `id, object:"model", created, owned_by, capabilities{completion_chat, completion_fim, function_calling, fine_tuning, vision, classification}, max_context_length, aliases, name/description, root, job, archived, type`. Query params: `provider`, `model`. Reasoning levels are not in this response (not documented).

## 3. Errors and rate limits

Source: https://docs.mistral.ai/resources/error-glossary
- Most errors: JSON `{object, message, type, param, code (4-digit string), raw_status_code}`.
- 400 bad request (e.g. invalid model code 1500; temperature 0 with top_p<1 code 3054).
- 401: body `{"detail":"Invalid API Key"}` (different shape).
- 403: permission, e.g. model outside tier or workspace restriction.
- 422: `{"detail":[{loc, msg, type, input?, ctx?}]}` (also in OpenAPI `HTTPValidationError`; OpenAPI lists only 200 and 422 for chat).
- 429: rate limit OR model out of capacity; per-second/minute and capacity clear on retry; monthly limit or limit 0 (Free mode) does not.
- 500, 502 (wait 30-60s), 503 (overloaded/capacity, backoff or try another model), 504 (timeout).
- Headers: `Retry-After`, `x-ratelimit-limit-*`, `x-ratelimit-remaining-*` (error glossary). Known-limitations page names only `X-RateLimit-Remaining`. Exact suffixes not documented.
- Limits: requests/second, tokens/minute, tokens/month, per model, per organization (https://help.mistral.ai/en/articles/698531 ; https://docs.mistral.ai/resources/known-limitations says "Limits apply per organization"). Tiers rise with cumulative billed amount; Free mode has no API access (https://docs.mistral.ai/admin/billing-usage/usage-limits).
- Streams time out after 10 minutes of inactivity (known-limitations).

## 4. Quota / usage API and plan limits

- Admin API (`https://api.mistral.ai/v1/admin`, header `x-api-key` with an Admin key): `/usage` (billing usage by month/year/workspace), `/spend-limit` GET/POST, `/rate-limit`, Le Chat and Vibe analytics. Enterprise plans only; a standard API key does not work. Source: https://docs.mistral.ai/admin/admin-api/usage-metrics . It is not documented to expose a Vibe/subscription plan budget remainder.
- No public endpoint to read remaining plan budget with a normal key: not documented. UI only: Admin Panel > Subscription (plan, included usage, estimated usage) and Code > CLI (monthly API and Vibe usage) (https://help.mistral.ai/en/articles/698531, search summary of https://docs.mistral.ai/admin/billing-usage/subscriptions). API usage dashboard: Admin Panel > API > Usage.
- Budget period: Mistral describes the Vibe plan budget as MONTHLY ("your Vibe plan's monthly budget", help 698531; "Free mode includes a monthly usage budget", usage-limits). I found NO "$X per week" envelope and no weekly reset day documented. Pricing page gives only qualitative limits, with per-day message examples (https://mistral.ai/pricing). Included monthly usage is shared across Studio, API and Vibe; when exhausted and PAYG is off, usage can stop until next billing period (https://docs.mistral.ai/admin/billing-usage/subscriptions). PAYG is prepaid credits and continues at API rates.
- Plan prices: Pro $14.99/mo, Team $24.99/user/mo (https://mistral.ai/pricing). The owner's "INDIVIDUAL" plan name and its budget amount are not documented publicly.

## 5. Authentication

- Documented: Bearer API key only. No OAuth or device flow for the public API is documented.
- Two key kinds (https://help.mistral.ai/en/articles/698531): a "plan key" created from Code > Vibe Code CLI, tied to the plan's Vibe budget and can stop working when the budget is spent; and a pay-as-you-go key created in the console (Free mode or Scale plan), governed by API rate limits. Help recommends PAYG keys for API automation. A plan key's authorisation scope beyond that is not documented (401 on unclear key type is referred to support).
- The owner's MISTRAL_API_KEY is probably a plan key (inference; not verified).

## 6. Terms

- Consumer terms (row-consumer-terms, https://legal.mistral.ai/terms/row-consumer-terms; EU variant https://legal.mistral.ai/terms/eu-consumers-terms-of-service, not read): access "solely in your personal capacity" (s.3). "Your account is intended for your individual use only and you may not share your account with any other person"; "you may not make your account credentials available to third parties"; no "resell or lease access to your account" (s.1). s.3(g): may not "Integrate or combine the Mistral AI Products with any products you may offer or make available to third-parties". Covers Vibe. "access to any of our APIs, which are limited to business customers" (intro). Rate limits apply by plan; no multiple accounts "to bypass rate limits".
  Conclusion: a consumer/plan-backed key used to serve PinAI's multi-user paid product is prohibited by these terms as quoted. This is a reading of quoted text, not legal advice.
- Commercial Terms (https://legal.mistral.ai/terms/commercial-terms-of-service): "Customer Offerings" = Customer's own products "made available to third parties" (s.1.4); license "non-sublicensable (except to its End Users)" (s.2.1); may not "buy, sell, or transfer API keys or any type of Mistral AI account" with a third party (s.2.2(h)); no granting "any third party access to the Mistral AI Products without our prior written authorization" (s.2.2(i)), and Vibe may not be integrated into products offered to third parties (s.2.2(i)). Customer must flow down equivalent restrictions to End Users and is responsible for their activity. Building an end-user product on the API via a business account is the contemplated use; the exact boundary of s.2.2(i) vs End Users should be confirmed with Mistral sales/legal. Data-training terms for Free mode: help.mistral.ai article 347617 (not directly relevant).
- Verdict: use a La Plateforme pay-as-you-go/Scale API key under a business account (not the Le Chat/Vibe plan key) for PinAI.

## 7. Pricing (USD per 1M tokens) - https://docs.mistral.ai/inference/pricing

| Model | Input | Cached input | Output |
|---|---|---|---|
| Z.ai GLM 5.3 Flash | 0.15 | 0.03 | 0.50 |
| DeepSeek V4.1 Flash 1017 | 0.30 | 0.007 | 1.20 |

The third-party snippet is confirmed. The pricing page does not mention preview status or capacity limits for either model; 429/503 can still mean "out of capacity" (error glossary). Model cards (e.g. https://docs.mistral.ai/models/model-cards/glm-5-3) returned 404. Pricing of `zai-glm-5-3-flash-vibe-free`: not documented.

## Sources
- https://docs.mistral.ai/api/endpoint/chat
- https://docs.mistral.ai/api/endpoint/models
- https://docs.mistral.ai/openapi.yaml
- https://docs.mistral.ai/capabilities/reasoning
- https://docs.mistral.ai/inference/pricing
- https://docs.mistral.ai/resources/error-glossary
- https://docs.mistral.ai/resources/known-limitations
- https://docs.mistral.ai/admin/billing-usage/usage-limits
- https://docs.mistral.ai/admin/billing-usage/subscriptions
- https://docs.mistral.ai/admin/admin-api/usage-metrics
- https://help.mistral.ai/en/articles/698531
- https://mistral.ai/pricing
- https://legal.mistral.ai/terms (+ /terms/commercial-terms-of-service, /terms/row-consumer-terms)
- https://github.com/mistralai/client-python/tree/main/docs/models
