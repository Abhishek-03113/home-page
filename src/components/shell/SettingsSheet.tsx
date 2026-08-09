import { useEffect, useRef, useState } from "react";
import { ArrowDown, ArrowUp, Eye, Trash2 } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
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
  getApiBase,
  getDefaultLocalApiUrl,
  getLocalApiPort,
  getRemoteApiBase,
  LOCAL_API_PORT_PRESETS,
  localApiUrlFromPort,
  localIntegrationsAvailable,
  pingApiHealth,
} from "@/lib/api";
import { invalidateApiDependentQueries } from "@/lib/invalidate-api-queries";
import { useFavoriteMutations, useFavorites, type FavoriteCategory } from "@/queries/favorites";
import {
  useGithubRepositories,
  useGithubRepositoryMutations,
} from "@/queries/github-repositories";
import {
  connectGoogleCalendar,
  useCalendarMutations,
  useCalendarStatus,
} from "@/queries/calendar";
import { useWallpaperMutations } from "@/queries/wallpapers";
import {
  defaultAvatarPath,
  defaultWallpaperPath,
  favoriteCategories,
  favoriteCategoryOrder,
  searchEngines,
  updateSettings,
  useSettings,
  visibleFavorites,
  hiddenFavorites,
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
  const queryClient = useQueryClient();
  const localIntegrations = localIntegrationsAvailable();
  const { data: favorites = [] } = useFavorites();
  const { create, update, remove, reorder } = useFavoriteMutations();
  const { data: githubRepos = [] } = useGithubRepositories();
  const {
    create: createGithubRepo,
    update: updateGithubRepo,
    remove: removeGithubRepo,
  } = useGithubRepositoryMutations();
  const { data: calendarStatus } = useCalendarStatus();
  const { disconnect: disconnectCalendar } = useCalendarMutations();
  const { upload: uploadWallpaper, setActive: setActiveWallpaper } = useWallpaperMutations();
  const calendarConnected = calendarStatus?.connected === true;

  const visible = visibleFavorites(favorites);
  const hidden = hiddenFavorites(favorites);
  const [title, setTitle] = useState("");
  const [url, setUrl] = useState("");
  const [category, setCategory] = useState<FavoriteCategory>("productivity");
  const [repoName, setRepoName] = useState("");
  const [imageError, setImageError] = useState<string | null>(null);
  const [localPortDraft, setLocalPortDraft] = useState(() =>
    String(getLocalApiPort(settings.localApiUrl)),
  );
  const [healthLabel, setHealthLabel] = useState<string | null>(null);
  const wallpaperInputRef = useRef<HTMLInputElement>(null);
  const avatarInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setLocalPortDraft(String(getLocalApiPort(settings.localApiUrl)));
  }, [settings.localApiUrl]);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setHealthLabel("Checking…");
    void pingApiHealth().then((health) => {
      if (cancelled) return;
      if (!health?.ok) {
        setHealthLabel("Unreachable");
        return;
      }
      const mode = health.cloudMode ? "cloud" : "full";
      setHealthLabel(`OK (${mode})`);
    });
    return () => {
      cancelled = true;
    };
  }, [open, settings.useLocalApi, settings.localApiUrl]);

  const applyApiTarget = async (patch: { useLocalApi?: boolean; localApiUrl?: string }) => {
    updateSettings(patch);
    await invalidateApiDependentQueries(queryClient);
  };

  const commitLocalPort = (raw: string) => {
    const parsed = Number.parseInt(raw.trim(), 10);
    const next = localApiUrlFromPort(parsed);
    setLocalPortDraft(String(getLocalApiPort(next)));
    if (next !== settings.localApiUrl) {
      void applyApiTarget({ localApiUrl: next });
    }
  };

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
    create.mutate({ title: name, url: href, category });
    setTitle("");
    setUrl("");
  };

  const addGithubRepo = () => {
    const name = repoName.trim();
    if (!name) return;
    createGithubRepo.mutate(
      { name },
      {
        onSuccess: () => setRepoName(""),
      },
    );
  };

  const handleAvatarUpload = async (file: File | undefined) => {
    if (!file) return;
    setImageError(null);
    try {
      const dataUrl = await readImageAsDataUrl(file);
      updateSettings({ profileAvatarUrl: dataUrl });
    } catch (error) {
      setImageError(error instanceof Error ? error.message : "Could not upload image.");
    }
  };

  const handleWallpaperUpload = async (file: File | undefined) => {
    if (!file) return;
    setImageError(null);
    try {
      await uploadWallpaper.mutateAsync(file);
    } catch (error) {
      setImageError(error instanceof Error ? error.message : "Could not upload wallpaper.");
    }
  };

  const moveFavorite = (id: string, direction: -1 | 1) => {
    const idx = favorites.findIndex((x) => x.id === id);
    if (idx < 0) return;
    const target = idx + direction;
    if (target < 0 || target >= favorites.length) return;
    const next = [...favorites];
    const [item] = next.splice(idx, 1);
    next.splice(target, 0, item!);
    reorder.mutate(next);
  };

  const remoteBase = getRemoteApiBase();
  const activeBase = getApiBase() || "(same origin / Vite proxy)";
  const localApiBlockedByHttps =
    typeof window !== "undefined" && window.location.protocol === "https:";

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="w-full overflow-y-auto border-glass-border bg-background/80 backdrop-blur-2xl sm:max-w-md">
        <SheetHeader>
          <SheetTitle>Workspace settings</SheetTitle>
          <SheetDescription>
            Favourites and Hacker News use the API server. GitHub and Calendar need a local server.
          </SheetDescription>
        </SheetHeader>

        <div className="space-y-8 p-4">
          <section className="space-y-3">
            <Label className="text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
              API server
            </Label>
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-sm">Use local server</p>
                <p className="text-[11px] text-muted-foreground">
                  {localApiBlockedByHttps
                    ? "Disabled on HTTPS — open http://localhost:4811 to use a local API for GitHub/Calendar."
                    : "For GitHub and Google Calendar. Only works from a local (http) homepage."}
                </p>
              </div>
              <Switch
                checked={settings.useLocalApi}
                disabled={localApiBlockedByHttps}
                onCheckedChange={(checked) => {
                  if (localApiBlockedByHttps) return;
                  void applyApiTarget({ useLocalApi: checked });
                }}
                aria-label="Use local server"
              />
            </div>
            {settings.useLocalApi && !localApiBlockedByHttps ? (
              <div className="space-y-2">
                <Label htmlFor="local-api-port" className="text-xs text-muted-foreground">
                  Localhost port
                </Label>
                <div className="flex items-center gap-2">
                  <span className="shrink-0 text-xs text-muted-foreground">http://localhost:</span>
                  <Input
                    id="local-api-port"
                    type="number"
                    inputMode="numeric"
                    min={1}
                    max={65535}
                    className="w-28"
                    value={localPortDraft}
                    placeholder={String(getLocalApiPort(getDefaultLocalApiUrl()))}
                    onChange={(e) => setLocalPortDraft(e.target.value)}
                    onBlur={() => commitLocalPort(localPortDraft)}
                    onKeyDown={(e) => {
                      if (e.key !== "Enter") return;
                      (e.target as HTMLInputElement).blur();
                    }}
                    aria-label="Local API port"
                  />
                </div>
                <div className="flex flex-wrap gap-2">
                  {LOCAL_API_PORT_PRESETS.map((preset) => {
                    const active = getLocalApiPort(settings.localApiUrl) === preset.port;
                    return (
                      <Button
                        key={preset.port}
                        type="button"
                        size="sm"
                        variant={active ? "default" : "outline"}
                        className="h-7 text-[11px]"
                        onClick={() => {
                          setLocalPortDraft(String(preset.port));
                          commitLocalPort(String(preset.port));
                        }}
                      >
                        {preset.label}
                      </Button>
                    );
                  })}
                </div>
                <p className="text-[11px] text-muted-foreground">
                  Target: {settings.localApiUrl || getDefaultLocalApiUrl()}
                </p>
              </div>
            ) : null}
            <p className="text-[11px] text-muted-foreground">
              Active: {activeBase}
              {remoteBase ? ` · Remote default: ${remoteBase}` : null}
              {healthLabel ? ` · ${healthLabel}` : null}
            </p>
          </section>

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
                      onClick={() => moveFavorite(f.id, -1)}
                      aria-label="Move up"
                    >
                      <ArrowUp className="size-3.5" />
                    </Button>
                    <Button
                      size="icon"
                      variant="ghost"
                      onClick={() => moveFavorite(f.id, 1)}
                      aria-label="Move down"
                    >
                      <ArrowDown className="size-3.5" />
                    </Button>
                    <Button
                      size="icon"
                      variant="ghost"
                      aria-label="Remove"
                      onClick={() => remove.mutate(f.id)}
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
                          onClick={() => update.mutate({ id: f.id, patch: { hidden: false } })}
                        >
                          <Eye className="size-3.5" />
                        </Button>
                        <Button
                          size="icon"
                          variant="ghost"
                          aria-label="Delete permanently"
                          onClick={() => remove.mutate(f.id)}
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
              GitHub watchlist
            </Label>
            {localIntegrations ? (
              <>
                <p className="text-[11px] text-muted-foreground">
                  Up to 4 repositories. Org and token stay on the server.
                </p>
                <ul className="space-y-2">
                  {githubRepos.map((repo) => (
                    <li
                      key={repo.id}
                      className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 rounded-xl border border-glass-border bg-glass px-3 py-2"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm">{repo.name}</p>
                        <p className="truncate text-[10px] text-muted-foreground/70">
                          {repo.enabled ? "Watching" : "Paused"}
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        <Switch
                          checked={repo.enabled}
                          onCheckedChange={(checked) =>
                            updateGithubRepo.mutate({ id: repo.id, patch: { enabled: checked } })
                          }
                          aria-label={repo.enabled ? "Pause repository" : "Watch repository"}
                        />
                        <Button
                          size="icon"
                          variant="ghost"
                          aria-label="Remove repository"
                          onClick={() => removeGithubRepo.mutate(repo.id)}
                        >
                          <Trash2 className="size-3.5" />
                        </Button>
                      </div>
                    </li>
                  ))}
                </ul>
                <div className="flex flex-col gap-2 sm:flex-row">
                  <Input
                    placeholder="repository-name"
                    value={repoName}
                    onChange={(e) => setRepoName(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") addGithubRepo();
                    }}
                    disabled={githubRepos.length >= 4 || createGithubRepo.isPending}
                  />
                  <Button
                    onClick={addGithubRepo}
                    disabled={!repoName.trim() || githubRepos.length >= 4 || createGithubRepo.isPending}
                  >
                    Add
                  </Button>
                </div>
              </>
            ) : (
              <p className="text-[11px] text-muted-foreground">
                Requires local server. Enable &quot;Use local server&quot; above.
              </p>
            )}
          </section>

          <section className="space-y-3">
            <Label className="text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
              Calendar
            </Label>
            {localIntegrations ? (
              calendarConnected ? (
                <>
                  <p className="text-sm text-foreground/90">Google Calendar</p>
                  <p className="text-[11px] text-muted-foreground">Connected</p>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => disconnectCalendar.mutate()}
                    disabled={disconnectCalendar.isPending}
                  >
                    Disconnect
                  </Button>
                </>
              ) : (
                <>
                  <p className="text-[11px] text-muted-foreground">
                    Connect your Google Calendar
                  </p>
                  <Button type="button" onClick={() => connectGoogleCalendar()}>
                    Connect Google Calendar
                  </Button>
                </>
              )
            ) : (
              <p className="text-[11px] text-muted-foreground">
                Requires local server. Enable &quot;Use local server&quot; above.
              </p>
            )}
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
                onClick={() => setActiveWallpaper.mutate(null)}
                disabled={setActiveWallpaper.isPending}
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
                void handleWallpaperUpload(e.target.files?.[0]);
                e.target.value = "";
              }}
            />
            <p className="text-[11px] text-muted-foreground">
              {settings.activeWallpaperId
                ? "Using a custom uploaded wallpaper."
                : `Using built-in wallpaper (${defaultWallpaperPath}).`}{" "}
              Uploads up to 5 MB are stored on the server and sync across browsers.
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
                void handleAvatarUpload(e.target.files?.[0]);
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
