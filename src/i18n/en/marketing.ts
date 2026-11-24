/** Marketing site copy (landing, pricing, legal drafts). Plain, specific, short. */
export const marketing = {
  nav: {
    models: "Models",
    pricing: "Pricing",
    faq: "FAQ",
    menuOpen: "Open menu",
    menuClose: "Close menu",
    primary: "Primary",
    mobileLabel: "Menu",
  },
  meta: {
    homeTitle: "PinAI — Two fast models. $10 a month.",
    homeDescription:
      "DeepSeek V4.1 Flash and GLM 5.3 Flash, both with a 1M-token context window, for $10 a month. Includes $20 of API usage credit every week.",
    pricingTitle: "Pricing",
    pricingDescription:
      "One plan: $10 a month with $20 of API usage credit renewed every week. Credit is spent at each model's API price per million tokens.",
    termsTitle: "Terms of use (draft)",
    termsDescription: "Draft terms of use for the PinAI early-access period.",
    privacyTitle: "Privacy (draft)",
    privacyDescription: "How PinAI handles conversations during early access. Draft.",
  },
  hero: {
    title: "Two fast models. $10 a month.",
    titleLead: "Two fast models.",
    titlePrice: "$10",
    titlePer: "a month",
    lead: "$20 of API usage credit every week, spent at each model's own price. DeepSeek V4.1 Flash and GLM 5.3 Flash, each with a 1M-token context window.",
    seePricing: "See pricing",
    earlyAccess: "Early access. Plans are activated by the PinAI team; no card is collected.",
  },
  demo: {
    caption: "Sample conversation · interface preview",
    modelSwitch: "Model for the sample conversation",
    attachment: "api-changelog-v3.md",
    attachmentTokens: "tokens",
    attachmentLabel: "Attached file",
    meta: "1M context · cost on every turn",
    replay: "Replay",
    prompt: "Which breaking changes in this changelog affect clients still on v2?",
    turn: "Turn",
    tokens: "Tokens",
    cost: "Cost",
    model: "Model",
    inLabel: "in",
    outLabel: "out incl. reasoning",
    pending: "–",
    ruleLabel: "Credit remaining this week",
    remaining: "Remaining",
    ofAllowance: "of $20.00",
    costNote: "Cost is computed from the token counts and the model's API price per 1M tokens.",
    answers: {
      glm:
        "Three entries change behaviour for v2 clients.\n\nThe v2 token endpoint no longer accepts query-string credentials, so clients that send them will get a 401 after the cutover.\n\nPagination moved from page numbers to opaque cursors; any client that builds page=N URLs will stop receiving results past the first page.\n\nThe error body changed from a plain string to an object with a code field, which breaks clients that parse it as text.",
      deepseek:
        "Three changes in the log break clients that are still on v2.\n\n1. Credentials in the query string are rejected on the token endpoint. Clients that send them will see a 401 and need to move to the Authorization header.\n\n2. Page-number pagination is replaced by cursors. A client that increments page=N stops after the first page.\n\n3. Errors are now objects with a code field instead of a string, so any client that reads the body as text will misparse them.",
    },
  },
  week: {
    coordinate: "01 / Allowance",
    title: "Twenty dollars, every week.",
    body: [
      "Your plan includes $20 of API usage credit each week, about $80 over four weeks. Every request spends credit at the model's API price per million tokens. Input tokens count as well as output tokens.",
      "When the week renews, the balance returns to $20.00. Whatever was left over does not roll into the next week.",
    ],
    ruleLabel: "Credit at the start of a week",
    explorer: {
      heading: "Spend a week",
      hint: "Pick an example. The pin moves to what would be left of the $20.",
      groupLabel: "Example weeks",
      reset: "Start of week",
      exampleTag: "Example",
      preset: "{turns} turns · {model}",
      remaining: "Remaining",
      spent: "Spent",
      ofAllowance: "of $20.00",
      startNote: "Nothing spent yet. The pin sits at the weekly allowance.",
      assumptions:
        "Assumes {turns} turns, each with {in} input tokens and {out} output tokens, on {model} at {inPrice} in and {outPrice} out per 1M tokens.",
      math: "Per turn: {in} × {inPrice} / 1M = {inCost}, plus {out} × {outPrice} / 1M = {outCost}, so {perTurn}. Over {turns} turns: {total}.",
      reasoningNote: "Output counts reasoning tokens.",
    },
    notes: [
      "Renews every 7 days from the day your plan is activated.",
      "At $0, requests pause until the next renewal.",
      "Unused credit does not roll over.",
    ],
  },
  models: {
    id: "models",
    coordinate: "02 / Models",
    title: "Two models. One price list.",
    body: "Both models are hosted by Mistral AI, both read up to 1M tokens in one conversation, and both have an optional reasoning (“thinking”) mode.",
    tableCaption: "Specifications of the two models included in PinAI",
    rows: {
      model: "Model",
      by: "Developed by",
      host: "Hosted by",
      context: "Context window",
      reasoning: "Reasoning mode",
      input: "Input, per 1M tokens",
      output: "Output, per 1M tokens",
      covers: "Output tokens covered by $20",
    },
    values: {
      host: "Mistral AI",
      context: "1M tokens",
      reasoning: "Optional",
    },
    notes: [
      "Prices are the models' API prices. PinAI spends your weekly credit at exactly these rates.",
      "Output-token figures are approximate. Input tokens also use credit, so real numbers are lower.",
    ],
    glm: { name: "GLM 5.3 Flash", by: "Z.ai", covers: "≈ 40M" },
    deepseek: { name: "DeepSeek V4.1 Flash", by: "DeepSeek", covers: "≈ 16.6M" },
  },
  pricing: {
    id: "pricing",
    coordinate: "03 / Plan",
    title: "One plan. $10 a month.",
    body: "There are no tiers to compare. The plan is the plan.",
    receiptLabel: "PinAI plan, itemised",
    lines: {
      plan: "PinAI plan",
      planValue: "$10.00 / month",
      deepseek: "DeepSeek V4.1 Flash",
      glm: "GLM 5.3 Flash",
      included: "Included",
      credit: "API usage credit",
      creditValue: "$20.00 / week",
      creditNote: "Renewed every 7 days. Unused credit does not roll over.",
      harnesses: "Custom harnesses",
      harnessesValue: "Not available yet",
      payment: "Payment",
      paymentValue: "Not collected online yet",
    },
    notes: [
      "Not unlimited. Usage is capped by the weekly credit.",
      "About $80 of credit over four weeks.",
    ],
    seeFull: "Full pricing details",
  },
  harnesses: {
    title: "Custom harnesses",
    status: "Not available yet",
    body: "A harness is a purpose-built environment around a model, with tools and workflows set up for one kind of work. PinAI plans to offer these later; they are not part of the product today.",
    note: "Not included in what you pay for today.",
  },
  faq: {
    id: "faq",
    coordinate: "04 / Questions",
    title: "Questions",
    items: [
      {
        q: "What do I get for $10 a month?",
        a: "Access to DeepSeek V4.1 Flash and GLM 5.3 Flash, plus $20 of API usage credit every week. Custom harnesses are planned but not available yet.",
      },
      {
        q: "How does the weekly credit work?",
        a: "Each request spends credit at the model's API price per 1M tokens, for input and output. GLM 5.3 Flash costs $0.15 input and $0.50 output; DeepSeek V4.1 Flash costs $0.30 input and $1.20 output. The balance renews every 7 days from the day your plan is activated.",
      },
      {
        q: "What happens when I reach $0?",
        a: "Requests pause until the next renewal. You can see your remaining credit in the app: on the credit rule in the sidebar and on the Usage page, and as a balance in the top bar on a phone.",
      },
      {
        q: "Does unused credit roll over?",
        a: "No. Credit renews weekly, not monthly, and what is left at renewal is not carried forward.",
      },
      {
        q: "Is it unlimited?",
        a: "No. Usage is limited by the $20 weekly credit. As a rough guide, $20 covers about 40M output tokens of GLM 5.3 Flash or about 16.6M of DeepSeek V4.1 Flash, fewer once input tokens are counted.",
      },
      {
        q: "How do I pay?",
        a: "Payments are not live yet. Create an account and the PinAI team activates your plan; no card is collected.",
      },
      {
        q: "Who can see my conversations?",
        a: "PinAI does not use conversations to train models, and administrators cannot read conversation content. Requests are processed by Mistral AI, which hosts the models.",
      },
      {
        q: "What are custom harnesses?",
        a: "Future PinAI-built environments around the models, with purpose-built tools and workflows. They are not available yet and are not part of your plan today.",
      },
    ],
  },
  pricingPage: {
    kicker: "Pricing",
    title: "$10 a month",
    lead: "One plan, two models, $20 of API usage credit every week.",
    earlyNote: "Early access: the PinAI team activates plans and no card is collected.",
    mathCoordinate: "01 / Credit math",
    scopeCoordinate: "02 / Scope",
    billingCoordinate: "03 / Billing",
    scopeTitle: "What the plan covers",
    mathTitle: "The credit math",
    mathBody:
      "Credit is spent at each model's API price per 1M tokens. Dividing $20 by the output price gives the ceiling for output tokens in a week. These are approximations: input tokens also use credit.",
    mathNotes: [
      "$20 ÷ $0.50 per 1M ≈ 40M output tokens of GLM 5.3 Flash.",
      "$20 ÷ $1.20 per 1M ≈ 16.6M output tokens of DeepSeek V4.1 Flash.",
    ],
    mathTable: {
      caption: "Approximate output tokens covered by one week of credit",
      model: "Model",
      price: "Output price",
      covers: "Per $20",
      fourWeeks: "Per four weeks",
      glm4: "≈ 160M",
      deepseek4: "≈ 66M",
    },
    includedTitle: "Included",
    included: [
      "DeepSeek V4.1 Flash and GLM 5.3 Flash, each with a 1M-token context window and optional reasoning mode.",
      "$20 of API usage credit every week, renewed every 7 days from activation.",
      "A credit rule in the app that shows what is left, and a cost on every turn.",
    ],
    notTitle: "Not included",
    notIncluded: [
      "Unlimited usage. When the weekly credit reaches $0, requests pause until renewal.",
      "Rollover. Unused credit does not carry into the next week.",
      "Custom harnesses. Not available yet.",
    ],
    billingTitle: "Billing questions",
    billingFaq: [
      {
        q: "When am I charged?",
        a: "Not yet. Online payment is not live, so signing up creates an account and charges nothing.",
      },
      {
        q: "Is the $20 a month or a week?",
        a: "A week. It renews every 7 days from the day your plan is activated, which comes to about $80 over four weeks.",
      },
      {
        q: "Can I save credit for later?",
        a: "No. Unused credit does not roll over to the next week.",
      },
      {
        q: "What if I run out mid-week?",
        a: "Requests pause until the next renewal.",
      },
      {
        q: "Do input tokens cost credit?",
        a: "Yes. Both input and output tokens are spent at the model's API price. GLM 5.3 Flash is $0.15 input and $0.50 output per 1M tokens; DeepSeek V4.1 Flash is $0.30 input and $1.20 output.",
      },
    ],
  },
  cta: {
    createAccount: "Create account",
    openApp: "Open PinAI",
    signIn: "Sign in",
  },
  notFound: {
    code: "HTTP 404",
    note: "No route at this path.",
    title: "Nothing at this address.",
    body: "The page you asked for does not exist, or it has moved. Nothing was charged and nothing was lost.",
    home: "Back to PinAI",
    pricing: "See pricing",
    chat: "Open chat",
  },
  footer: {
    product: "Product",
    legal: "Legal",
    theme: "Theme",
    copyright: "© 2026 PinAI",
    tagline: "Two fast models, one weekly credit.",
    links: { models: "Models", pricing: "Pricing", faq: "FAQ", terms: "Terms", privacy: "Privacy" },
  },
  legal: {
    draft: "Draft — early access",
    updated: "Last updated 2026-11-24",
    onThisPage: "On this page",
    terms: {
      title: "Terms of use",
      intro:
        "These terms are a draft for the early-access period. They will be replaced by final terms before payments go live, and we will say so here.",
      sections: [
        {
          h: "The service",
          p: [
            "PinAI gives you access to DeepSeek V4.1 Flash and GLM 5.3 Flash. The models are hosted by Mistral AI. Features may change or be removed during early access.",
          ],
        },
        {
          h: "Plan and credit",
          p: [
            "The PinAI plan is priced at $10 a month and includes $20 of API usage credit every week. Credit renews every 7 days from the day your plan is activated. Unused credit does not roll over. When your credit reaches $0, requests pause until the next renewal.",
            "The plan is not unlimited. Credit is spent at each model's API price per 1M tokens, for input and output.",
          ],
        },
        {
          h: "Early access and payment",
          p: [
            "Payments are not live yet. During early access, plans are activated by the PinAI team and no card is collected. Custom harnesses are not available yet and are not part of the plan.",
          ],
        },
        {
          h: "Your account",
          p: [
            "You are responsible for keeping your sign-in details secure and for activity under your account. Do not use the service to break the law or to attack, overload or probe the service or other people's systems. We may suspend accounts that do.",
          ],
        },
        {
          h: "Model output",
          p: [
            "Models can be wrong. Check anything important before relying on it. The service is provided as is during early access, without a guarantee of availability.",
          ],
        },
        {
          h: "Changes",
          p: [
            "We may update these terms. During early access the date above shows the latest draft. Contact details will be added here before public launch.",
          ],
        },
      ],
    },
    privacy: {
      title: "Privacy",
      intro: "This is a short draft describing how conversations are handled during early access.",
      sections: [
        {
          h: "Your conversations",
          p: [
            "PinAI does not use your conversations to train models. Administrators cannot read the content of your conversations.",
          ],
        },
        {
          h: "Who processes your requests",
          p: [
            "Your requests are processed by Mistral AI, which hosts DeepSeek V4.1 Flash and GLM 5.3 Flash. What you send in a conversation is sent to Mistral AI so the model can answer.",
          ],
        },
        {
          h: "Your account",
          p: [
            "To run your account we keep the details you give us when you sign up, such as your name and email address, and the usage needed to apply your weekly credit.",
          ],
        },
        {
          h: "Changes",
          p: [
            "This draft will be expanded before general availability. Material changes will be shown here with a new date.",
          ],
        },
      ],
    },
  },
};
