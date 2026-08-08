import { useEffect, useRef, useState } from "react";
import { searchEngines, useSettings } from "@/state/settings";

function toDestination(raw: string, engine: string) {
  const value = raw.trim();
  if (!value) return null;
  if (/^https?:\/\//i.test(value)) return value;
  const looksLikeUrl = /^[\w-]+(\.[\w-]+)+(\/\S*)?$/.test(value) || value.startsWith("localhost");
  if (looksLikeUrl) return `https://${value}`;
  return engine + encodeURIComponent(value);
}

export function SpotlightSearch() {
  const { searchEngine } = useSettings();
  const inputRef = useRef<HTMLInputElement>(null);
  const [value, setValue] = useState("");

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        inputRef.current?.focus();
      }
      if (e.key === "Escape") inputRef.current?.blur();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const dest = toDestination(value, searchEngines[searchEngine].query);
    if (dest) window.location.href = dest;
  };

  return (
    <form onSubmit={submit} className="group relative w-full max-w-lg">
      <div className="absolute -inset-8 rounded-[4rem] bg-accent/10 opacity-0 blur-3xl transition duration-1000 group-hover:opacity-100" />
      <div className="relative mb-3 hidden justify-end gap-1.5 sm:flex">
        <kbd className="rounded-lg border border-glass-border bg-glass px-2 py-1.5 font-mono text-[9px] text-muted-foreground">
          CMD
        </kbd>
        <kbd className="rounded-lg border border-glass-border bg-glass px-2 py-1.5 font-mono text-[9px] text-muted-foreground">
          K
        </kbd>
      </div>
      <div className="relative flex items-center gap-5 rounded-[2.5rem] border border-glass-border bg-glass px-8 py-7 shadow-[0_20px_50px_rgba(0,0,0,0.4)] backdrop-blur-3xl transition-all">
        <span className="size-3 shrink-0 rounded-full border-2 border-muted-foreground/50 transition-all duration-500 group-focus-within:border-accent/50 group-focus-within:bg-accent" />
        <input
          ref={inputRef}
          value={value}
          onChange={(e) => setValue(e.target.value)}
          type="text"
          aria-label="Search the web or enter a URL"
          placeholder="Initiate search or navigation"
          className="w-full bg-transparent text-xl font-light tracking-wide text-foreground placeholder-muted-foreground/60 focus:outline-none"
        />
      </div>
    </form>
  );
}