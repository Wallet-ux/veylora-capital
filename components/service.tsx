"use client";
import { useState, useEffect, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "./ui/button";
import { Empty, TextField, Select, post, problem } from "./common";
import { dateAt, type Ticket, type Message } from "@/lib/domain";
export function useAction() {
  const [busy, set] = useState(false),
    router = useRouter();
  async function run(body: object, message = "Saved", target?: string) {
    if (busy) return;
    set(true);
    try {
      const result = await post(body);
      toast.success(message);
      if (target) router.push(target);
      router.refresh();
      return result;
    } catch (e) {
      problem(e);
    } finally {
      set(false);
    }
  }
  return { run, busy };
}
export function Tickets({
  tickets,
  messages,
  staff = false,
  id,
  uploads,
}: {
  tickets: Ticket[];
  messages: Message[];
  staff?: boolean;
  id: string;
  uploads: boolean;
}) {
  const router = useRouter();
  const [selected, select] = useState(tickets[0]?.id || ""),
    [search, filter] = useState("");
  const { run, busy } = useAction();
  const ticket = tickets.find((t) => t.id === selected);
  useEffect(() => {
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") router.refresh();
    }, 20000);
    return () => clearInterval(timer);
  }, [router]);
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget,
      data = new FormData(form);
    const body = String(data.get("body"));
    if (!ticket) {
      const result = await run(
        {
          action: "ticket",
          category: data.get("category"),
          subject: data.get("subject"),
          body,
        },
        "Ticket opened",
      );
      if (result) select(result.id);
    } else {
      const file = data.get("attachment");
      let attachment: string | undefined;
      if (file instanceof File && file.size) {
        if (file.size > 1048576) {
          toast.error("Maximum file size is 1 MB.");
          return;
        }
        attachment = await new Promise<string>((resolve) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result));
          reader.readAsDataURL(file);
        });
      }
      if (
        await run(
          {
            action: "reply",
            ticket: ticket.id,
            body,
            internal: data.has("internal"),
            attachment,
          },
          "Message saved",
        )
      )
        form.reset();
    }
  }
  const visible = tickets.filter((t) =>
    [
      t.subject,
      t.category,
      ...messages.filter((m) => m.ticket === t.id).map((m) => m.body),
    ]
      .join(" ")
      .toLowerCase()
      .includes(search.toLowerCase()),
  );
  const thread = messages.filter((m) => m.ticket === ticket?.id);
  const first = thread.find((m) => m.author !== ticket?.user_id && !m.internal);
  return (
    <div className="split">
      <div className="panel stack">
        <TextField
          label="Search conversations"
          value={search}
          onChange={(e) => filter(e.target.value)}
        />
        {!staff && <Button onClick={() => select("")}>New ticket</Button>}
        {visible.map((t) => (
          <button
            key={t.id}
            className="ticket"
            aria-pressed={t.id === selected}
            onClick={() => select(t.id)}
          >
            {t.subject}
            <small>
              {t.category} · {t.status} · {t.priority}
            </small>
          </button>
        ))}
        {!visible.length && <Empty>No matching conversations.</Empty>}
      </div>
      <section className="panel stack">
        <h2>
          {ticket?.subject || (staff ? "Support queue" : "Open a ticket")}
        </h2>
        {ticket && staff && (
          <>
            <small>
              {ticket.assigned === id
                ? "Assigned to you"
                : ticket.assigned
                  ? "Assigned to another agent"
                  : "Unassigned"}{" "}
              ·{" "}
              {first
                ? "First response in " +
                  Math.ceil(
                    (+new Date(first.at) - +new Date(ticket.at)) / 60000,
                  ) +
                  " min"
                : "Awaiting reply"}
            </small>
            <div className="actions">
              <Button
                disabled={busy}
                onClick={() =>
                  run({
                    action: "manage",
                    ticket: ticket.id,
                    priority: ticket.priority,
                    status: ticket.status,
                    assign: true,
                  })
                }
              >
                Assign to me
              </Button>
              <Button
                variant="outline"
                disabled={busy}
                onClick={() =>
                  run({
                    action: "manage",
                    ticket: ticket.id,
                    priority: ticket.priority,
                    status: ticket.status === "open" ? "closed" : "open",
                    assign: false,
                  })
                }
              >
                {ticket.status === "open" ? "Close" : "Reopen"}
              </Button>
            </div>
            <Select
              label="Priority"
              value={ticket.priority}
              onChange={(e) =>
                run({
                  action: "manage",
                  ticket: ticket.id,
                  priority: e.target.value,
                  status: ticket.status,
                  assign: false,
                })
              }
            >
              {["low", "normal", "urgent"].map((v) => (
                <option key={v}>{v}</option>
              ))}
            </Select>
          </>
        )}
        {thread.map((m) => (
          <div className="message" key={m.id}>
            <small>
              {m.internal
                ? "Internal note"
                : m.author === id
                  ? "You"
                  : staff
                    ? "Investor"
                    : "Support"}{" "}
              · {dateAt(m.at)} UTC
            </small>
            <p>{m.body}</p>
            {m.file && (
              <a className="gold" href={"/api/documents?id=" + m.file}>
                Download document
              </a>
            )}
          </div>
        ))}
        {(ticket ? ticket.status === "open" : !staff) && (
          <form className="stack" onSubmit={submit} key={selected}>
            {!ticket && (
              <>
                <Select label="Category" name="category">
                  {["Investing", "Wallet", "Security", "Privacy", "Other"].map(
                    (c) => (
                      <option key={c}>{c}</option>
                    ),
                  )}
                </Select>
                <TextField
                  name="subject"
                  label="Subject"
                  required
                  maxLength={120}
                />
              </>
            )}
            <label>
              Message
              <textarea required name="body" maxLength={3000} />
            </label>
            <small>
              Plain text only. Never include passwords, codes, IDs or banking
              details.
            </small>
            {ticket && uploads && (
              <TextField
                type="file"
                accept=".pdf,.png,.jpg,.jpeg"
                label="Supporting file · up to 1 MB"
                name="attachment"
              />
            )}
            {staff && (
              <label>
                <input type="checkbox" name="internal" /> Internal note
              </label>
            )}
            <Button disabled={busy}>
              {ticket ? "Send message" : "Create ticket"}
            </Button>
          </form>
        )}
      </section>
    </div>
  );
}
