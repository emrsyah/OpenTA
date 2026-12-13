import type { PositionData } from "@/lib/research/browse/types";
import { formatMetric } from "@/lib/research/report/build";
import { PositionStrip, YearColumns } from "./charts";

const fmt = (n: number) => n.toLocaleString("id-ID");

/**
 * "Posisi di topik": where this thesis's result sits among theses whose closest topic is
 * the same (dot plot), or, when too few report a comparable metric, how busy the topic
 * is per year. Topic names are OpenAlex labels (English in the data).
 */
export function PositionBody({
  position,
  compact = false,
}: {
  position: PositionData;
  compact?: boolean;
}) {
  const m = position.metric;
  return (
    <div className="flex flex-col gap-3">
      <p className="text-meta text-ink-11">
        Topik terdekat{" "}
        <span className="font-medium text-ink-12">{position.topic.name}</span>,
        dengan {fmt(position.topicCount)} TA di katalog.
      </p>
      {m ? (
        <>
          <PositionStrip position={m} />
          <p className="text-meta text-pretty text-ink-11">
            {m.label} TA ini{" "}
            <span className="font-medium text-ink-12 tabular-nums">
              {formatMetric(m.self, m.unit)}
            </span>
            , median {m.values.length} TA yang melaporkannya{" "}
            <span className="font-medium text-ink-12 tabular-nums">
              {formatMetric(m.median, m.unit)}
            </span>
            .{" "}
            {m.below > 0
              ? `Lebih tinggi dari ${m.below} TA.`
              : "Belum ada yang lebih rendah."}
          </p>
        </>
      ) : (
        !compact && (
          <p className="text-tag text-ink-10">
            Belum cukup TA di topik ini yang melaporkan angka hasil yang sama
            untuk dibandingkan.
          </p>
        )
      )}
      {(!m || !compact) && position.years.length > 1 && (
        <div className="flex flex-col gap-1.5">
          <p className="text-tag text-ink-10">TA per tahun di topik ini</p>
          <YearColumns years={position.years} height={36} />
        </div>
      )}
    </div>
  );
}
