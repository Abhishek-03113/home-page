import { useRef, useState } from "react";
import { ArrowDown, ArrowUp, Eye, Trash2 } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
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
import { exportBackup, importBackup } from "@/lib/backup";
import { useFavoriteMutations, useFavorites, type FavoriteCategory } from "@/queries/favorites";
import {
  MAX_REPOSITORIES,
  useGithubRepositories,
  useGithubRepositoryMutations,
} from "@/queries/github-repositories";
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
  const { data: favorites = [] } = useFavorites();
  const { create, update, remove, reorder } = useFavoriteMutations();
  const { data: githubRepos = [] } = useGithubRepositories();
  const {
    create: createGithubRepo,
    update: updateGithubRepo,
    remove: removeGithubRepo,
  } = useGithubRepositoryMutations();
  const { upload: uploadWallpaper, reset: resetWallpaper } = useWallpaperMutations();

  const visible = visibleFavorites(favorites);
  const hidden = hiddenFavorites(favorites);
  const [title, setTitle] = useState("");
  const [url, setUrl] = useState("");
  const [category, setCategory] = useState<FavoriteCategory>("productivity");
  const [repoName, setRepoName] = useState("");
  const [imageError, setImageError] = useState<string | null>(null);
  const wallpaperInputRef = useRef<HTMLInputElement>(null);
  const backupInputRef = useRef<HTMLInputElement>(null);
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

  const handleImport = async (file: File | undefined) => {
    if (!file) return;
    try {
      const count = await importBackup(file);
      await queryClient.invalidateQueries();
      toast.success(`Imported ${count} favourites`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not import that file.");
    }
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

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="w-full overflow-y-auto border-glass-border bg-background/80 backdrop-blur-2xl sm:max-w-md">
        <SheetHeader>
          <SheetTitle>Workspace settings</SheetTitle>
          <SheetDescription>Everything here is saved in this browser only.</SheetDescription>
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
                <Input
                  placeholder="Name (optional)"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                />
                <Input
                  placeholder="example.com"
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                />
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
            <p className="text-[11px] text-muted-foreground">
              Up to {MAX_REPOSITORIES} public repositories, read straight from GitHub.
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
                placeholder="owner/repository"
                value={repoName}
                onChange={(e) => setRepoName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") addGithubRepo();
                }}
                disabled={githubRepos.length >= MAX_REPOSITORIES || createGithubRepo.isPending}
              />
              <Button
                onClick={addGithubRepo}
                disabled={
                  !repoName.trim() ||
                  githubRepos.length >= MAX_REPOSITORIES ||
                  createGithubRepo.isPending
                }
              >
                Add
              </Button>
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
              <Button
                type="button"
                variant="secondary"
                onClick={() => wallpaperInputRef.current?.click()}
              >
                Upload image
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={() => resetWallpaper.mutate()}
                disabled={resetWallpaper.isPending}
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
              Uploads up to 5 MB are stored in this browser.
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
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => avatarInputRef.current?.click()}
                >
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

          <section className="space-y-3">
            <Label className="text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
              Backup
            </Label>
            <div className="flex flex-wrap gap-2">
              <Button type="button" variant="secondary" onClick={exportBackup}>
                Export
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={() => backupInputRef.current?.click()}
              >
                Import
              </Button>
            </div>
            <input
              ref={backupInputRef}
              type="file"
              accept="application/json,.json"
              aria-label="Backup file"
              className="hidden"
              onChange={(e) => {
                void handleImport(e.target.files?.[0]);
                e.target.value = "";
              }}
            />
            <p className="text-[11px] text-muted-foreground">
              Covers favourites and the GitHub watchlist. Importing replaces both.
            </p>
          </section>
        </div>
      </SheetContent>
    </Sheet>
  );
}
