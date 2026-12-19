
"use client";

import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "motion/react";

import { IconSearch } from "@/components/icons";
import {
  AdapterCapability,
  FALLBACK_ENTRIES,
  fetchCapabilities,
} from "@/lib/api-client";

const FILTERS = ["All", "Supported", "Planned"] as const;
type Filter = (typeof FILTERS)[number];
type GroupKind = "source" | "target";

function Badge({ status }: { status: AdapterCapability["status"] }) {
  const ready = status === "Supported";
  return (
    <span
      className={
        "inline-flex shrink-0 items-center rounded-full px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider " +
        (ready
          ? "border border-emerald-500/30 bg-emerald-50 text-emerald-700 dark:border-emerald-400/30 dark:bg-emerald-400/10 dark:text-emerald-300"
          : "border border-slate-200 bg-slate-100 text-slate-500 dark:border-white/12 dark:bg-white/[0.05] dark:text-frost-500")
      }
    >
      {status}
    </span>
  );
}

export default function CompatibilityMatrix() {
  const [entries, setEntries] = useState<AdapterCapability[]>(FALLBACK_ENTRIES);
  const [isLoading, setIsLoading] = useState(true);
  const [isLive, setIsLive] = useState(false);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("All");
  const [pendingExitGroups, setPendingExitGroups] = useState<Set<GroupKind>>(
    new Set(),
  );

  useEffect(() => {
    let mounted = true;

    fetchCapabilities()
      .then((res) => {
        if (!mounted) return;
        setEntries(res.data);
        setIsLive(!res.isFallback);
      })
      .catch(() => {
        if (!mounted) return;
        setEntries(FALLBACK_ENTRIES);
        setIsLive(false);
      })
      .finally(() => {
        if (mounted) setIsLoading(false);
      });

    return () => {
      mounted = false;
    };
  }, []);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return entries.filter(
      (entry) =>
        (filter === "All" || entry.status === filter) &&
        (q === "" ||
          entry.name.toLowerCase().includes(q) ||
          entry.detail.toLowerCase().includes(q)),
    );
  }, [entries, query, filter]);

  const groups = useMemo(
    () => ({
      source: visible.filter((entry) => entry.kind === "source"),
      target: visible.filter((entry) => entry.kind === "target"),
    }),
    [visible],
  );

  const updateFilters = (nextQuery: string, nextFilter: Filter) => {
    const normalizedQuery = nextQuery.trim().toLowerCase();

    const nextVisible = entries.filter(
      (entry) =>
        (nextFilter === "All" || entry.status === nextFilter) &&
        (normalizedQuery === "" ||
          entry.name.toLowerCase().includes(normalizedQuery) ||
          entry.detail.toLowerCase().includes(normalizedQuery)),
    );

    const nextGroups = {
      source: nextVisible.filter((entry) => entry.kind === "source"),
      target: nextVisible.filter((entry) => entry.kind === "target"),
    };

    const exitingGroups = (["source", "target"] as const).filter((kind) =>
      groups[kind].some(
        (current) =>
          !nextGroups[kind].some(
            (next) =>
              next.name === current.name && next.detail === current.detail,
          ),
      ),
    );

    if (nextVisible.length > 0) {
      setPendingExitGroups(new Set());
    } else if (exitingGroups.length > 0) {
      setPendingExitGroups((previous) => {
        const next = new Set(previous);
        exitingGroups.forEach((kind) => next.add(kind));
        return next;
      });
    }

    setQuery(nextQuery);
    setFilter(nextFilter);
  };

  const handleExitComplete = (kind: GroupKind) => {
    setPendingExitGroups((previous) => {
      const next = new Set(previous);
      next.delete(kind);
      return next;
    });
  };

  return (
    <div>
      <div className="mt-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full sm:max-w-xs">
          <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 dark:text-frost-600">
            <IconSearch className="h-4 w-4" />
          </span>
          <input
            type="search"
            value={query}
            onChange={(event) =>
              updateFilters(event.target.value, filter)
            }
            placeholder="Search platforms…"
            aria-label="Search platforms"
            className="w-full rounded-full border border-slate-300 bg-white py-2.5 pl-10 pr-4 text-sm text-slate-900 placeholder:text-slate-400 shadow-xs outline-none transition focus:border-brand-500 focus:ring-1 focus:ring-brand-500 dark:border-white/12 dark:bg-white/[0.04] dark:text-frost-100 dark:placeholder:text-frost-600 dark:shadow-none dark:focus:border-brand-400/60 dark:focus:ring-0"
          />
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div
            className="flex flex-wrap gap-2"
            role="group"
            aria-label="Filter by status"
          >
            {FILTERS.map((option) => (
              <button
                key={option}
                type="button"
                onClick={() => updateFilters(query, option)}
                aria-pressed={filter === option}
                className={
                  "min-h-[38px] rounded-full border px-4 py-2 text-xs font-medium transition " +
                  (filter === option
                    ? "border-brand-500 bg-brand-50 text-brand-700 font-semibold shadow-xs dark:border-brand-400/60 dark:bg-brand-500/15 dark:text-brand-200 dark:shadow-none"
                    : "border-slate-300 bg-white text-slate-600 hover:border-slate-400 hover:bg-slate-50 hover:text-slate-900 dark:border-white/12 dark:bg-transparent dark:text-frost-400 dark:hover:border-white/30 dark:hover:text-frost-200")
                }
              >
                {option}
              </button>
            ))}
          </div>

          <span
            className={
              "text-xs px-2.5 py-1 rounded-full border " +
              (isLive
                ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                : "border-slate-200 bg-slate-100 text-slate-500 dark:border-white/10 dark:bg-white/[0.03] dark:text-frost-500")
            }
            title={
              isLive
                ? "Connected to live PortaD Core API"
                : "Using bundled fallback catalog (API offline or unreachable)"
            }
          >
            {isLoading
              ? "Checking…"
              : isLive
                ? "● Live Core API"
                : "○ Offline Catalog"}
          </span>
        </div>
      </div>

      {visible.length === 0 && pendingExitGroups.size === 0 && (
        <p
          role="status"
          className="mt-10 rounded-2xl border border-dashed border-slate-300 p-6 text-center text-sm text-slate-500 dark:border-white/12 dark:text-frost-600"
        >
          No platforms found. Try a different search or select another status
          filter.
        </p>
      )}

      {(visible.length > 0 || pendingExitGroups.size > 0) && (
        <div className="mt-10 grid gap-6 md:grid-cols-2">
          {(["source", "target"] as const).map((kind) => (
            <section key={kind}>
              <h2 className="mb-3 text-xs font-semibold uppercase tracking-[0.2em] text-slate-500 dark:text-frost-600">
                {kind === "source" ? "Sources" : "Targets"}
              </h2>

              <ul className="space-y-3">
                <AnimatePresence
                  initial={false}
                  onExitComplete={() => handleExitComplete(kind)}
                >
                  {groups[kind].map((item) => (
                    <motion.li
                      key={`${kind}-${item.name}-${item.detail}`}
                      layout
                      initial={{ opacity: 0, y: 12 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -8 }}
                      transition={{
                        duration: 0.25,
                        ease: [0.16, 1, 0.3, 1],
                      }}
                      className="glass flex items-start justify-between gap-4 rounded-2xl p-4 transition hover:border-brand-400/30"
                    >
                      <div className="min-w-0">
                        <p className="font-medium text-slate-900 dark:text-frost-100">
                          {item.name}
                        </p>
                        <p className="mt-0.5 text-xs leading-5 text-slate-500 dark:text-frost-500">
                          {item.detail}
                        </p>
                      </div>
                      <Badge status={item.status} />
                    </motion.li>
                  ))}
                </AnimatePresence>
              </ul>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
