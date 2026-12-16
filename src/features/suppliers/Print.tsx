"use client";
export function Print({ value, name }: { value: unknown; name: string }) {
  return (
    <div className="tools">
      <button
        className="outline"
        onClick={() => {
          const a = document.createElement("a");
          a.href = URL.createObjectURL(
            new Blob([JSON.stringify(value, null, 2)], { type: "application/json" }),
          );
          a.download = name + ".json";
          a.click();
          setTimeout(() => URL.revokeObjectURL(a.href), 1000);
        }}
      >
        Export {name} JSON
      </button>
      <button className="outline" onClick={() => window.print()}>
        Print summary
      </button>
    </div>
  );
}
