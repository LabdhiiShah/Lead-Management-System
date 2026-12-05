"use client";

import { useSyncExternalStore } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Funnel,
  FunnelChart,
  LabelList,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

export interface StatusChartDatum {
  name: string;
  value: number;
  color: string;
}

export interface SourceChartDatum {
  source: string;
  count: number;
}

export interface FunnelChartDatum {
  stage: string;
  count: number;
  fill: string;
}

const emptySubscribe = () => () => {};

function useIsMounted() {
  return useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );
}

const TOOLTIP_STYLE = {
  backgroundColor: "#FAF6F0",
  borderColor: "#DFCEBA",
  borderRadius: "8px",
  fontSize: "12px",
  color: "#3A1010",
};

/**
 * Admin-only full-width Sales Funnel Chart (New -> Contacted -> Follow-up -> Converted).
 */
export function SalesFunnelChart({ data }: { data: FunnelChartDatum[] }) {
  const isMounted = useIsMounted();
  const nonZeroFunnel = data.filter((item) => item.count > 0);
  const totalFunnelCount = nonZeroFunnel.reduce(
    (sum, item) => sum + item.count,
    0
  );

  return (
    <div className="rounded-xl bg-white border border-stone-200 hover:shadow-lg transition-all duration-200 overflow-hidden">
      <div className="px-6 py-4 border-b border-stone-200 bg-[#FAF6F0]/60">
        <h2 className="font-serif text-lg font-semibold text-espresso">
          Sales Funnel
        </h2>
      </div>

      <div className="p-6">
        {totalFunnelCount === 0 ? (
          <div className="h-64 flex flex-col items-center justify-center text-center">
            <p className="text-sm font-medium text-espresso">
              No funnel data available yet
            </p>
            <p className="mt-1 text-xs text-coffee">
              Active pipeline stages will appear here once leads are added.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 items-center gap-8">
            <div className="lg:col-span-7 h-72">
              {isMounted ? (
                <ResponsiveContainer width="100%" height="100%">
                  <FunnelChart margin={{ top: 8, right: 80, bottom: 8, left: 8 }}>
                    <Tooltip contentStyle={TOOLTIP_STYLE} />
                    <Funnel
                      dataKey="count"
                      nameKey="stage"
                      data={nonZeroFunnel}
                      isAnimationActive
                    >
                      <LabelList
                        position="right"
                        fill="#3A1010"
                        stroke="none"
                        dataKey="stage"
                        fontSize={12}
                      />
                      <LabelList
                        position="center"
                        fill="#FAF6F0"
                        stroke="none"
                        dataKey="count"
                        fontSize={13}
                        fontWeight={600}
                      />
                    </Funnel>
                  </FunnelChart>
                </ResponsiveContainer>
              ) : (
                <div className="h-full w-full rounded-lg bg-[#FAF6F0]/60 animate-pulse" />
              )}
            </div>

            <div className="lg:col-span-5 space-y-3">
              {data.map((stage) => {
                const pct =
                  totalFunnelCount > 0
                    ? Math.round((stage.count / totalFunnelCount) * 100)
                    : 0;
                return (
                  <div
                    key={stage.stage}
                    className="flex items-center justify-between rounded-lg border border-stone-200/80 bg-[#FAF9F6] px-4 py-2.5 text-sm"
                  >
                    <div className="flex items-center gap-2.5">
                      <span
                        className="h-3 w-3 rounded-full shrink-0"
                        style={{ backgroundColor: stage.fill }}
                      />
                      <span className="font-medium text-espresso">
                        {stage.stage}
                      </span>
                    </div>
                    <span className="text-xs font-semibold text-coffee tabular-nums">
                      {stage.count} ({pct}%)
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

/**
 * Employee Doughnut Chart showing Leads by Status.
 */
export function LeadsByStatusChart({ data }: { data: StatusChartDatum[] }) {
  const isMounted = useIsMounted();
  const nonZeroStatus = data.filter((item) => item.value > 0);
  const totalStatusCount = nonZeroStatus.reduce(
    (sum, item) => sum + item.value,
    0
  );

  return (
    <div className="rounded-xl bg-white border border-stone-200 hover:shadow-lg transition-all duration-200 overflow-hidden flex flex-col">
      <div className="px-6 py-4 border-b border-stone-200 bg-[#FAF6F0]/60">
        <h2 className="font-serif text-lg font-semibold text-espresso">
          Leads by Status
        </h2>
        <p className="text-xs text-coffee">
          Your pipeline distribution across lifecycle stages
        </p>
      </div>

      <div className="p-6 flex-1 flex flex-col justify-center">
        {totalStatusCount === 0 ? (
          <div className="h-64 flex flex-col items-center justify-center text-center">
            <p className="text-sm font-medium text-espresso">
              No status data available yet
            </p>
            <p className="mt-1 text-xs text-coffee">
              Add leads in the Leads workspace to visualize stage distribution.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-12 items-center gap-4">
            <div className="sm:col-span-7 h-64">
              {isMounted ? (
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={nonZeroStatus}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={58}
                      outerRadius={88}
                      paddingAngle={3}
                      stroke="#FFFFFF"
                      strokeWidth={2}
                    >
                      {nonZeroStatus.map((entry) => (
                        <Cell key={entry.name} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip contentStyle={TOOLTIP_STYLE} />
                  </PieChart>
                </ResponsiveContainer>
              ) : (
                <div className="h-full w-full rounded-lg bg-[#FAF6F0]/60 animate-pulse" />
              )}
            </div>

            <div className="sm:col-span-5 space-y-2.5">
              {data.map((item) => {
                const pct =
                  totalStatusCount > 0
                    ? Math.round((item.value / totalStatusCount) * 100)
                    : 0;
                return (
                  <div
                    key={item.name}
                    className="flex items-center justify-between text-xs"
                  >
                    <div className="flex items-center gap-2">
                      <span
                        className="h-2.5 w-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: item.color }}
                      />
                      <span className="font-medium text-espresso">
                        {item.name}
                      </span>
                    </div>
                    <span className="text-coffee tabular-nums">
                      {item.value} ({pct}%)
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

/**
 * Employee Bar Chart showing Leads by Source.
 */
export function LeadsBySourceChart({ data }: { data: SourceChartDatum[] }) {
  const isMounted = useIsMounted();

  return (
    <div className="rounded-xl bg-white border border-stone-200 hover:shadow-lg transition-all duration-200 overflow-hidden flex flex-col">
      <div className="px-6 py-4 border-b border-stone-200 bg-[#FAF6F0]/60">
        <h2 className="font-serif text-lg font-semibold text-espresso">
          Leads by Source
        </h2>
        <p className="text-xs text-coffee">
          Acquisition channels for your assigned leads
        </p>
      </div>

      <div className="p-6 flex-1 flex flex-col justify-center">
        {data.length === 0 ? (
          <div className="h-64 flex flex-col items-center justify-center text-center">
            <p className="text-sm font-medium text-espresso">
              No source data available yet
            </p>
            <p className="mt-1 text-xs text-coffee">
              Lead sources will appear here once leads are recorded.
            </p>
          </div>
        ) : (
          <div className="h-64">
            {isMounted ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={data}
                  margin={{ top: 10, right: 12, left: -16, bottom: 4 }}
                >
                  <CartesianGrid
                    strokeDasharray="3 3"
                    vertical={false}
                    stroke="#E7DFD5"
                  />
                  <XAxis
                    dataKey="source"
                    tick={{ fill: "#895737", fontSize: 11 }}
                    axisLine={{ stroke: "#DFCEBA" }}
                    tickLine={false}
                  />
                  <YAxis
                    allowDecimals={false}
                    tick={{ fill: "#895737", fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    cursor={{ fill: "#F3E9DC", opacity: 0.5 }}
                    contentStyle={TOOLTIP_STYLE}
                  />
                  <Bar
                    dataKey="count"
                    name="Leads"
                    fill="#5E3023"
                    radius={[6, 6, 0, 0]}
                    maxBarSize={42}
                  />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full w-full rounded-lg bg-[#FAF6F0]/60 animate-pulse" />
            )}
          </div>
        )}
      </div>
    </div>
  );
}
