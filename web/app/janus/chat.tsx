"use client";

// The Janus chat: the conversation, the message box and the sending code in one piece, so the
// later slide-out panel can reuse it. The page around it supplies only the heading.

import { useEffect, useRef, useState, type ReactNode } from "react";
import { ImagePlus, X } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { clearHistory, loadHistory, newSessionId, saveHistory, type ChatMessage } from "../../lib/janus/history.ts";
import { PICTURE_TYPES, checkPicture } from "../../lib/janus/picture.ts";
import { settleReply, type ReplyEnd } from "../../lib/janus/reply.ts";

/** A message as shown: this visit's picture is an object URL, which is never stored. */
type Shown = ChatMessage & { pictureUrl?: string };

export function Chat({ ready, heading }: { ready: boolean; heading: ReactNode }) {
  const [sessionId, setSessionId] = useState("");
  const [messages, setMessages] = useState<Shown[]>([]);
  const [text, setText] = useState("");
  const [picture, setPicture] = useState<{ file: File; url: string } | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [replying, setReplying] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const log = useRef<HTMLDivElement>(null);
  const pictureUrls = useRef(new Set<string>());
  // Set while the page is being reloaded or closed, which cancels a reply in progress.
  const leaving = useRef(false);

  // localStorage exists only in the browser, so the saved conversation loads after the first render.
  useEffect(() => {
    const saved = loadHistory(localStorage);
    if (saved) {
      setSessionId(saved.sessionId);
      setMessages(saved.messages);
    } else {
      setSessionId(newSessionId());
    }
    const urls = pictureUrls.current;
    const leave = () => {
      leaving.current = true;
    };
    const back = () => {
      leaving.current = false;
    };
    window.addEventListener("beforeunload", leave);
    window.addEventListener("pagehide", leave);
    window.addEventListener("pageshow", back);
    return () => {
      window.removeEventListener("beforeunload", leave);
      window.removeEventListener("pagehide", leave);
      window.removeEventListener("pageshow", back);
      urls.forEach((u) => URL.revokeObjectURL(u));
    };
  }, []);

  // Keep the newest text in view as a reply streams in.
  useEffect(() => {
    const el = log.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages]);

  const canSend = ready && !replying && sessionId !== "" && (text.trim() !== "" || picture !== null);

  function choosePicture(file: File | null | undefined) {
    if (!file) return;
    const refused = checkPicture(file);
    if (refused) {
      setProblem(refused);
      return;
    }
    const url = URL.createObjectURL(file);
    pictureUrls.current.add(url);
    setProblem(null);
    setPicture({ file, url });
  }

  function newChat() {
    clearHistory(localStorage);
    pictureUrls.current.forEach((u) => URL.revokeObjectURL(u));
    pictureUrls.current.clear();
    setSessionId(newSessionId());
    setMessages([]);
    setText("");
    setPicture(null);
    setProblem(null);
  }

  async function send() {
    if (!canSend) return;
    const words = text.trim();
    const person: Shown = { id: crypto.randomUUID(), role: "person", text: words };
    if (picture) {
      person.hadPicture = true;
      person.pictureUrl = picture.url;
    }
    const janus: Shown = { id: crypto.randomUUID(), role: "janus", text: "" };
    const before = [...messages, person];
    setMessages([...before, janus]);
    setText("");
    setPicture(null);
    setProblem(null);
    setReplying(true);
    saveHistory(localStorage, sessionId, before);

    const form = new FormData();
    form.set("sessionId", sessionId);
    form.set("text", words);
    if (picture) form.set("picture", picture.file);

    leaving.current = false;
    let reply = "";
    let outcome: ReplyEnd["outcome"] = "done";
    const show = (text: string, error?: true) =>
      setMessages((ms) => ms.map((m) => (m.id === janus.id ? { ...m, text, error } : m)));
    try {
      const res = await fetch("/api/janus/chat", { method: "POST", body: form });
      if (!res.ok || !res.body) {
        outcome = "refused";
        reply = `Janus didn't answer (${res.status}).`;
        try {
          const body = await res.json();
          if (typeof body?.error === "string") reply = body.error;
        } catch {
          // Keep the status.
        }
      } else {
        const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
        for (;;) {
          const { value, done } = await reader.read();
          if (done) break;
          reply += value;
          show(reply);
        }
      }
    } catch {
      outcome = "lost";
    }
    const settled = settleReply({ text: reply, outcome, leaving: leaving.current });
    if (!settled) return; // The page is going away; the reload shows the last finished reply.
    show(settled.text, settled.error);
    setReplying(false);
    saveHistory(localStorage, sessionId, [...before, { ...janus, ...settled }]);
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <header className="flex items-center gap-3 border-b border-border bg-card px-5 py-3 @max-[760px]:px-4">
        {heading}
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="ml-auto"
          onClick={newChat}
          disabled={replying || messages.length === 0}
        >
          New chat
        </Button>
      </header>

      <div ref={log} role="log" aria-label="Conversation with Janus" aria-busy={replying} className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto flex w-full max-w-[42rem] flex-col gap-4 px-5 py-6 @max-[760px]:px-4">
          {!ready && (
            <Alert role={undefined}>
              <AlertDescription>
                Janus isn&apos;t set up for this app yet. Everything else in the app works as usual.
              </AlertDescription>
            </Alert>
          )}
          {ready && messages.length === 0 && (
            <p className="text-muted-foreground">
              Ask Janus about a monument, or add a picture of one. Janus can&apos;t read or change jobs yet.
            </p>
          )}
          {messages.map((m) =>
            m.role === "person" ? (
              <div key={m.id} className="ml-auto flex max-w-[85%] flex-col items-end gap-1.5">
                {m.pictureUrl && (
                  // eslint-disable-next-line @next/next/no-img-element -- a local object URL
                  <img src={m.pictureUrl} alt="The picture you sent" className="max-h-48 rounded-md border border-border" />
                )}
                {!m.pictureUrl && m.hadPicture && <span className="text-[0.8125rem] text-muted-foreground">Picture attached</span>}
                {m.text && <p className="rounded-lg bg-muted px-3 py-2 whitespace-pre-wrap [overflow-wrap:anywhere]">{m.text}</p>}
              </div>
            ) : m.error ? (
              <Alert key={m.id} variant="destructive" role={undefined} className="max-w-[85%]">
                <AlertDescription className="whitespace-pre-wrap">{m.text}</AlertDescription>
              </Alert>
            ) : (
              <div key={m.id} className="max-w-[85%]">
                <p className="mb-0.5 font-heading text-[0.8125rem] font-semibold text-muted-foreground">Janus</p>
                <p className={cn("whitespace-pre-wrap [overflow-wrap:anywhere]", m.text === "" && "text-muted-foreground")}>
                  {m.text || "…"}
                </p>
              </div>
            ),
          )}
        </div>
      </div>

      <form
        className="border-t border-border bg-card"
        onSubmit={(e) => {
          e.preventDefault();
          void send();
        }}
        onDragOver={(e) => {
          if (ready) e.preventDefault();
        }}
        onDrop={(e) => {
          e.preventDefault();
          if (ready) choosePicture(e.dataTransfer.files[0]);
        }}
      >
        <div className="mx-auto flex w-full max-w-[42rem] flex-col gap-2 px-5 py-3 @max-[760px]:px-4">
          {picture && (
            <div className="flex items-center gap-2">
              {/* eslint-disable-next-line @next/next/no-img-element -- a local object URL */}
              <img src={picture.url} alt="The picture to send" className="h-14 rounded-md border border-border" />
              <span className="min-w-0 truncate text-[0.8125rem] text-muted-foreground">{picture.file.name}</span>
              <Button type="button" variant="ghost" size="icon-sm" aria-label="Remove picture" onClick={() => setPicture(null)}>
                <X />
              </Button>
            </div>
          )}
          <Label htmlFor="janus-message" className="sr-only">
            Message Janus
          </Label>
          <Textarea
            id="janus-message"
            className="max-h-48 bg-white text-[0.9375rem] md:text-[0.9375rem]"
            placeholder="Message Janus"
            rows={2}
            value={text}
            disabled={!ready}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                void send();
              }
            }}
            onPaste={(e) => {
              const file = e.clipboardData.files[0];
              if (file) {
                e.preventDefault();
                choosePicture(file);
              }
            }}
          />
          <div className="flex flex-wrap items-center gap-2">
            <Button type="button" variant="outline" size="sm" disabled={!ready} onClick={() => fileInput.current?.click()}>
              <ImagePlus />
              Add picture
            </Button>
            <input
              ref={fileInput}
              type="file"
              accept={PICTURE_TYPES.join(",")}
              hidden
              onChange={(e) => {
                choosePicture(e.target.files?.[0]);
                e.target.value = "";
              }}
            />
            <p className="min-w-0 flex-1 text-[0.8125rem] text-muted-foreground" aria-live="polite">
              {replying ? "Janus is replying…" : problem && <span className="text-destructive">{problem}</span>}
            </p>
            <Button type="submit" size="sm" className="hover:bg-primary-hover" disabled={!canSend}>
              Send
            </Button>
          </div>
        </div>
      </form>
    </div>
  );
}
