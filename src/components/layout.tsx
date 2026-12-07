import { NavLink, Outlet, useLocation, useNavigate } from "react-router";
import {
  BookOpenIcon,
  BotIcon,
  ChartColumnIcon,
  ClockAlertIcon,
  FastForwardIcon,
  GitPullRequestArrowIcon,
  HeadsetIcon,
  InboxIcon,
  LibraryIcon,
  RotateCcwIcon,
  UserIcon,
  WorkflowIcon,
} from "lucide-react";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarTrigger,
} from "@/components/ui/sidebar";
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue } from "@/components/ui/select";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { api, useAktion, useMeta, useSla } from "@/lib/api";
import { useRolle } from "@/lib/rolle";
import { DEMO_ANWENDER, ROLLEN, type Rolle } from "@shared/config";
import { cn } from "@/lib/utils";
import { Tour, TourKnopf } from "@/components/tour";

export const STARTSEITE: Record<Rolle, string> = {
  anwender: "/portal",
  first: "/desk",
  second: "/desk",
  third: "/desk",
  teamleitung: "/sla",
  service_management: "/berichte",
  controlling: "/aenderungen",
  architektur: "/aenderungen",
  cab: "/aenderungen",
};

const SUPPORT: Rolle[] = ["first", "second", "third"];
const NAV: { gruppe: string; items: { to: string; label: string; icon: typeof InboxIcon; badge?: boolean; rollen?: Rolle[] }[] }[] = [
  { gruppe: "Arbeit", items: [
    { to: "/desk", label: "Tickets", icon: InboxIcon, rollen: [...SUPPORT, "teamleitung", "service_management"] },
    { to: "/aenderungen", label: "Änderungen (CAB)", icon: GitPullRequestArrowIcon, rollen: ["second", "third", "controlling", "architektur", "cab", "teamleitung", "service_management"] },
    { to: "/wissen", label: "Wissensdatenbank", icon: LibraryIcon, rollen: [...SUPPORT, "service_management"] },
  ] },
  { gruppe: "Steuerung", items: [
    { to: "/sla", label: "SLA-Monitor", icon: ClockAlertIcon, badge: true, rollen: [...SUPPORT, "teamleitung", "service_management"] },
    { to: "/berichte", label: "SLA-Report & KPIs", icon: ChartColumnIcon, rollen: ["teamleitung", "service_management", "controlling"] },
    { to: "/ki", label: "KI-Qualität", icon: BotIcon, rollen: ["first", "teamleitung", "service_management"] },
  ] },
  { gruppe: "Nachschlagen", items: [
    { to: "/prozesse", label: "Prozesse (EPK)", icon: WorkflowIcon },
    { to: "/glossar", label: "Glossar", icon: BookOpenIcon },
  ] },
];

