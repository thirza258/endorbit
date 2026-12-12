import { useState } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  LabelList,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { BarChart3, Eye, Package, Wallet } from "lucide-react";
import { Link } from "react-router-dom";
import { useSellerAnalytics } from "../lib/queries";
import { compactNumber, money } from "../lib/format";
import { Spinner } from "../components/ui/Spinner";
import { SimulationPill } from "../components/ui/SimulationNotice";

const PERIODS = [
  ["daily", "30 days"],
  ["weekly", "12 weeks"],
  ["monthly", "12 months"],
];

const SALES_COLOR = "#ec5a1a";
const ORDERS_COLOR = "#2b3d39";
const STATUS_COLOR = "#0f766e";
const PRODUCT_COLOR = "#d94510";

function bucketLabel(value: string, period: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  if (period === "monthly") {
    return date.toLocaleDateString("en-GB", { month: "short", year: "2-digit" });
  }
  return date.toLocaleDateString("en-GB", { day: "2-digit", month: "short" });
}

function ChartTooltip({
  active,
  payload,
  label,
  formatter,
  period,
}: {
  active?: boolean;
  payload?: { value?: number | string; name?: string; color?: string }[];
  label?: string;
  formatter: (value: number) => string;
  period: string;
}) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-xl border border-ink-100 bg-white px-3 py-2 text-xs shadow-lift">
      <p className="font-bold text-ink-900">{label ? bucketLabel(String(label), period) : ""}</p>
      <p className="mt-1 flex items-center gap-1.5 text-ink-600">
        <span className="h-2 w-2 rounded-full" style={{ background: payload[0].color }} />
        {formatter(Number(payload[0].value ?? 0))}
      </p>
    </div>
  );
}

