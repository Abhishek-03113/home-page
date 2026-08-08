import { useEffect, useMemo, useState } from "react";
import { Command as CommandPrimitive } from "cmdk";
import { Globe, Search } from "lucide-react";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { useFavorites } from "@/queries/favorites";
import { searchEngines, useSettings, visibleFavorites } from "@/state/settings";

function toDestination(raw: string, engine: string) {
  const value = raw.trim();
  if (!value) return null;
  if (/^https?:\/\//i.test(value)) return value;
  const looksLikeUrl = /^[\w-]+(\.[\w-]+)+(\/\S*)?$/.test(value) || value.startsWith("localhost");
  if (looksLikeUrl) return `https://${value}`;
  return engine + encodeURIComponent(value);
}

type SpotlightSearchProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

export function SpotlightSearch({ open, onOpenChange }: SpotlightSearchProps) {
  const { searchEngine } = useSettings();
  const { data: favorites = [] } = useFavorites();
  const [value, setValue] = useState("");

  const visible = useMemo(() => visibleFavorites(favorites), [favorites]);

  const query = value.trim().toLowerCase();
  const matchedFavorites = query
    ? visible.filter(
        (f) =>
          f.title.toLowerCase().includes(query) ||
          f.url.toLowerCase().includes(query),
      )
    : visible.slice(0, 8);

  const navigate = (dest: string) => {
    onOpenChange(false);
    setValue("");
    window.location.href = dest;
  };

  const submitQuery = () => {
    const dest = toDestination(value, searchEngines[searchEngine].query);
    if (dest) navigate(dest);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        onOpenChange(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onOpenChange]);

  useEffect(() => {
    if (!open) setValue("");
  }, [open]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="top-[18%] max-w-xl translate-y-0 border-glass-border bg-glass/90 p-0 shadow-[0_24px_80px_rgba(0,0,0,0.55)] backdrop-blur-3xl data-[state=closed]:slide-out-to-top-[2%] data-[state=open]:slide-in-from-top-[2%] data-[state=closed]:zoom-out-[0.98] data-[state=open]:zoom-in-[0.98] sm:rounded-[2rem] [&>button]:hidden"
        onOpenAutoFocus={(e) => e.preventDefault()}
      >
          <DialogTitle className="sr-only">Spotlight search</DialogTitle>
          <CommandPrimitive
            shouldFilter={false}
            className="flex flex-col overflow-hidden rounded-[2rem]"
            onKeyDown={(e) => {
              if (e.key === "Enter" && matchedFavorites.length === 0) {
                e.preventDefault();
                submitQuery();
              }
            }}
          >
            <div className="flex items-center gap-4 border-b border-glass-border px-6 py-5">
              <span className="size-2.5 shrink-0 rounded-full border-2 border-muted-foreground/40" />
              <CommandPrimitive.Input
                value={value}
                onValueChange={setValue}
                autoFocus
                placeholder="Search or navigate…"
                aria-label="Search the web or enter a URL"
                className="w-full bg-transparent text-lg font-light tracking-wide text-foreground placeholder:text-muted-foreground/50 focus:outline-none"
              />
              <kbd className="hidden rounded-md border border-glass-border px-1.5 py-0.5 font-mono text-[9px] text-muted-foreground/60 sm:inline">
                esc
              </kbd>
            </div>

            <CommandPrimitive.List className="ap3x-scroll max-h-72 overflow-y-auto p-2">
              {matchedFavorites.length > 0 && (
                <CommandPrimitive.Group heading="Favourites" className="[&_[cmdk-group-heading]]:px-3 [&_[cmdk-group-heading]]:py-2 [&_[cmdk-group-heading]]:text-[9px] [&_[cmdk-group-heading]]:font-semibold [&_[cmdk-group-heading]]:uppercase [&_[cmdk-group-heading]]:tracking-[0.18em] [&_[cmdk-group-heading]]:text-muted-foreground/60">
                  {matchedFavorites.map((f) => (
                    <CommandPrimitive.Item
                      key={f.id}
                      value={f.id}
                      onSelect={() => navigate(f.url)}
                      className="flex cursor-pointer items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-muted-foreground transition-colors aria-selected:bg-foreground/5 aria-selected:text-foreground"
                    >
                      <Globe className="size-4 shrink-0 opacity-50" />
                      <span className="min-w-0 flex-1 truncate">{f.title}</span>
                      <span className="max-w-[40%] truncate text-[10px] opacity-40">{f.url}</span>
                    </CommandPrimitive.Item>
                  ))}
                </CommandPrimitive.Group>
              )}

              {query && (
                <CommandPrimitive.Item
                  value={`search-${query}`}
                  onSelect={submitQuery}
                  className="mt-1 flex cursor-pointer items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-muted-foreground transition-colors aria-selected:bg-foreground/5 aria-selected:text-foreground"
                >
                  <Search className="size-4 shrink-0 opacity-50" />
                  <span className="truncate">
                    Search &ldquo;{value.trim()}&rdquo; with {searchEngines[searchEngine].label}
                  </span>
                </CommandPrimitive.Item>
              )}

              {!query && matchedFavorites.length === 0 && (
                <p className="px-4 py-6 text-center text-sm text-muted-foreground/60">
                  Type to search or enter a URL
                </p>
              )}
            </CommandPrimitive.List>
          </CommandPrimitive>
      </DialogContent>
    </Dialog>
  );
}