function RollenWahl() {
  const { rolle, person, setRolle, setPerson } = useRolle();
  const navigate = useNavigate();
  const gruppen = [...new Set(Object.values(ROLLEN).map((r) => r.gruppe))];
  return (
    <div className="space-y-2">
      <div className="px-1 text-xs font-medium text-sidebar-foreground/70">Angemeldet als (Demo)</div>
      <Select
        value={rolle}
        onValueChange={(v) => {
          setRolle(v as Rolle);
          navigate(STARTSEITE[v as Rolle]);
        }}
      >
        <SelectTrigger className="w-full bg-background" data-tour="rolle">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {gruppen.map((g) => (
            <SelectGroup key={g}>
              <SelectLabel>{g}</SelectLabel>
              {Object.entries(ROLLEN)
                .filter(([, r]) => r.gruppe === g)
                .map(([k, r]) => (
                  <SelectItem key={k} value={k}>
                    {r.label}
                  </SelectItem>
                ))}
            </SelectGroup>
          ))}
        </SelectContent>
      </Select>
      {rolle === "anwender" && (
        <Select value={person} onValueChange={setPerson}>
          <SelectTrigger className="w-full bg-background" data-tour="person">
            <UserIcon className="size-4" />
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {DEMO_ANWENDER.map((p) => (
              <SelectItem key={p.name} value={p.name}>
                {p.name} · {p.abteilung}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      )}
    </div>
  );
}

function DemoUhr() {
  const { data: meta } = useMeta();
  const vorspulen = useAktion((minuten: number) => api("/demo/uhr", { body: { minuten } }));
  const zuruecksetzen = useAktion(() => api("/demo/uhr", { body: { reset: true } }), "Uhr auf Echtzeit zurückgesetzt");
  const demoReset = useAktion(() => api("/demo/reset", { body: {} }), "Demo-Daten neu erzeugt");
  if (!meta) return null;
  const d = new Date(meta.jetzt);
  return (
    <div className="flex items-center gap-2">
      <div className="hidden text-right text-xs leading-tight sm:block">
        <div className="font-medium tabular-nums">
          {d.toLocaleDateString("de-DE", { weekday: "short", day: "2-digit", month: "2-digit" })} · {d.toLocaleTimeString("de-DE", { hour: "2-digit", minute: "2-digit" })}
          {meta.offsetMs > 0 && <span className="ml-1 text-amber-600">(vorgespult)</span>}
        </div>
        <div className={cn("text-muted-foreground", !meta.inServicezeit && "text-amber-600")}>
          {meta.inServicezeit ? "Servicezeit · SLA-Uhren laufen" : "außerhalb der Servicezeit · Uhren stehen"}
        </div>
      </div>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="outline" size="sm" data-tour="uhr">
            <FastForwardIcon /> Demo-Uhr
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-60">
          <DropdownMenuLabel>Zeit vorspulen (SLA live zeigen)</DropdownMenuLabel>
          {[
            [15, "+ 15 Minuten"],
            [60, "+ 1 Stunde"],
            [180, "+ 3 Stunden"],
            [24 * 60, "+ 1 Tag"],
          ].map(([m, l]) => (
            <DropdownMenuItem key={m} data-tour={`uhr-${m === 60 ? "1h" : m}`} onSelect={() => vorspulen.mutate(Number(m))}>
              {l}
            </DropdownMenuItem>
          ))}
          <DropdownMenuSeparator />
          <DropdownMenuItem onSelect={() => zuruecksetzen.mutate()} disabled={meta.offsetMs === 0}>
            <RotateCcwIcon /> Zurück auf Echtzeit
          </DropdownMenuItem>
          <DropdownMenuItem
            variant="destructive"
            onSelect={() => {
              if (confirm("Alle Daten löschen und Demo-Daten neu erzeugen?")) demoReset.mutate();
            }}
          >
            <RotateCcwIcon /> Demo-Daten zurücksetzen
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}

export function Layout() {
  const { rolle } = useRolle();
  const { data: meta } = useMeta();
  const { data: sla } = useSla();
  const warnungen = sla?.offen.filter((t) => t.warnedAt && !t.massnahme).length ?? 0;
  const anwender = rolle === "anwender";

  return (
    <SidebarProvider>
      <Sidebar>
        <SidebarHeader className="px-4 py-4">
          <div className="flex items-center gap-2">
            <div className="flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
              <HeadsetIcon className="size-4" />
            </div>
            <div className="leading-tight">
              <div className="text-sm font-semibold">Service Desk</div>
              <div className="text-xs text-muted-foreground">Support · SLA · EPK · KI</div>
            </div>
          </div>
        </SidebarHeader>
        <SidebarContent>
          {anwender ? (
            <SidebarGroup>
              <SidebarGroupLabel>Self-Service</SidebarGroupLabel>
              <SidebarGroupContent>
                <SidebarMenu>
                  <NavEintrag to="/portal" label="Mein Portal" icon={UserIcon} />
                  <NavEintrag to="/glossar" label="Glossar" icon={BookOpenIcon} />
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
          ) : (
            NAV.map((g) => ({ ...g, items: g.items.filter((i) => !i.rollen || i.rollen.includes(rolle)) }))
              .filter((g) => g.items.length)
              .map((g) => (
              <SidebarGroup key={g.gruppe}>
                <SidebarGroupLabel>{g.gruppe}</SidebarGroupLabel>
                <SidebarGroupContent>
                  <SidebarMenu>
                    {g.items.map((i) => (
                      <NavEintrag key={i.to} to={i.to} label={i.label} icon={i.icon} badge={i.badge && warnungen ? warnungen : undefined} />
                    ))}
                  </SidebarMenu>
                </SidebarGroupContent>
              </SidebarGroup>
            ))
          )}
        </SidebarContent>
        <SidebarFooter className="p-3">
          <RollenWahl />
          {meta && (
            <div className="px-1 pt-1 text-[11px] text-muted-foreground">
              KI: {meta.kiAktiv ? meta.modell : "aus (kein API-Key)"} · {meta.einstellungen.pilotmodus ? "Pilotmodus" : "Automatik aktiv"}
            </div>
          )}
        </SidebarFooter>
      </Sidebar>
      <SidebarInset>
        <header className="sticky top-0 z-10 flex h-14 items-center gap-2 border-b bg-background/80 px-4 backdrop-blur">
          <SidebarTrigger />
          <Separator orientation="vertical" className="mr-2 !h-4" />
          <Badge variant="secondary">{ROLLEN[rolle].label}</Badge>
          <div className="ml-auto flex items-center gap-2">
            <TourKnopf />
            <DemoUhr />
          </div>
        </header>
        <main className="mx-auto w-full max-w-7xl flex-1 p-4 pb-80 md:p-6 md:pb-80">
          <Outlet />
        </main>
        <Tour />
      </SidebarInset>
    </SidebarProvider>
  );
}

function NavEintrag({ to, label, icon: Icon, badge }: { to: string; label: string; icon: typeof InboxIcon; badge?: number }) {
  const { pathname } = useLocation();
  return (
    <SidebarMenuItem>
      <SidebarMenuButton asChild isActive={pathname.startsWith(to)}>
        <NavLink to={to} data-tour={`nav-${to}`}>
          <Icon />
          <span>{label}</span>
        </NavLink>
      </SidebarMenuButton>
      {badge ? <SidebarMenuBadge className="bg-amber-500 text-white">{badge}</SidebarMenuBadge> : null}
    </SidebarMenuItem>
  );
}
