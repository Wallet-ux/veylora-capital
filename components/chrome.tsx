"use client";
import { useEffect, useState, type ReactNode } from "react";
import {
  ArrowRight,
  ArrowLeft,
  ChevronDown,
  CirclePlay,
  Globe,
  Menu,
  MessageCircleMore,
  X,
} from "lucide-react";
import { motion, useReducedMotion } from "framer-motion";
import Link from "next/link";
import { Brand, useMoney, type Currency } from "./common";
import { paths } from "@/lib/domain";
import { Button } from "./ui/button";
const menus = {
  Portfolios: ["portfolios", "compare", "performance", "how-it-works"],
  About: ["about", "faq", "risk", "support", "contact"],
};
export function Nav({ preview = false }: { preview?: boolean }) {
  const [open, set] = useState(""),
    [mobile, toggle] = useState(false);
  const { currency, change } = useMoney();
  useEffect(() => {
    function close(e: Event) {
      if (!(e.target as Element)?.closest("header")) {
        set("");
        toggle(false);
      }
    }
    document.addEventListener("click", close);
    return () => document.removeEventListener("click", close);
  }, []);
  function menu(label: keyof typeof menus) {
    return (
      <div className="drop">
        <button
          aria-expanded={open === label}
          onClick={() => set(open === label ? "" : label)}
        >
          {label}
          <ChevronDown />
        </button>
        {open === label && (
          <div className="fly">
            {menus[label].map((k) => (
              <Link key={k} href={"/" + k}>
                {paths[k as keyof typeof paths]}
              </Link>
            ))}
          </div>
        )}
      </div>
    );
  }
  return (
    <header
      className="nav wrap"
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          toggle(false);
          set("");
        }
      }}
    >
      <Brand />
      <nav aria-label="Main" className={mobile ? "mobile" : ""}>
        {menu("Portfolios")}
        <Link href="/markets">Markets</Link>
        <Link href="/calculator">Calculator</Link>
        {menu("About")}
        <Link className="compact" href={preview ? "/faq" : "/login"}>
          {preview ? "FAQ" : "Log in"}
        </Link>
        <Link className="compact" href={preview ? "/compare" : "/register"}>
          {preview ? "Compare plans" : "Get started"}
        </Link>
      </nav>
      <div className="navRight">
        <label className="currency">
          <Globe />
          <select
            aria-label="Display currency"
            value={currency}
            onChange={(e) => change(e.target.value as Currency)}
          >
            {["USD", "EUR", "GBP"].map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
          <ChevronDown />
        </label>
        <Link href={preview ? "/faq" : "/login"}>
          {preview ? "FAQ" : "Log in"}
        </Link>
        <Button asChild>
          <Link href={preview ? "/compare" : "/register"}>
            {preview ? "Compare plans" : "Get started"} <ArrowRight />
          </Link>
        </Button>
        <button
          className="compact"
          aria-label="Toggle menu"
          aria-expanded={mobile}
          onClick={() => toggle(!mobile)}
        >
          {mobile ? <X /> : <Menu />}
        </button>
      </div>
    </header>
  );
}
const slides = [
  [
    "Invest Beyond",
    "Boundaries.",
    "Explore diversified portfolios across global equities, real estate, precious metals and bonds.",
    "Explore portfolios",
    "portfolios",
  ],
  [
    "Global markets.",
    "One view.",
    "Track international indices, precious metals and currencies with dated market history.",
    "View markets",
    "markets",
  ],
  [
    "Plan for",
    "tomorrow.",
    "See how fees, contributions and different returns could change your portfolio over time.",
    "Use calculator",
    "calculator",
  ],
];
export function Hero({ preview = false }: { preview?: boolean }) {
  const [n, set] = useState(0),
    s = slides[n],
    reduced = useReducedMotion();
  return (
    <div className="hero">
      <Nav preview={preview} />
      <div className="wrap heroBody">
        <motion.div
          key={n}
          initial={n && !reduced ? { opacity: 0, y: 6 } : false}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.26 }}
        >
          <h1>
            {s[0]}
            <br />
            <em>{s[1]}</em>
          </h1>
          <p>
            {preview && n === 1
              ? "Explore historical exchange rates and compare how major currencies have moved against the euro."
              : s[2]}
          </p>
          <div className="actions">
            <Button asChild size="lg">
              <Link href={"/" + s[4]}>
                {s[3]} <ArrowRight />
              </Link>
            </Button>
            <Button asChild size="lg" variant="outline">
              <Link href="/how-it-works">
                <CirclePlay />
                How it works
              </Link>
            </Button>
          </div>
        </motion.div>
        <div className="slider">
          0{n + 1}
          <div>
            <span style={{ transform: "translateX(" + 100 * n + "%)" }} />
          </div>
          03
          <button aria-label="Previous slide" onClick={() => set((n + 2) % 3)}>
            <ArrowLeft />
          </button>
          <button aria-label="Next slide" onClick={() => set((n + 1) % 3)}>
            <ArrowRight />
          </button>
        </div>
      </div>
    </div>
  );
}
export function SupportWidget({ signed = false }: { signed?: boolean }) {
  const [open, set] = useState(false);
  return (
    <aside className="chat">
      {open && (
        <div className="panel stack">
          <h3>How can we help?</h3>
          <p>Keep passwords and verification codes private.</p>
          <Link href="/faq">Browse common questions →</Link>
          <Link href={signed ? "/dashboard/support" : "/support"}>
            Contact support →
          </Link>
        </div>
      )}
      <button
        aria-label={open ? "Close support" : "Open support"}
        aria-expanded={open}
        onClick={() => set(!open)}
      >
        {open ? <X /> : <MessageCircleMore />}
      </button>
    </aside>
  );
}
export function Public({
  children,
  home = false,
  preview = false,
}: {
  children: ReactNode;
  home?: boolean;
  preview?: boolean;
}) {
  return (
    <>
      {home ? (
        <Hero preview={preview} />
      ) : (
        <div className="mast">
          <Nav preview={preview} />
        </div>
      )}
      <main id="main">{children}</main>
      <footer>
        <div className="wrap">
          <Brand />
          {[
            [
              "portfolios",
              "plans",
              "compare",
              "markets",
              "performance",
              "calculator",
            ],
            ["about", "how-it-works", "faq", "support", "contact"],
            ["risk", "privacy", "terms", "withdrawal-policy", "security"],
          ].map((group) => (
            <div key={group[0]}>
              {group.map((k) => (
                <Link key={k} href={"/" + k}>
                  {paths[k as keyof typeof paths]}
                </Link>
              ))}
            </div>
          ))}
          <p>
            © 2026 Veylora Capital · Investment simulator. No real funds are
            accepted. Investing involves risk of loss.
          </p>
        </div>
      </footer>
      <SupportWidget />
    </>
  );
}
