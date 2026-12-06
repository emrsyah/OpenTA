interface SuggestionChipProps {
  text: string;
  onClick: (text: string) => void;
}

export function SuggestionChip({ text, onClick }: SuggestionChipProps) {
  return (
    <button
      type="button"
      onClick={() => onClick(text)}
      className="inline-flex items-center gap-2 px-3 py-2 rounded-lg border border-border/50 bg-secondary/50 hover:bg-secondary hover:border-border transition-colors duration-200 text-sm text-foreground/80 hover:text-foreground group"
    >
      <span className="flex-1 text-left">{text}</span>
      <span className="opacity-0 group-hover:opacity-100 transition-opacity text-muted-foreground">
        +
      </span>
    </button>
  );
}

interface SuggestionChipsProps {
  onSelect: (text: string) => void;
}

export function SuggestionChips({ onSelect }: SuggestionChipsProps) {
  const suggestions = [
    "Explore research papers on artificial intelligence applications in Indonesian telecommunications",
    "Find studies about sustainable energy solutions and renewable technology research",
    "What are the latest developments in cybersecurity and digital privacy protection?",
  ];

  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm text-muted-foreground">
        Try asking about research papers:
      </p>
      <div className="flex flex-col gap-2">
        {suggestions.map((suggestion) => (
          <SuggestionChip
            key={suggestion}
            text={suggestion}
            onClick={onSelect}
          />
        ))}
      </div>
    </div>
  );
}