export default function SellerAnalyticsPage() {
  const [period, setPeriod] = useState("daily");
  const { data, isLoading } = useSellerAnalytics(period);

  const series = (data?.series ?? []).map((row) => ({
    ...row,
    label: bucketLabel(row.bucket, period),
  }));

  return (
    <div className="container-page py-6 sm:py-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="eyebrow">Seller studio</p>
          <h1 className="mt-1 font-display text-2xl font-extrabold tracking-tight sm:text-3xl">Analytics</h1>
          <p className="mt-1 max-w-2xl text-sm text-ink-500">
            Understand what the community views and buys. Every number is a simulated marketplace metric.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <SimulationPill />
          <div className="flex rounded-full border border-ink-200 bg-white p-1">
            {PERIODS.map(([value, label]) => (
              <button
                key={value}
                onClick={() => setPeriod(value)}
                className={`rounded-full px-3 py-1.5 text-[11px] font-bold transition ${
                  period === value ? "bg-ink-900 text-white" : "text-ink-500 hover:bg-ink-50"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {isLoading || !data ? (
        <div className="mt-6 grid gap-3 lg:grid-cols-4">
          {[0, 1, 2, 3].map((index) => <div key={index} className="skeleton h-28" />)}
        </div>
      ) : (
        <>
          <div className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
            {[
              [Wallet, "Simulated sales", money(data.totals.sales), "text-brand-600 bg-brand-50"],
              [Package, "Orders", String(data.totals.orders), "text-ink-700 bg-ink-50"],
              [Eye, "Product views", compactNumber(data.totals.views), "text-teal-700 bg-teal-50"],
              [BarChart3, "Conversion", `${data.totals.views ? ((data.totals.orders / data.totals.views) * 100).toFixed(1) : "0.0"}%`, "text-amber-700 bg-amber-50"],
            ].map(([Icon, label, value, tone]) => {
              const IconComponent = Icon as typeof Wallet;
              return (
                <div key={label as string} className="card p-4">
                  <span className={`flex h-9 w-9 items-center justify-center rounded-full ${tone as string}`}>
                    <IconComponent className="h-4 w-4" />
                  </span>
                  <p className="mt-3 font-display text-xl font-extrabold leading-none text-ink-900">{value as string}</p>
                  <p className="mt-1 text-[10px] font-bold uppercase tracking-wide text-ink-400">{label as string}</p>
                </div>
              );
            })}
          </div>

          <div className="mt-4 grid gap-4 lg:grid-cols-2">
            <ChartCard
              title="Simulated sales over time"
              subtitle="Order value, excluding cancelled and refunded orders"
              empty={!series.length}
              table={
                <DataTable
                  columns={["Period", "Sales", "Orders"]}
                  rows={series.map((row) => [row.label, money(row.sales), String(row.orders)])}
                />
              }
            >
              <ResponsiveContainer width="100%" height={260}>
                <AreaChart data={series} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="salesFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor={SALES_COLOR} stopOpacity={0.22} />
                      <stop offset="100%" stopColor={SALES_COLOR} stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid vertical={false} stroke="#e5edeb" strokeDasharray="3 3" />
                  <XAxis dataKey="label" tick={{ fontSize: 10, fill: "#779a93" }} axisLine={false} tickLine={false} minTickGap={24} />
                  <YAxis tick={{ fontSize: 10, fill: "#779a93" }} axisLine={false} tickLine={false} width={56} tickFormatter={(value) => compactNumber(Number(value))} />
                  <Tooltip content={<ChartTooltip formatter={(value) => money(value)} period={period} />} cursor={{ stroke: "#cbdbd7", strokeDasharray: "4 4" }} />
                  <Area type="monotone" dataKey="sales" stroke={SALES_COLOR} strokeWidth={2} fill="url(#salesFill)" activeDot={{ r: 4, strokeWidth: 2, stroke: "#fff" }} />
                </AreaChart>
              </ResponsiveContainer>
            </ChartCard>

            <ChartCard
              title="Orders over time"
              subtitle="Number of seller orders placed in each period"
              empty={!series.length}
              table={
                <DataTable
                  columns={["Period", "Orders"]}
                  rows={series.map((row) => [row.label, String(row.orders)])}
                />
              }
            >
              <ResponsiveContainer width="100%" height={260}>
                <BarChart data={series} margin={{ top: 8, right: 8, left: 0, bottom: 0 }} barCategoryGap="30%">
                  <CartesianGrid vertical={false} stroke="#e5edeb" strokeDasharray="3 3" />
                  <XAxis dataKey="label" tick={{ fontSize: 10, fill: "#779a93" }} axisLine={false} tickLine={false} minTickGap={24} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 10, fill: "#779a93" }} axisLine={false} tickLine={false} width={30} />
                  <Tooltip content={<ChartTooltip formatter={(value) => `${value} order(s)`} period={period} />} cursor={{ fill: "#f3f7f6" }} />
                  <Bar dataKey="orders" fill={ORDERS_COLOR} radius={[4, 4, 0, 0]} maxBarSize={26} />
                </BarChart>
              </ResponsiveContainer>
            </ChartCard>

            <ChartCard
              title="Order status distribution"
              subtitle="Where your simulated orders currently sit"
              empty={!data.status_distribution.length}
              table={
                <DataTable
                  columns={["Status", "Orders"]}
                  rows={data.status_distribution.map((row) => [row.status.replace(/_/g, " "), String(row.count)])}
                />
              }
            >
              <ResponsiveContainer width="100%" height={260}>
                <BarChart data={data.status_distribution} layout="vertical" margin={{ top: 4, right: 32, left: 4, bottom: 4 }} barCategoryGap="24%">
                  <CartesianGrid horizontal={false} stroke="#e5edeb" strokeDasharray="3 3" />
                  <XAxis type="number" hide allowDecimals={false} />
                  <YAxis type="category" dataKey="status" width={104} tick={{ fontSize: 10, fill: "#5c7f78" }} axisLine={false} tickLine={false} tickFormatter={(value) => String(value).replace(/_/g, " ")} />
                  <Tooltip content={<ChartTooltip formatter={(value) => `${value} order(s)`} period={period} />} cursor={{ fill: "#f3f7f6" }} />
                  <Bar dataKey="count" fill={STATUS_COLOR} radius={[0, 4, 4, 0]} maxBarSize={18}>
                    <LabelList dataKey="count" position="right" style={{ fontSize: 10, fill: "#48655f", fontWeight: 600 }} />
                    {data.status_distribution.map((row) => (
                      <Cell key={row.status} fill={STATUS_COLOR} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </ChartCard>

            <ChartCard
              title="Top products by quantity"
              subtitle="Units sold through completed and active orders"
              empty={!data.top_products.length}
              table={
                <DataTable
                  columns={["Product", "Units", "Sales"]}
                  rows={data.top_products.map((row) => [row.name, String(row.quantity), money(row.sales)])}
                />
              }
            >
              <ResponsiveContainer width="100%" height={260}>
                <BarChart data={data.top_products} layout="vertical" margin={{ top: 4, right: 24, left: 4, bottom: 4 }} barCategoryGap="26%">
                  <CartesianGrid horizontal={false} stroke="#e5edeb" strokeDasharray="3 3" />
                  <XAxis type="number" hide allowDecimals={false} />
                  <YAxis type="category" dataKey="name" width={132} tick={{ fontSize: 9, fill: "#5c7f78" }} axisLine={false} tickLine={false} tickFormatter={(value) => (String(value).length > 20 ? `${String(value).slice(0, 19)}…` : String(value))} />
                  <Tooltip content={<ChartTooltip formatter={(value) => `${value} unit(s)`} period={period} />} cursor={{ fill: "#f3f7f6" }} />
                  <Bar dataKey="quantity" fill={PRODUCT_COLOR} radius={[0, 4, 4, 0]} maxBarSize={18}>
                    <LabelList dataKey="quantity" position="right" style={{ fontSize: 10, fill: "#48655f", fontWeight: 600 }} />
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </ChartCard>
          </div>

          <section className="card mt-4 p-5">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-base font-bold">Most viewed listings</h2>
                <p className="mt-0.5 text-[11px] text-ink-400">Views are counted at most once per visitor per hour.</p>
              </div>
              <Link to="/seller/products" className="text-[11px] font-bold text-brand-600">Manage listings</Link>
            </div>
            <div className="mt-3 overflow-x-auto">
              <table className="w-full min-w-[560px] text-left text-xs">
                <thead>
                  <tr className="border-b border-ink-100 text-[10px] uppercase tracking-wide text-ink-400">
                    <th className="py-2 font-bold">Product</th>
                    <th className="py-2 text-right font-bold">Views</th>
                    <th className="py-2 text-right font-bold">Simulated sales</th>
                    <th className="py-2 text-right font-bold">Stock</th>
                  </tr>
                </thead>
                <tbody>
                  {data.top_viewed.map((product) => (
                    <tr key={product.id} className="border-b border-ink-50 last:border-b-0">
                      <td className="py-2.5">
                        <Link to={`/products/${product.slug}`} className="font-semibold text-ink-800 hover:text-brand-600">{product.name}</Link>
                      </td>
                      <td className="py-2.5 text-right font-semibold text-ink-700">{product.views_count.toLocaleString("id-ID")}</td>
                      <td className="py-2.5 text-right text-ink-600">{product.sales_count}</td>
                      <td className={`py-2.5 text-right font-semibold ${product.stock === 0 ? "text-red-600" : "text-ink-600"}`}>{product.stock}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <p className="mt-4 text-center text-[10px] text-ink-400">
            Seller analytics are simulated. Charts use one series each; open “View data” for the exact values.
          </p>
        </>
      )}

      {isLoading ? <div className="mt-4 flex justify-center"><Spinner className="h-5 w-5 text-brand-500" /></div> : null}
    </div>
  );
}

function ChartCard({
  title,
  subtitle,
  children,
  table,
  empty,
}: {
  title: string;
  subtitle: string;
  children: React.ReactNode;
  table: React.ReactNode;
  empty: boolean;
}) {
  return (
    <section className="card p-4 sm:p-5">
      <div className="mb-3">
        <h2 className="font-display text-sm font-bold text-ink-900">{title}</h2>
        <p className="mt-0.5 text-[10px] text-ink-400">{subtitle}</p>
      </div>
      {empty ? (
        <div className="flex h-[260px] items-center justify-center rounded-xl bg-cream text-xs text-ink-400">
          No data yet — this chart fills as the marketplace activity grows.
        </div>
      ) : (
        children
      )}
      <details className="mt-2">
        <summary className="cursor-pointer text-[10px] font-bold text-ink-400 hover:text-ink-700">View data</summary>
        <div className="mt-2 max-h-44 overflow-y-auto">{table}</div>
      </details>
    </section>
  );
}

function DataTable({ columns, rows }: { columns: string[]; rows: string[][] }) {
  return (
    <table className="w-full text-left text-[10px]">
      <thead>
        <tr className="border-b border-ink-100 text-ink-400">
          {columns.map((column) => <th key={column} className="py-1.5 font-bold">{column}</th>)}
        </tr>
      </thead>
      <tbody>
        {rows.map((row, index) => (
          <tr key={index} className="border-b border-ink-50 last:border-0">
            {row.map((cell, cellIndex) => (
              <td key={cellIndex} className="py-1.5 text-ink-600">{cell}</td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}