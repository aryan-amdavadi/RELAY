"use client";

import { useState } from "react";
import { CircleHelp } from "lucide-react";
import { z } from "zod";
import { Dialog } from "@/components/ui/Dialog";
import { example, quotes } from "@/demo/gift-boxes";
import { compareOffers } from "@/domain/evaluate";
import { draftSchema, type Draft } from "@/domain/requirements";
import { Brief } from "@/features/requirements/Brief";
import { Comparison } from "@/features/offers/Comparison";

export default function Home() {
  const [draft, setDraft] = useState<Draft>(example);
  const [sample, setSample] = useState(true);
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
            <span className="demo">Fictional demo · No messages sent</span>
            <Dialog title="How it works" className="quiet help"
              trigger={<><CircleHelp /><span className="sr-only sm:not-sr-only">How it works</span></>}>
              <ol className="list-decimal space-y-4 pl-5">
                <li>Use the example or start a blank packaging brief. The text records the original request. Edit the structured fields manually to change the rules.</li>
                <li>Compare all-in prices and calendar days to arrival. “Under” excludes the limit. “Up to” includes it. Changing the description, quantity, destination or printing requires fresh quotes.</li>
                <li>Only confirmed matches qualify. Lowest total wins, then earliest arrival, then supplier ID. Open a quote to review each check or copy a follow-up.</li>
              </ol>
              <p className="mt-5 font-semibold">All suppliers and quotes are fictional. Nothing is saved or sent.</p>
            </Dialog>
          </div>
        </div>
      </header>
      <main className="wrap">
        <Brief draft={draft} sample={sample} errors={errors}
          onChange={(next, isSample) => { setSample(isSample); setDraft(next); }} />
        <Comparison comparison={comparison} sample={sample} />
      </main>
    </>
  );
}
