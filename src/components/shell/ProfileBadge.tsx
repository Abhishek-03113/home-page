import { useSettings } from "@/state/settings";

/** Small pluggable identity slot — swap for auth/presence later. */
export function ProfileBadge() {
  const { profileName, profileAvatarUrl } = useSettings();
  const initials = profileName.trim().slice(0, 2).toUpperCase() || "AP";

  return (
    <div
      title={profileName}
      className="grid size-9 shrink-0 place-items-center overflow-hidden rounded-full border border-glass-border bg-glass"
    >
      {profileAvatarUrl ? (
        <img
          src={profileAvatarUrl}
          alt={profileName}
          width={36}
          height={36}
          loading="lazy"
          className="size-full object-cover"
        />
      ) : (
        <span className="text-[10px] font-bold tracking-tight text-muted-foreground">
          {initials}
        </span>
      )}
    </div>
  );
}