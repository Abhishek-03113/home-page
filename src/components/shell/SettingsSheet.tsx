import { useRef, useState } from "react";
import { ArrowDown, ArrowUp, Eye, Trash2 } from "lucide-react";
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
import { readImageAsDataUrl } from "@/lib/image-upload";
import {
  defaultAvatarPath,
  defaultWallpaperPath,
  favoriteCategories,
  favoriteCategoryOrder,
  searchEngines,
  showFavorite,
  updateSettings,
  useSettings,
  visibleFavorites,
  hiddenFavorites,
  type FavoriteCategory,
  type SearchEngineId,
} from "@/state/settings";

const widgetLabels: Record<string, string> = {
  clock: "Clock",
  favorites: "Station Hub",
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
  const visible = visibleFavorites(settings.favorites, settings.hiddenFavoriteIds);
  const hidden = hiddenFavorites(settings.favorites, settings.hiddenFavoriteIds);
  const [title, setTitle] = useState("");
  const [url, setUrl] = useState("");
  const [category, setCategory] = useState<FavoriteCategory>("productivity");
  const [imageError, setImageError] = useState<string | null>(null);
  const wallpaperInputRef = useRef<HTMLInputElement>(null);
  const avatarInputRef = useRef<HTMLInputElement>(null);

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
      favorites: [...settings.favorites, { id: crypto.randomUUID(), title: name, url: href, category }],
    });
    setTitle("");
    setUrl("");
  };

  const handleImageUpload = async (
    file: File | undefined,
    field: "wallpaperUrl" | "profileAvatarUrl",
  ) => {
    if (!file) return;
    setImageError(null);
    try {
      const dataUrl = await readImageAsDataUrl(file);
      updateSettings({ [field]: dataUrl });
    } catch (error) {
      setImageError(error instanceof Error ? error.message : "Could not upload image.");
    }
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
              Visible favourites
            </Label>
            <ul className="space-y-2">
              {visible.map((f) => (
                <li
                  key={f.id}
                  className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 rounded-xl border border-glass-border bg-glass px-3 py-2"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm">{f.title}</p>
                    <p className="truncate text-[11px] text-muted-foreground">{f.url}</p>
                    <p className="truncate text-[10px] text-muted-foreground/70">
                      {favoriteCategories[f.category]}
                    </p>
                  </div>
                  <div className="flex shrink-0 gap-1">
                    <Button
                      size="icon"
                      variant="ghost"
                      onClick={() => {
                        const idx = settings.favorites.findIndex((x) => x.id === f.id);
                        if (idx < 0) return;
                        const next = [...settings.favorites];
                        const target = idx - 1;
                        if (target < 0) return;
                        const [item] = next.splice(idx, 1);
                        next.splice(target, 0, item!);
                        updateSettings({ favorites: next });
                      }}
                      aria-label="Move up"
                    >
                      <ArrowUp className="size-3.5" />
                    </Button>
                    <Button
                      size="icon"
                      variant="ghost"
                      onClick={() => {
                        const idx = settings.favorites.findIndex((x) => x.id === f.id);
                        if (idx < 0) return;
                        const next = [...settings.favorites];
                        const target = idx + 1;
                        if (target >= next.length) return;
                        const [item] = next.splice(idx, 1);
                        next.splice(target, 0, item!);
                        updateSettings({ favorites: next });
                      }}
                      aria-label="Move down"
                    >
                      <ArrowDown className="size-3.5" />
                    </Button>
                    <Button
                      size="icon"
                      variant="ghost"
                      aria-label="Remove"
                      onClick={() =>
                        updateSettings({
                          favorites: settings.favorites.filter((x) => x.id !== f.id),
                          hiddenFavoriteIds: settings.hiddenFavoriteIds.filter((x) => x !== f.id),
                        })
                      }
                    >
                      <Trash2 className="size-3.5" />
                    </Button>
                  </div>
                </li>
              ))}
            </ul>

            {hidden.length > 0 && (
              <>
                <Label className="mt-4 block text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
                  Hidden favourites
                </Label>
                <ul className="space-y-2">
                  {hidden.map((f) => (
                    <li
                      key={f.id}
                      className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 rounded-xl border border-glass-border/60 bg-glass/50 px-3 py-2 opacity-70"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm">{f.title}</p>
                        <p className="truncate text-[11px] text-muted-foreground">{f.url}</p>
                      </div>
                      <div className="flex shrink-0 gap-1">
                        <Button
                          size="icon"
                          variant="ghost"
                          aria-label="Restore"
                          onClick={() => showFavorite(f.id)}
                        >
                          <Eye className="size-3.5" />
                        </Button>
                        <Button
                          size="icon"
                          variant="ghost"
                          aria-label="Delete permanently"
                          onClick={() =>
                            updateSettings({
                              favorites: settings.favorites.filter((x) => x.id !== f.id),
                              hiddenFavoriteIds: settings.hiddenFavoriteIds.filter((x) => x !== f.id),
                            })
                          }
                        >
                          <Trash2 className="size-3.5" />
                        </Button>
                      </div>
                    </li>
                  ))}
                </ul>
              </>
            )}
            <div className="flex flex-col gap-2">
              <div className="flex flex-col gap-2 sm:flex-row">
                <Input placeholder="Name (optional)" value={title} onChange={(e) => setTitle(e.target.value)} />
                <Input placeholder="example.com" value={url} onChange={(e) => setUrl(e.target.value)} />
              </div>
              <div className="flex flex-col gap-2 sm:flex-row">
                <Select value={category} onValueChange={(v) => setCategory(v as FavoriteCategory)}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {favoriteCategoryOrder.map((id) => (
                      <SelectItem key={id} value={id}>
                        {favoriteCategories[id]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Button onClick={addFavorite}>Add</Button>
              </div>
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
            <div className="flex flex-wrap gap-2">
              <Button type="button" variant="secondary" onClick={() => wallpaperInputRef.current?.click()}>
                Upload image
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={() => updateSettings({ wallpaperUrl: null })}
              >
                Reset to default
              </Button>
            </div>
            <input
              ref={wallpaperInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                void handleImageUpload(e.target.files?.[0], "wallpaperUrl");
                e.target.value = "";
              }}
            />
            <p className="text-[11px] text-muted-foreground">
              {settings.wallpaperUrl?.startsWith("data:")
                ? "Using a custom uploaded wallpaper."
                : `Using built-in wallpaper (${defaultWallpaperPath}).`}
            </p>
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
            <div className="flex items-center gap-3">
              <img
                src={settings.profileAvatarUrl ?? defaultAvatarPath}
                alt=""
                className="size-10 rounded-full border border-glass-border object-cover"
              />
              <div className="flex flex-wrap gap-2">
                <Button type="button" variant="secondary" onClick={() => avatarInputRef.current?.click()}>
                  Upload avatar
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => updateSettings({ profileAvatarUrl: defaultAvatarPath })}
                >
                  Reset
                </Button>
              </div>
            </div>
            <input
              ref={avatarInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                void handleImageUpload(e.target.files?.[0], "profileAvatarUrl");
                e.target.value = "";
              }}
            />
          </section>

          {imageError ? <p className="text-sm text-destructive">{imageError}</p> : null}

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
