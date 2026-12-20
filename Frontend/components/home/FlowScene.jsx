/**
 * A workflow we built, drawn as a tilted 3D board: a Messenger lead agent for real estate.
 * The steps follow the actual n8n workflow, simplified to the main path.
 */
const NODES = [
  { x: 2, y: 38, title: "Messenger message", note: "A buyer writes in" },
  { x: 21, y: 38, title: "Skip repeats", note: "Each event runs once" },
  { x: 40, y: 38, title: "AI agent", note: "Reads, remembers, replies", main: true },
  { x: 60, y: 38, title: "Lead qualified?", note: "Checked by the workflow" },
  { x: 79, y: 10, title: "Book calendar", note: "Once per lead" },
  { x: 79, y: 38, title: "Alert the broker", note: "Gmail and Telegram" },
  { x: 79, y: 66, title: "Tag to nurture", note: "Not ready yet" },
];
const LINES = ["M19 46H21", "M38 46H40", "M57 46H60", "M77 46C78.5 46 77.5 18 79 18", "M77 46H79", "M77 46C78.5 46 77.5 74 79 74"];

export function FlowScene() {
  return (
    <div className="flow-space">
      <div className="flow-board">
        <svg viewBox="0 0 100 92" preserveAspectRatio="none" aria-hidden className="absolute inset-0 h-full w-full">
          {LINES.map((d) => (
            <g key={d} fill="none" strokeWidth="2">
              <path d={d} stroke="#4b5a47" vectorEffect="non-scaling-stroke" />
              <path d={d} stroke="#32fa00" className="flow-pulse" vectorEffect="non-scaling-stroke" />
            </g>
          ))}
        </svg>
        {NODES.map((node) => (
          <div key={node.title} className={node.main ? "flow-node flow-main" : "flow-node"} style={{ left: `${node.x}%`, top: `${node.y / 0.92}%` }}>
            <strong>{node.title}</strong>
            <span>{node.note}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
