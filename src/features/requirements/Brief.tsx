import {ImportDraft} from "../workspaces/ImportDraft";
import { useRef, useState } from "react";
import {
  CalendarDays,
  ChevronDown,
  IndianRupee,
  Info,
  MapPin,
  Package,
  Plus,
  Printer,
  RotateCcw,
} from "lucide-react";
import { examples } from "@/demo/intent-examples";
import { blank, example } from "@/demo/gift-boxes";
import type { Draft } from "@/domain/requirements";

type Props = {
  draft: Draft;
  analyze: () => void;
  manualReview?: () => void;
  clear: () => void;
  resume: boolean;
  analysisError: string;
  sample: boolean;
  errors: Partial<Record<keyof Draft, string[]>>;
  onChange: (draft: Draft, sample: boolean) => void;
};

export function Brief({
  draft,
  sample,
  errors,
  onChange,
  analyze,
  manualReview,
  clear,
  resume,
  analysisError,
}: Props) {
  const [manual, setManual] = useState(true);
  const input = useRef<HTMLTextAreaElement>(null);
  const issue = (key: keyof Draft) => (sample || draft[key] ? errors[key]?.[0] : undefined);

  function field(key: keyof Draft) {
    return {
      id: key,
      value: draft[key],
      "aria-invalid": Boolean(issue(key)),
      "aria-describedby": issue(key) ? key + "-error" : undefined,
      onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
        onChange({ ...draft, [key]: e.target.value }, sample),
    };
  }
  function error(key: keyof Draft) {
    return (
      issue(key) && (
        <span className="error" id={key + "-error"}>
          {issue(key)}
        </span>
      )
    );
  }
  return (
    <section aria-labelledby="brief-title">
      <div className="intro flex flex-wrap items-center justify-between gap-3">
        <h1 id="brief-title">
          <label htmlFor="description">What do you need?</label>
        </h1>
        <div className="flex items-center gap-4 sm:gap-6">
          <button className="quiet" onClick={() => onChange(example, true)}>
            <RotateCcw /> {sample ? "Reset example" : "Load example"}
          </button>
          {sample && (
            <button
              className="solid"
              onClick={() => {
                setManual(true);
                onChange(blank, false);
                input.current?.focus();
              }}
            >
              <Plus /> New brief
            </button>
          )}
        </div>
      </div>
      <p className="support">Describe your requirement in your own words.</p>
      <div className="brief panel">
        <div className={sample ? "letter illustrated" : "letter"}>
          <textarea
            ref={input}
            {...field("description")}
            rows={3}
            spellCheck={false}
            aria-keyshortcuts="Control+Enter Meta+Enter"
            onKeyDown={(e) => {
              if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
                e.preventDefault();
                analyze();
              }
            }}
            placeholder="Describe your order and any special requirements…"
          />
          {analysisError && (
            <p className="error" role="alert">
              {analysisError}
            </p>
          )}
        </div>
        <div className="composer-actions">
          <ImportDraft text={draft.description}/>
          <select
            aria-label="Fictional examples"
            value=""
            onChange={(e) => {
              const item = examples[Number(e.target.value)];
              if (item) {
                setManual(false);
                onChange({ ...blank, description: item[1] }, false);
              }
            }}
          >
            <option value="" disabled>
              Try an example
            </option>
            {examples.map(([name], i) => (
              <option key={name} value={i}>
                {name}
              </option>
            ))}
          </select>
          <button
            onClick={() => {
              clear();
              setManual(false);
              onChange(blank, false);
              input.current?.focus();
            }}
          >
            Clear
          </button>
          {!sample && (
            <button aria-expanded={manual} onClick={() => setManual(!manual)}>
              {manual ? "Hide manual entry" : "Manual entry"}
            </button>
          )}
          <button className="solid" onClick={analyze}>
            {resume ? "Resume review" : "Analyze requirement"}
          </button>
        </div>
        {(manual || sample) && (
          <div className="controls grid grid-cols-2 gap-4">
            <div>
              <label htmlFor="quantity">
                <Package /> Quantity
              </label>
              <div className="control">
                <input inputMode="numeric" {...field("quantity")} />
                <span>boxes</span>
              </div>
              {error("quantity")}
            </div>
            <div>
              <label htmlFor="destination">
                <MapPin /> Destination
              </label>
              <div className="control">
                <input {...field("destination")} />
              </div>
              {error("destination")}
            </div>
            <div className="printing">
              <label htmlFor="printing">
                <Printer /> Individual printing
              </label>
              <div className="control">
                <select {...field("printing")}>
                  <option value="" disabled>
                    Select
                  </option>
                  <option value="required">Required</option>
                  <option value="optional">Optional</option>
                </select>
                <ChevronDown />
              </div>
              {error("printing")}
            </div>
            <div>
              <label htmlFor="days">
                <CalendarDays /> Delivery within
              </label>
              <div className="control">
                <input inputMode="numeric" {...field("days")} />
                <span>{draft.days === "1" ? "day" : "days"}</span>
              </div>
              {error("days")}
            </div>
            <div className="budget">
              <label htmlFor="budget">
                <IndianRupee /> Total budget
              </label>
              <div className="control">
                <div className="relative">
                  <select aria-label="Budget comparison" {...field("operator")}>
                    <option value="under">Under</option>
                    <option value="up to">Up to</option>
                  </select>
                  <ChevronDown />
                </div>
                <b>₹</b>
                <input {...field("budget")} inputMode="decimal" />
              </div>
              {error("budget")}
            </div>
          </div>
        )}
        {!sample && manual && (
          <button className="solid mt-4" disabled={!manualReview} onClick={manualReview}>
            Review manual brief
          </button>
        )}
      </div>
      <p className="note flex items-start gap-2">
        <Info className="shrink-0" />
        {sample
          ? "Demo assumes an approved sample and print-ready artwork on day 0. Analyze the text separately or edit the fields to compare quotes."
          : "Analysis uses your description. Review manual brief uses the box order fields. Changing text or starting a manual review begins a new history."}
      </p>
    </section>
  );
}
