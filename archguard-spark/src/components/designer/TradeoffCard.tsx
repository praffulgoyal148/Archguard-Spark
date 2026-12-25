import { GitBranch, Lightbulb, ThumbsDown, ThumbsUp, X } from "lucide-react";
import type { ServiceDef } from "@/lib/catalog";
import { getServiceDecisionMetadata } from "@/lib/serviceMetadata";

interface Props {
  svc: ServiceDef;
  onClose: () => void;
}

export function TradeoffCard({ svc, onClose }: Props) {
  const info = getServiceDecisionMetadata(svc);
  const Icon = svc.icon;

  return (
    <div className="absolute right-2 top-14 z-40 w-80 text-[#111]">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <span className="flex size-8 shrink-0 items-center justify-center text-primary"><Icon className="size-4" /></span>
          <div><div className="text-sm font-semibold text-black">{svc.name}</div><p className="mt-1 text-[10px] leading-[1.5] text-[#111]">{svc.category} · Decision Card</p></div>
        </div>
        <button onClick={onClose} aria-label="Close decision card" className="p-1 text-[#111] transition-colors hover:text-black"><X className="size-3.5" /></button>
      </div>

      <div className="mt-3 max-h-[70vh] space-y-3.5 overflow-y-auto">
        <p className="text-[11px] leading-[1.5] text-[#111]">{info.description}</p>
        <section><Heading icon={<Lightbulb className="size-3" />} text="Why use it?" /><p className="text-[12px] leading-[1.5] text-[#111]">{info.whyUse}</p></section>
        <DecisionList title="Good for" icon={<ThumbsUp className="size-3" />} items={info.goodFor} />
        <DecisionList title="Not ideal for" icon={<ThumbsDown className="size-3" />} items={info.notIdealFor} />
        <section><Heading icon={<GitBranch className="size-3" />} text="Alternatives" /><p className="text-[11px] leading-[1.5] text-[#111]">{info.alternatives.join(", ")}</p></section>
        <DecisionList title="⚖ Trade-offs" items={info.tradeOffs} />
      </div>
    </div>
  );
}

function Heading({ icon, text }: { icon: React.ReactNode; text: string }) {
  return <div className="mb-1.5 flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-black">{icon}{text}</div>;
}

function DecisionList({ title, icon, items }: { title: string; icon?: React.ReactNode; items: string[] }) {
  return <section><Heading icon={icon} text={title} /><div className="space-y-1.5">{items.map((item) => <p key={item} className="text-[11px] leading-[1.5] text-[#111]">{item}</p>)}</div></section>;
}
