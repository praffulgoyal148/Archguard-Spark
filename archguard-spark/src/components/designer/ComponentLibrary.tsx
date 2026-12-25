import { ArrowDown, ArrowRight, ChevronLeft, ChevronRight, Layers, Search } from "lucide-react";
import { useMemo, useState } from "react";
import { BOUNDARY_KINDS, CLOUDS, getBoundaryLabel, type CloudId, type ServiceDef } from "@/lib/catalog";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

export interface LibraryPayload {
  kind: "service" | "boundary";
  id: string;
  label: string;
}

interface Props {
  cloud: CloudId;
  collapsed: boolean;
  onToggle: () => void;
  /** Click-to-add: places the component on the canvas at a free position. */
  onAdd: (payload: LibraryPayload) => void;
}

export function ComponentLibrary({ cloud, collapsed, onToggle, onAdd }: Props) {
  const [query, setQuery] = useState("");
  const [expandedCats, setExpandedCats] = useState<Record<string, boolean>>({});
  const def = CLOUDS[cloud];

  const categories = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return def.categories;
    return def.categories
      .map((c) => ({ ...c, services: c.services.filter((s) => s.name.toLowerCase().includes(q)) }))
      .filter((c) => c.services.length > 0);
  }, [def, query]);

  return (
    <aside
      className={cn(
        "designer-component-library relative flex shrink-0 flex-col overflow-hidden border-r border-border bg-surface transition-[width] duration-300 ease-out",
        collapsed ? "w-9" : "w-[var(--designer-library-width)]",
      )}
    >
      <button
        onClick={onToggle}
        aria-label="Expand component library"
        className={cn(
          "absolute inset-0 z-10 flex flex-col items-center gap-3 bg-surface py-3 text-muted-foreground transition-opacity duration-200 hover:text-foreground",
          collapsed ? "opacity-100" : "pointer-events-none opacity-0",
        )}
      >
        <ChevronRight className="size-4" />
        <span className="text-[11px] font-medium [writing-mode:vertical-rl]">Components</span>
      </button>

      <div
        className={cn(
          "flex h-full w-full min-w-0 flex-col transition-opacity duration-200",
          collapsed ? "pointer-events-none opacity-0" : "opacity-100",
        )}
      >
        <div className="flex items-center justify-between gap-2 border-b border-border px-3 py-2.5">
          <span className="text-[13px] font-semibold">Component Library</span>
          <button
            onClick={onToggle}
            aria-label="Collapse component library"
            className="rounded-md p-1 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
          >
            <ChevronLeft className="size-4" />
          </button>
        </div>

        <div className="border-b border-border p-2.5">
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={`Search ${def.short} services...`}
              className="h-8 pl-8 text-xs"
            />
          </div>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-2.5 pb-2">
          <Section title="Boundaries" icon>
            <div className="grid gap-1">
              {BOUNDARY_KINDS.map((b) => {
                const Icon = b.icon;
                const label = getBoundaryLabel(b.id, cloud);
                return (
                  <button
                    key={b.id}
                    type="button"
                    title={`Click to add ${label}`}
                    onClick={() => onAdd({ kind: "boundary", id: b.id, label })}
                    draggable
                    onDragStart={(e) => {
                      e.dataTransfer.setData(
                        "application/archguard",
                        JSON.stringify({ kind: "boundary", id: b.id, label }),
                      );
                      e.dataTransfer.effectAllowed = "move";
                    }}
                    className="designer-library-boundary group flex w-full cursor-grab items-center justify-between gap-2 rounded-md border border-dashed border-border px-2 py-1.5 text-left text-xs text-muted-foreground transition-colors hover:border-primary/50 hover:text-foreground active:cursor-grabbing"
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      <span className="size-2.5 shrink-0 rounded-sm" style={{ backgroundColor: b.color }} />
                      <span className="truncate">{label}</span>
                    </div>
                    <Icon 
                      className="size-3.5 shrink-0 opacity-60 transition-opacity group-hover:opacity-100" 
                      style={{ color: b.color }}
                    />
                  </button>
                );
              })}
            </div>
          </Section>

          {categories.map((cat) => {
            const isExpanded = !!expandedCats[cat.name];
            const preview = cat.services.slice(0, 8);
            const hasMore = cat.services.length > preview.length;
            const shown = isExpanded ? cat.services : preview;
            return (
              <Section key={cat.name} title={cat.name} count={cat.services.length}>
                <div className="grid gap-1">
                  {shown.map((svc) => (
                    <ServiceCard key={svc.id} svc={svc} cloud={cloud} onAdd={onAdd} />
                  ))}
                </div>
                {hasMore ? (
                  <div className="mt-2 px-1">
                    <button
                      className="text-xs text-primary hover:underline"
                      onClick={() => setExpandedCats((s) => ({ ...s, [cat.name]: !isExpanded }))}
                    >
                      {isExpanded
                        ? "Show fewer services"
                        : `More services (${cat.services.length - preview.length})`}
                    </button>
                  </div>
                ) : null}
              </Section>
            );
          })}

          {categories.length === 0 ? (
            <p className="px-1 py-6 text-center text-xs text-muted-foreground">
              No services match.
            </p>
          ) : null}
        </div>
      </div>
    </aside>
  );
}

function Section({
  title,
  children,
  icon,
  count,
}: {
  title: string;
  children: React.ReactNode;
  icon?: boolean;
  count?: number;
}) {
  return (
    <div className="pt-3">
      <div className="mb-1.5 flex items-center gap-1.5 px-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
        {icon ? <Layers className="size-3" /> : null}
        <span className="min-w-0 flex-1">{title}</span>
        {count !== undefined ? (
          <span className="rounded-full bg-muted px-1.5 py-0.5 text-[9px] tabular-nums text-muted-foreground">
            {count}
          </span>
        ) : null}
      </div>
      {children}
    </div>
  );
}

function ServiceCard({
  svc,
  cloud,
  onAdd,
}: {
  svc: ServiceDef;
  cloud: CloudId;
  onAdd: (payload: LibraryPayload) => void;
}) {
  const Icon = svc.icon;
  const color = cloud === "aws" ? "var(--aws)" : cloud === "azure" ? "var(--azure)" : "var(--gcp)";
  return (
    <button
      type="button"
      title={`Click to add ${svc.name}`}
      onClick={() => onAdd({ kind: "service", id: svc.id, label: svc.name })}
      draggable
      onDragStart={(e) => {
        e.dataTransfer.setData(
          "application/archguard",
          JSON.stringify({ kind: "service", id: svc.id, label: svc.name }),
        );
        e.dataTransfer.effectAllowed = "move";
      }}
      className={cn(
        "designer-library-service-card flex w-full cursor-grab items-center gap-2 rounded-md border border-border bg-card px-2 py-1.5 text-left text-xs transition-colors hover:border-primary/60 active:cursor-grabbing",
      )}
    >
      <span
        className="flex size-5 shrink-0 items-center justify-center rounded"
        style={{ backgroundColor: `color-mix(in oklab, ${color} 18%, transparent)`, color }}
      >
        {svc.iconUrl ? (
          <img src={svc.iconUrl} alt={svc.name} className="size-3 object-contain" />
        ) : (
          <Icon className="size-3" />
        )}
      </span>
      <span className="designer-service-name min-w-0 flex-1 whitespace-normal break-words leading-tight">{svc.name}</span>
    </button>
  );
}
