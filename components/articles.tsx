import Link from "next/link";
export const sections: Record<string, string[][]> = {
  about: [
    [
      "What Veylora Capital does",
      "Veylora Capital is an educational project for exploring diversified portfolios in the United States, United Kingdom and Europe. Compare asset mixes, study historical prices and model a plan using hypothetical contributions.",
    ],
    [
      "Company status",
      "This environment does not accept client money, offer securities or provide personalized advice. No regulatory authorization, insurance or custody arrangement is represented. Legal entity details and permissions must be independently verified before launch.",
    ],
  ],
  "how-it-works": [
    [
      "01  Compare plans",
      "Review the minimum, risk, asset weights, fees and suggested horizon. Each plan bundles five asset classes. You cannot buy individual securities here.",
    ],
    [
      "02  Set up access",
      "Use your verified email and authenticator. Complete your residence and risk profile. A practice account uses synthetic information.",
    ],
    [
      "03  Try an allocation",
      "Use virtual USD to open a portfolio. Review the simulated unit value and your transaction receipt. A redemption closes the entire position. Bank requests remain in a sandbox.",
    ],
  ],
  risk: [
    [
      "Loss of capital",
      "Any investment can lose value. Spreading investments across asset classes cannot eliminate that risk. Equity prices can move quickly. Bonds carry interest-rate and issuer risk. Property may be difficult to sell and metals can be volatile.",
    ],
    [
      "Currency and liquidity",
      "Foreign exchange movements, market closures and limited liquidity can change sale proceeds and timing. Reference FX rates are indicative.",
    ],
    [
      "Reading the figures",
      "Historical observations relate to individual benchmarks. Portfolio illustrations, calculator assumptions and virtual account values are separate. Past results and projections cannot guarantee future performance. Fees and taxes may reduce returns.",
    ],
  ],
  privacy: [
    [
      "Private testing only",
      "Use fictitious details in this environment. The application processes account details, region, risk preferences, activity records and support messages to provide the requested service. Avoid sharing sensitive documents or credentials.",
    ],
    [
      "Cookies and providers",
      "Essential cookies maintain authentication and prevent abuse. No advertising or analytics cookies are set. Configured authentication, messaging and screening services may process limited information.",
    ],
    [
      "Access and deletion",
      "Use Account settings to request a copy or deletion. Review may retain records subject to lawful obligations. Controller details, lawful bases, transfers and retention schedules require approval before onboarding real customers.",
    ],
  ],
  terms: [
    [
      "Purpose",
      "Use this private sandbox for evaluation only. No deposit, trade, custody agreement or real entitlement results from simulated activity. The examples are educational.",
    ],
    [
      "Responsibilities",
      "Use only an account you control, protect your access factors and report suspicious activity. Do not submit payment credentials, misuse data or attempt to access other accounts.",
    ],
    [
      "Availability",
      "Test records may be reset. Quotes may be delayed or unavailable. Source licensing and terms require review before redistribution. No commercial agreement is offered here.",
    ],
  ],
  "withdrawal-policy": [
    [
      "Available funds",
      "A withdrawal request may use settled virtual cash only. Pending withdrawals reserve that amount. Redeem invested positions first if needed.",
    ],
    [
      "Confirmation and review",
      "Choose a linked sandbox rail and confirm the USD amount. Verified accounts must reauthenticate. The review queue requires matching reconciliation and two authorized approvals. A rejected request releases its hold.",
    ],
    [
      "No external transfers",
      "No bank receives instructions. Timing, exchange costs and eligibility for live transfers have not been established.",
    ],
  ],
  security: [
    [
      "Protect your access",
      "Use a unique password and an authenticator. Sign out on shared devices. Support will never ask for your password, authentication code or recovery code.",
    ],
    [
      "Report an issue",
      "If a session is unfamiliar, revoke sessions under Security and start account recovery from a trusted device. Report the event through a private support ticket.",
    ],
  ],
  support: [
    [
      "Private assistance",
      "Sign in to open a ticket, attach a permitted document or follow an existing conversation. Account access issues can also be addressed through email recovery. Never send authentication codes or bank details.",
    ],
  ],
  contact: [
    [
      "Contact Veylora Capital",
      "Use the secure support inbox for questions about the sandbox, portfolios and account activity. Select Privacy for a data request or Security to report a concern. No external customer service address has been verified for public use.",
    ],
  ],
};
const publicSections: typeof sections = {
  "how-it-works": [
    sections["how-it-works"][0],
    [
      "02  Explore the allocation",
      "Open a model portfolio to examine its five asset classes. Compare its suggested horizon and risk profile with a second plan.",
    ],
    [
      "03  Model your contributions",
      "Use the calculator to adjust your monthly contributions, compounding, assumed returns and fees. No account or payment is needed.",
    ],
  ],
  privacy: [
    [
      "Using this preview",
      "The public site has no registration or payment forms. Calculator entries stay in your browser. The hosting provider processes network requests to deliver and secure these pages.",
    ],
    [
      "Cookies",
      "This preview sets no advertising or analytics cookies. Never submit identification, payment details or credentials.",
    ],
  ],
  terms: [
    [
      "Educational use",
      "This site lets you compare illustrative portfolios and hypothetical outcomes. It does not provide investment advice or create a client relationship.",
    ],
    [
      "Availability",
      "Reference prices may be delayed. Always consult the linked source for its published observation date.",
    ],
  ],
  "withdrawal-policy": [
    [
      "No cash accounts",
      "This public preview does not hold funds or process withdrawals. Its calculator and allocation charts illustrate scenarios only.",
    ],
  ],
  security: [
    [
      "Protect your information",
      "The public preview never requests a password, authentication code or bank transfer. Do not send money or identification documents to anyone claiming to activate an account here.",
    ],
  ],
  support: [
    [
      "Using the tools",
      "Compare two model portfolios, check the meaning of risk levels and explore scenarios in the calculator. No account is needed. The private support inbox is unavailable in this public preview.",
    ],
  ],
  contact: [
    [
      "Project enquiries",
      "Veylora Capital is an educational preview. Client onboarding is closed and there is no public service desk. Never send funds or personal records to someone offering access.",
    ],
  ],
};
export function FAQ({ preview = false }: { preview?: boolean } = {}) {
  return (
    <section className="two faq">
      <h2>Frequently asked questions</h2>
      <div>
        {[
          [
            "How are portfolios constructed?",
            "Each allocation combines equities, ETFs, real estate, metals and bonds. Review its exact percentages before you select a plan.",
          ],
          [
            "What is the minimum investment?",
            "Essential starts at $300 in virtual USD. Higher tiers have their own minimums.",
          ],
          [
            "Can I invest real money?",
            "No. This simulator cannot receive or transfer funds.",
          ],
          [
            "Are returns guaranteed?",
            "No. Calculator assumptions are hypothetical. Real investments can fall in value.",
          ],
          [
            "How can I withdraw?",
            preview
              ? "The public preview has no cash accounts. No funds are deposited or withdrawn."
              : "Redeem a position first, then request a withdrawal from available virtual cash. No bank transfer occurs.",
          ],
        ].map(([q, a]) => (
          <details key={q}>
            <summary>{q}</summary>
            <p>{a}</p>
          </details>
        ))}
      </div>
    </section>
  );
}
export function Article({
  name,
  copy,
  preview = false,
}: {
  name: string;
  copy?: string;
  preview?: boolean;
}) {
  return (
    <article className="article stack">
      {copy && <p>{copy}</p>}
      {((preview && publicSections[name]) || sections[name]).map(
        ([title, body]) => (
          <section key={title}>
            <h2>{title}</h2>
            <p>{body}</p>
          </section>
        ),
      )}
      <div className="actions">
        {preview ? (
          <>
            <Link className="gold" href="/faq">
              View common questions →
            </Link>
            <Link href="/calculator">Try the calculator →</Link>
          </>
        ) : ["contact", "support", "security", "privacy"].includes(name) ? (
          <>
            <Link className="gold" href="/dashboard/support">
              Open support inbox →
            </Link>
            <Link href="/recover">Recover access</Link>
          </>
        ) : (
          <Link className="gold" href="/portfolios">
            Explore portfolios →
          </Link>
        )}
      </div>
    </article>
  );
}
