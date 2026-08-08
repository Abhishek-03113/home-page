import { useState } from "react";
import { ArrowDown, ArrowUp, Trash2 } from "lucide-react";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  searchEngines,
  updateSettings,
  useSettings,
  type SearchEngineId,
} from "@/state/settings";

const widgetLabels: Record<string, string> = {
  clock: "Clock",
  calendar: "Calendar",
  favorites: "Station Hub",
  profile: "Profile badge",
  feed: "Signal Feed",
};

export function SettingsSheet({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
}) {
  const settings = useSettings();
  const [title, setTitle] = useState("");
  const [url, setUrl] = useState("");

  const addFavorite = () => {
    const trimmed = url.trim();
    if (!trimmed) return;
    const href = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
    let name = title.trim();
    if (!name) {
      try {
        name = new URL(href).hostname.replace(/^www\./, "");
      } catch {
        name = trimmed;
      }
    }
    updateSettings({
      favorites: [...settings.favorites, { id: crypto.randomUUID(), title: name, url: href }],
    });
    setTitle("");
    setUrl("");
  };

  const move = (index: number, delta: number) => {
    const next = [...settings.favorites];
    const target = index + delta;
    if (target < 0 || target >= next.length) return;
    const [item] = next.splice(index, 1);
    next.splice(target, 0, item!);
    updateSettings({ favorites: next });
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="w-full overflow-y-auto border-glass-border bg-background/80 backdrop-blur-2xl sm:max-w-md">
        <SheetHeader>
          <SheetTitle>Workspace settings</SheetTitle>
          <SheetDescription>Stored locally in this browser. No account required.</SheetDescription>
        </SheetHeader>

        <div className="space-y-8 p-4">
          <section className="space-y-3">
            <Label className="text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
              Station Hub
            </Label>
            <ul className="space-y-2">
              {settings.favorites.map((f, i) => (
                <li
                  key={f.id}
                  className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 rounded-xl border border-glass-border bg-glass px-3 py-2"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm">{f.title}</p>
                    <p className="truncate text-[11px] text-muted-foreground">{f.url}</p>
                  </div>
                  <div className="flex shrink-0 gap-1">
                    <Button size="icon" variant="ghost" onClick={() => move(i, -1)} aria-label="Move up">
                      <ArrowUp className="size-3.5" />
                    </Button>
                    <Button size="icon" variant="ghost" onClick={() => move(i, 1)} aria-label="Move down">
                      <ArrowDown className="size-3.5" />
                    </Button>
                    <Button
                      size="icon"
                      variant="ghost"
                      aria-label="Remove"
                      onClick={() =>
                        updateSettings({
                          favorites: settings.favorites.filter((x) => x.id !== f.id),
                        })
                      }
                    >
                      <Trash2 className="size-3.5" />
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
            <div className="flex flex-col gap-2 sm:flex-row">
              <Input placeholder="Name (optional)" value={title} onChange={(e) => setTitle(e.target.value)} />
              <Input placeholder="example.com" value={url} onChange={(e) => setUrl(e.target.value)} />
              <Button onClick={addFavorite}>Add</Button>
            </div>
          </section>

          <section className="space-y-3">
            <Label className="text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
              Search engine
            </Label>
            <Select
              value={settings.searchEngine}
              onValueChange={(v) => updateSettings({ searchEngine: v as SearchEngineId })}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {Object.entries(searchEngines).map(([id, e]) => (
                  <SelectItem key={id} value={id}>
                    {e.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </section>

          <section className="space-y-3">
            <Label className="text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
              Wallpaper
            </Label>
            <Input
              placeholder="Custom image URL (blank = built-in)"
              value={settings.wallpaperUrl ?? ""}
              onChange={(e) => updateSettings({ wallpaperUrl: e.target.value || null })}
            />
          </section>

          <section className="space-y-3">
            <Label className="text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
              Profile
            </Label>
            <Input
              placeholder="Display name"
              value={settings.profileName}
              onChange={(e) => updateSettings({ profileName: e.target.value })}
            />
            <Input
              placeholder="Avatar image URL"
              value={settings.profileAvatarUrl ?? ""}
              onChange={(e) => updateSettings({ profileAvatarUrl: e.target.value || null })}
            />
          </section>

          <section className="space-y-3">
            <Label className="text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
              Widgets
            </Label>
            {Object.entries(widgetLabels).map(([id, label]) => (
              <div key={id} className="flex items-center justify-between">
                <span className="text-sm text-muted-foreground">{label}</span>
                <Switch
                  checked={settings.widgets[id] !== false}
                  onCheckedChange={(checked) =>
                    updateSettings({ widgets: { ...settings.widgets, [id]: checked } })
                  }
                />
              </div>
            ))}
          </section>
        </div>
      </SheetContent>
    </Sheet>
  );
}