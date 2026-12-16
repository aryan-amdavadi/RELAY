"use client";

import Link from "next/link";
import { useState } from "react";
import { CircleHelp } from "lucide-react";
import { z } from "zod";
import { Dialog } from "@/components/ui/Dialog";
import { example, quotes } from "@/demo/gift-boxes";
import { compareOffers } from "@/domain/evaluate";
import { draftSchema, type Draft } from "@/domain/requirements";
import { compile } from "@/domain/intent/compiler";
import { sourceSchema } from "@/domain/intent/schemas";
import { begin, type Revision } from "@/domain/intent/versioning";
import { Review } from "@/features/intent/Review";
import { Brief } from "@/features/requirements/Brief";
import { Comparison } from "@/features/offers/Comparison";

export default function Home() {
  const [draft, setDraft] = useState<Draft>(example);
  const [sample, setSample] = useState(true);
  const [history, setHistory] = useState<Revision[]>([]);
  const [review, setReview] = useState(false);
  const [error, setError] = useState("");
  function analyze(manual = false) {
    const source = sourceSchema.safeParse(draft.description);
    if (!source.success) {
      setError(source.error.issues[0].message);
      return;
    }
    try {
      if (manual || history.at(-1)?.snapshot.original !== draft.description) {
        const now = new Date().toISOString();
        const overrides = manual
          ? {
              quantity: draft.quantity + " boxes",
              destination: draft.destination,
              deadline: "within " + draft.days + " days",
              budget: draft.operator + " ₹" + draft.budget,
              printing: draft.printing === "required" ? "Required" : "Optional",
              ...(draft.printing === "required" ? { personalization: "Yes" } : {}),
            }
          : {};
        setHistory(begin(compile({ id: crypto.randomUUID(), now, text: draft.description }, overrides)));
      }
      setReview(true);
      setError("");
      window.scrollTo(0, 0);
    } catch {
      setError("Check your description. Use one order with up to 100 details.");
    }
  }
  const parsed = draftSchema.safeParse(draft);
  const errors = parsed.success ? {} : z.flattenError(parsed.error).fieldErrors;
  const comparison = sample && parsed.success ? compareOffers(parsed.data, quotes) : null;

  return (
    <>
      <header>
        <div className="wrap flex items-center justify-between">
          <div className="brand flex items-center">
            <svg aria-hidden="true" viewBox="0 0 36 36">
              <path fill="#ed531c" d="M1 4h10l10 14-10 14H1l10-14zm14 0h10l10 14-10 14H15l10-14z" />
            </svg>
            RELAY
            <span className="hidden sm:block">Buyer workspace</span>
          </div>
          <div className="flex items-center gap-6">
            <Link className="enter" href="/sign-in">Sign in</Link>
            <span className="demo">Fictional demo · No messages sent</span>
            <Dialog
              title="How it works"
              className="quiet help"
              trigger={
                <>
                  <CircleHelp />
                  <span className="sr-only sm:not-sr-only">How it works</span>
                </>
              }
            >
              <ol className="list-decimal space-y-4 pl-5">
                <li>
                  Analyze your description with local rules, review the source and confirm the draft.
                  Manual fields adjust the demo independently. Analyzing different text begins a fresh
                  history.
                </li>
                <li>
                  Compare all-in prices and calendar days to arrival. “Under” excludes the limit. “Up to”
                  includes it. Changing the description, quantity, destination or printing requires fresh
                  quotes.
                </li>
                <li>
                  Only confirmed matches qualify. Lowest total wins, then earliest arrival, then supplier
                  ID. Open a quote to review each check or copy a follow-up.
                </li>
              </ol>
              <p className="mt-5 font-semibold">
                All suppliers and quotes are fictional. Nothing is saved or sent.
              </p>
            </Dialog>
          </div>
        </div>
      </header>
      <main className="wrap">
        {review ? (
          <Review history={history} update={setHistory} back={() => setReview(false)} />
        ) : (
          <>
            <Brief
              draft={draft}
              sample={sample}
              errors={errors}
              analyze={() => analyze()}
              manualReview={parsed.success ? () => analyze(true) : undefined}
              analysisError={error}
              resume={history.length > 0 && history.at(-1)?.snapshot.original === draft.description}
              clear={() => {
                setHistory([]);
                setError("");
              }}
              onChange={(next, isSample) => {
                setSample(isSample);
                setDraft(next);
                setError("");
              }}
            />
            <Comparison comparison={comparison} sample={sample} />
          </>
        )}
      </main>
    </>
  );
}
