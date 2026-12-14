# Veylora Capital design system

Use the architectural concept at 1536 × 1024 for public pages. Its header shares the hero image. Use the isolated navy glass photograph edge to edge with no desktop tint, a gold folded V and two-line tracked wordmark. From left to right use Portfolios, Markets, Calculator, About, USD, Log in and Get started. The first slide reads “Invest Beyond Boundaries.” with Explore portfolios and How it works. Manual arrows and a progress line sit below the actions. On narrow layouts collapse navigation and preserve copy contrast over the dark section of the photo.

The supplied ticker detail takes priority. Five white cells, fine dividers, tabular movement and area sparklines. Show the observation date and provider, never simulated prices. Use the final Essential to Private Reserve table with a five-segment allocation ring, risk bars, horizon, minimum and plan links. Keep projections separate. Continue with performance, risk, FAQs and footer.

The supplied dashboard supersedes the light concept. Near-black charcoal panels, dark navy canvas, emerald gains, warm red losses, four key figures, filled line chart, ring, watch strip and compact lists. Keep a collapsible rail, available balance and privacy toggle. Replace single-stock purchases with portfolio holdings. Admin uses the same panel and form family.

|Token|Use|
|---|---|
|#0B1426 / #F8F7F4 / white|Foundation, warm page, public data surfaces|
|#B69A65 / #DFCA9B / #79561F|Brand accent, primary actions, text links on light|
|Manrope / Inter / JetBrains Mono|Headings 24–80, UI 14–18, references with slashed zero|
|4, 8, 12, 16, 24, 32, 48, 64|Spacing rhythm in CSS pixels|
|7–14 px|Control and panel radius|
|Lucide 16–22|Globe, chevron, play circle, directional arrows, wallet, chart, bell and chat. Label icon-only controls.|
|180–300 ms|Transition whole content groups with reduced motion opt-out|

Use semantic shadcn tokens, visible focus, shared fields, buttons, inline errors, skeletons and empty states. Mobile tables reflow to labelled summaries. Review at 320, 375, 768, 1024, 1440 and 1920 pixels.
