import { useState } from "react";
import { labels, type Key } from "@/domain/procurement/categories";
import { choices } from "@/domain/intent/clarification";
import type { Intent, Question } from "@/domain/intent/schemas";

const hints: Partial<Record<Key, string>> = {
  quantity: "150 boxes",
  budget: "Under ₹45,000",
  deadline: "2027-01-30",
  dimensions: "20 × 15 × 5 cm",
};
type Props = {
  intent: Intent;
  field: Key;
  question?: Question;
  save: (value: string) => boolean;
  defer?: () => void;
  close?: () => void;
};

export function Editor({ intent, field, question, save, defer, close }: Props) {
  const current = intent.fields[field];
  const options = choices[field];
  const [value, setValue] = useState(
    question ? "" : (intent.corrections[field] ?? current.value.split(" → ")[0]),
  );
  const [error, setError] = useState("");
  const name = question?.prompt ?? "Edit " + labels[field].toLowerCase();
  const multiple = question?.kind === "multiple";
  const numeric = question?.kind === "numeric" && !current.value;
  const currency = question?.kind === "currency";
  const [operator, setOperator] = useState("");
  const [unit, setUnit] = useState("");
  const selected = value.split(", ").filter(Boolean);
  return (
    <form
      className="intent-editor"
      onSubmit={(e) => {
        e.preventDefault();
        const answer =
          numeric && unit ? value + " " + unit : currency && operator ? operator + " ₹" + value : value;
        if (!save(answer))
          setError(
            "Check your answer. Use a positive amount, supported unit, valid option or future date.",
          );
      }}
    >
      <strong>{name}</strong>
      {field === "budget" && <small>Include a rule such as “under”, “up to” or “around”.</small>}
      {field === "quantity" && <small>Include units such as boxes, pieces or kg.</small>}
      {multiple && (
        <div className="flex flex-wrap gap-2">
          {options?.map((item) => (
            <button
              type="button"
              className="chip"
              aria-pressed={selected.includes(item)}
              key={item}
              onClick={() =>
                setValue(
                  (selected.includes(item)
                    ? selected.filter((x) => x !== item)
                    : [...selected, item]
                  ).join(", "),
                )
              }
            >
              {item}
            </button>
          ))}
        </div>
      )}
      <div className="answer">
        {currency && (
          <select
            aria-label="Budget rule"
            value={operator}
            onChange={(e) => setOperator(e.target.value)}
          >
            <option value="">Custom INR</option>
            {["Under", "Up to", "Around", "Exactly", "At least"].map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        )}
        {options && !multiple ? (
          <select aria-label={name} value={value} onChange={(e) => setValue(e.target.value)}>
            <option value="">Choose</option>
            {options.map((option) => (
              <option key={option}>{option}</option>
            ))}
          </select>
        ) : (
          <input
            type={question?.kind === "date" ? "date" : "text"}
            aria-label={name}
            value={value}
            inputMode={(numeric && unit) || (currency && operator) ? "decimal" : "text"}
            onChange={(e) => setValue(e.target.value)}
            maxLength={300}
            placeholder={operator ? "45000" : unit ? "150" : (hints[field] ?? "Enter a value")}
          />
        )}
        {numeric && (
          <select aria-label="Quantity unit" value={unit} onChange={(e) => setUnit(e.target.value)}>
            <option value="">Custom</option>
            {["boxes", "pieces", "sets", "pairs", "units", "kg", "packs", "litres", "metres"].map(
              (x) => (
                <option key={x}>{x}</option>
              ),
            )}
          </select>
        )}
      </div>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <div className="flex flex-wrap items-center gap-4">
        <button className="solid" disabled={!value.trim()}>
          {question ? "Apply" : "Save change"}
        </button>
        {defer && (
          <button type="button" onClick={defer}>
            Not sure
          </button>
        )}
        {defer && !question?.required && (
          <button type="button" onClick={defer}>
            Skip
          </button>
        )}
        {close && (
          <button type="button" onClick={close}>
            Cancel
          </button>
        )}
      </div>
    </form>
  );
}
