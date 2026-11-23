# Connecting Mistral to PinAI

PinAI calls Mistral's official API (`https://api.mistral.ai/v1/chat/completions`, streaming) with a Bearer **API key**. API keys are the only authentication method Mistral documents for its API: there is no OAuth or device flow to "log in" a subscription. Everything below is done in the admin dashboard. No code changes or redeploys are needed.

Model identifiers used (from Mistral's catalogue, editable in **Admin → Models**):

| PinAI model | Mistral model id | Price per 1M tokens (in / cached in / out) |
|---|---|---|
| DeepSeek V4.1 Flash | `deepseek-v4-1-flash-1017` | $0.30 / $0.007 / $1.20 |
| GLM 5.3 Flash | `zai-glm-5-3-flash` | $0.15 / $0.03 / $0.50 |

## 1. Which key?

| | Personal plan key (Le Chat / Vibe subscription) | Commercial API key (La Plateforme) |
|---|---|---|
| Where | Le Chat → Code / Vibe settings → API key tied to your plan | console.mistral.ai → API keys (billing / pay-as-you-go) |
| Billing | Uses your plan's usage budget | Pay-as-you-go at API prices |
| In PinAI | **Admin-only.** You can use the models yourself; subscribers cannot | Can be opened to subscribers after an explicit confirmation |
| Why | Mistral's consumer terms forbid sharing account access, reselling it, or building it into offerings for third parties | The commercial terms allow building products for your end users |

Sources and exact clauses: [`docs/research/mistral.md`](research/mistral.md). This is not legal advice. If you want to serve subscribers from your plan, confirm it with Mistral first.

## 2. Connect

1. Sign in as an administrator and open **Admin → Provider**.
2. **Connect Mistral**:
   - **Label**: anything, e.g. "Mistral — personal".
   - **API key**: paste it. It is encrypted (AES-256-GCM) with `APP_ENCRYPTION_KEY`, never shown again (only `••••last4`) and never sent to the browser.
   - **Credential type**: *Personal plan key* or *Commercial API key*.
   - **Budget + period**: your provider envelope, e.g. **$300 weekly**. Mistral describes Vibe plan budgets as **monthly**, so check your plan page and pick the matching period.
   - **Reserve**: kept back from subscriber traffic for tests and incidents (default $100).
   - **Max active subscriptions**: default 10. PinAI refuses any value where `subscriptions × $20/week > budget − reserve`, unless over-allocation is explicitly enabled in Settings.
3. PinAI immediately runs a free connection test (`GET /v1/models`). It shows whether the key works and whether each catalogue model id is available to that key.
4. Optional: **Align period**. Mistral has no API that reports a plan's remaining quota or renewal date. If your plan renewed on a given date, or you've already used part of it, enter the start date and the amount used so PinAI's ledger matches.
5. Switch **Demo → Live** in the same page. In live mode:
   - **You (admin)** can chat with both models straight away, through the plan key.
   - **Subscribers** can only use live models once an account with a **commercial API key** has **Open live models to subscribers** enabled. Until then they get a clear "not open yet" message, and nothing breaks.
6. In **Admin → Models**, run **Test** on each model. It sends one tiny request (fractions of a cent, charged to your own credits) and shows the latency, the reply, and whether Mistral reported token usage.

## 3. Day-to-day

- **Test connection** re-checks the key at any time. A 401 from Mistral marks the account as *Error* and appears in **Provider events**.
- **Replace key** rotates the key without losing history.
- **Disconnect** deletes the stored key. Type the label to confirm.
- **Disable** temporarily stops all traffic through the account.
- The **Overview** shows the budget remaining, the next renewal, and the errors from the last 7 days.

## 4. How costs are counted

- Before each reply, PinAI reserves the maximum the reply could cost, on both the user's weekly wallet and the provider budget. Concurrent requests can't overspend.
- After the reply, the reservation is replaced by the real cost: tokens reported by Mistral × the model's prices.
- If Mistral didn't report usage (for example, a reply stopped by the user), PinAI estimates it from the text. The entry is marked **est.** and flagged for reconciliation.
- Failed requests that produced nothing cost nothing.
- PinAI asks Mistral to include usage in streams (`stream_options.include_usage`). If the API rejects that parameter, PinAI retries without it and estimates instead.

## 5. Not verified yet

Nothing in this integration has been called against the live Mistral API: that needs your key. The request and stream formats follow Mistral's documentation and are covered by tests with mocked responses. On your first live test, check:

- Both model ids are listed as **available** after connecting.
- **Models → Test** returns a reply with **usage reported: yes**. If it says *no*, costs are being estimated.
- Thinking mode works for each model. If Mistral rejects a `reasoning_effort` value, change it in **Admin → Models**. The research found the documented values `none|low|high` for DeepSeek and `low|high|max` for GLM.
