"use client";

import { AlertTriangle, BookOpen, Check, Mail } from "lucide-react";
import { markInboxRead } from "@/lib/api";
import type { InboxMessage } from "@/types";

export function InboxPanel({
  messages,
  onRefresh,
  onOpenStudySubject,
}: {
  messages: InboxMessage[];
  onRefresh: () => Promise<void>;
  onOpenStudySubject: (subjectId: string) => void;
}) {
  async function handleRead(msgId: string) {
    await markInboxRead(msgId);
    await onRefresh();
  }

  return (
    <section className="bg-white border border-slate-200 rounded-xl p-5">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <Mail className="w-4 h-4 text-cobalt-800" />
          <h3 className="text-sm font-semibold text-slate-900">Priority Inbox</h3>
        </div>
        <span className="text-xs font-mono text-slate-500">
          {messages.filter((m) => !m.is_read).length} unread
        </span>
      </div>

      {messages.length === 0 ? (
        <p className="text-xs text-slate-500 py-4 text-center">
          No faculty advisories yet. Stay consistent in the safe zone.
        </p>
      ) : (
        <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
          {messages.map((msg) => {
            const urgent = msg.priority === "attention_required";
            const unread = !msg.is_read;
            return (
              <article
                key={msg.msg_id}
                className={`p-3 rounded-lg border text-xs transition-colors ${
                  urgent
                    ? "border-amber-300 bg-amber-50/50"
                    : "border-slate-200 bg-slate-50/50"
                } ${unread ? "ring-1 ring-cobalt-700/20" : "opacity-85"}`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-1.5 font-medium text-slate-900">
                    {urgent && (
                      <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                    )}
                    <span className="font-mono text-cobalt-800">{msg.subject_code}</span>
                    <span>· {msg.topic_focus}</span>
                  </div>
                  {unread && (
                    <span className="px-1.5 py-0.5 rounded bg-cobalt-800 text-white text-[10px]">
                      New
                    </span>
                  )}
                </div>

                <p className="mt-1.5 text-slate-700 leading-relaxed">{msg.message_body}</p>

                <div className="mt-2.5 flex items-center justify-between gap-2 text-[11px] text-slate-500">
                  <span>From {msg.sender_name || "Faculty"}</span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onOpenStudySubject(msg.subject_id)}
                      className="inline-flex items-center gap-1 text-cobalt-800 font-medium hover:underline"
                    >
                      <BookOpen className="w-3 h-3" />
                      Study Room
                    </button>
                    {unread && (
                      <button
                        type="button"
                        onClick={() => handleRead(msg.msg_id)}
                        className="inline-flex items-center gap-1 text-slate-700 hover:text-slate-900 font-medium"
                      >
                        <Check className="w-3 h-3" />
                        Acknowledge
                      </button>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
