type DiffKind = "add" | "del" | "ctx" | "hunk" | "file" | "meta";

interface DiffLine {
  kind: DiffKind;
  sign: string;
  text: string;
}

function parsePatch(patch: string): DiffLine[] {
  const lines = patch.split("\n");
  if (lines.length > 0 && lines[lines.length - 1] === "") lines.pop();
  return lines.map((line) => {
    if (line.startsWith("+++") || line.startsWith("---")) {
      return { kind: "file", sign: "", text: line };
    }
    if (line.startsWith("@@")) {
      return { kind: "hunk", sign: "", text: line };
    }
    if (
      line.startsWith("===") ||
      line.startsWith("diff --git") ||
      line.startsWith("index ")
    ) {
      return { kind: "meta", sign: "", text: line };
    }
    if (line.startsWith("+")) {
      return { kind: "add", sign: "+", text: line.slice(1) };
    }
    if (line.startsWith("-")) {
      return { kind: "del", sign: "-", text: line.slice(1) };
    }
    return { kind: "ctx", sign: " ", text: line.startsWith(" ") ? line.slice(1) : line };
  });
}

export function DiffView({ patch }: { patch: string }) {
  const lines = parsePatch(patch);
  return (
    <div className="diff-view max-h-[520px] overflow-auto" role="region" aria-label="代码差异">
      {lines.map((line, index) => (
        <div
          key={`${index}-${line.kind}`}
          className={
            line.kind === "add"
              ? "diff-line diff-add"
              : line.kind === "del"
                ? "diff-line diff-del"
                : line.kind === "hunk"
                  ? "diff-line diff-hunk"
                  : line.kind === "meta"
                    ? "diff-line diff-meta"
                    : "diff-line"
          }
        >
          <span className="diff-sign">
            {line.kind === "file" ? "" : line.sign}
          </span>
          <span>{line.text || " "}</span>
        </div>
      ))}
    </div>
  );
}
