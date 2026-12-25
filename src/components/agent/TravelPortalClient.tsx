"use client";

import {
  Accessibility,
  AlertCircle,
  Ambulance,
  CheckCircle2,
  Languages,
  Loader2,
  MessageSquare,
  Plane,
  Send,
  Utensils,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { TravelPartnerData } from "@/lib/queries/agent";

const TRAVEL_STATUSES = [
  "PENDING_PLANNING",
  "OPTIONS_SHARED",
  "BOOKED",
  "ARRIVED_IN_INDIA",
  "DEPARTED",
  "CANCELLED",
];

type ItineraryItem = TravelPartnerData["itineraries"][number];

export function TravelPortalClient({ data }: { data: TravelPartnerData }) {
  const router = useRouter();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [msgDrafts, setMsgDrafts] = useState<Record<string, string>>({});
  const [editDrafts, setEditDrafts] = useState<
    Record<string, Partial<ItineraryItem>>
  >({});
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const getField = <K extends keyof ItineraryItem>(
    item: ItineraryItem,
    key: K,
  ): ItineraryItem[K] => {
    const draft = editDrafts[item.id];
    if (draft && key in draft) return draft[key] as ItineraryItem[K];
    return item[key];
  };

  const setField = <K extends keyof ItineraryItem>(
    id: string,
    key: K,
    value: ItineraryItem[K],
  ) => {
    setEditDrafts((prev) => ({
      ...prev,
      [id]: { ...prev[id], [key]: value },
    }));
  };

  const handleSaveItinerary = async (item: ItineraryItem) => {
    setBusyId(item.id);
    setFeedback(null);
    const draft = editDrafts[item.id] ?? {};
    try {
      const res = await fetch(`/api/agent/travel/${item.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status: draft.status ?? item.status,
          inboundAirline: draft.inboundAirline ?? item.inboundAirline,
          inboundFlightNumber:
            draft.inboundFlightNumber ?? item.inboundFlightNumber,
          inboundPnr: draft.inboundPnr ?? item.inboundPnr,
          arrivalAirportCode:
            draft.arrivalAirportCode ?? item.arrivalAirportCode,
          pickupArranged: draft.pickupArranged ?? item.pickupArranged,
          pickupDriverName: draft.pickupDriverName ?? item.pickupDriverName,
          pickupDriverPhoneE164:
            draft.pickupDriverPhoneE164 ?? item.pickupDriverPhoneE164,
          hotelName: draft.hotelName ?? item.hotelName,
          hotelAddress: draft.hotelAddress ?? item.hotelAddress,
        }),
      });
      const json = (await res.json()) as {
        ok?: boolean;
        error?: string;
        caseStatusUpdated?: boolean;
      };
      if (!res.ok || !json.ok) {
        setFeedback({
          type: "error",
          text: json.error ?? "Failed to save itinerary.",
        });
        return;
      }

      setFeedback({
        type: "success",
        text: json.caseStatusUpdated
          ? "Itinerary saved and linked case updated to TRAVEL_CONFIRMED."
          : "Itinerary updated.",
      });
      router.refresh();
    } catch {
      setFeedback({ type: "error", text: "Network error saving itinerary." });
    } finally {
      setBusyId(null);
    }
  };

  const handleSendMessage = async (itineraryId: string) => {
    const body = (msgDrafts[itineraryId] ?? "").trim();
    if (!body) return;

    setBusyId(itineraryId);
    setFeedback(null);
    try {
      const res = await fetch(`/api/agent/travel/${itineraryId}/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body }),
      });
      const json = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !json.ok) {
        setFeedback({
          type: "error",
          text: json.error ?? "Could not send message.",
        });
        return;
      }

      setMsgDrafts((prev) => ({ ...prev, [itineraryId]: "" }));
      setFeedback({
        type: "success",
        text: "Logistics-only update sent.",
      });
      router.refresh();
    } catch {
      setFeedback({ type: "error", text: "Network error sending message." });
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-semibold uppercase tracking-wide text-teal-700">
          Travel Partner Logistics
        </p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
          {data.agent?.organizationName ?? data.agent?.fullName}
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Code: <span className="font-mono font-semibold">{data.agent?.referralCode}</span>{" "}
          · Clinical records and hospital pricing are strictly hidden from this
          workspace.
        </p>
      </div>

      {feedback && (
        <div
          className={`flex items-start gap-2.5 rounded-xl border px-4 py-3 text-sm ${
            feedback.type === "success"
              ? "border-emerald-200 bg-emerald-50 text-emerald-900"
              : "border-rose-200 bg-rose-50 text-rose-800"
          }`}
        >
          {feedback.type === "success" ? (
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
          ) : (
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      {data.itineraries.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
          No travel itineraries assigned to this partner yet.
        </div>
      ) : (
        <div className="space-y-6">
          {data.itineraries.map((item) => {
            const isBusy = busyId === item.id;
            return (
              <article
                key={item.id}
                className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
              >
                <div className="flex flex-col gap-3 border-b border-slate-100 pb-4 sm:flex-row sm:items-start sm:justify-between">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1 rounded-full bg-sky-50 px-2.5 py-0.5 text-[11px] font-semibold text-sky-800">
                        <Plane className="h-3 w-3" />
                        {getField(item, "status").replaceAll("_", " ")}
                      </span>
                      <span className="rounded bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                        Case: {item.caseStatus.replaceAll("_", " ")}
                      </span>
                    </div>
                    <h2 className="mt-2 text-lg font-semibold text-slate-900">
                      {item.patientName}{" "}
                      <span className="text-sm font-normal text-slate-500">
                        ({item.patientCountry}) · {item.attendantCount} attendant(s)
                      </span>
                    </h2>
                    <p className="text-sm text-slate-600">
                      Destination: {item.hospitalName ?? "TBD"}{" "}
                      {item.hospitalCity ? `(${item.hospitalCity})` : ""}
                      {item.arrivalAirportCode ? ` · Airport: ${item.arrivalAirportCode}` : ""}
                    </p>
                  </div>

                  {/* Visa pills */}
                  <div className="flex flex-wrap gap-1.5">
                    {item.visas.map((v, idx) => (
                      <span
                        key={idx}
                        className="rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-800"
                      >
                        Visa ({v.travelerName}): {v.status.replaceAll("_", " ")}
                      </span>
                    ))}
                  </div>
                </div>

                {/* Assistance Badges */}
                <div className="mt-3 flex flex-wrap gap-2 text-xs">
                  {item.needsWheelchair && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-2.5 py-1 font-semibold text-indigo-800">
                      <Accessibility className="h-3.5 w-3.5" />
                      Wheelchair
                    </span>
                  )}
                  {item.needsAmbulancePickup && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2.5 py-1 font-semibold text-rose-800">
                      <Ambulance className="h-3.5 w-3.5" />
                      Ambulance Pickup
                    </span>
                  )}
                  {item.dietaryPreferences && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 font-semibold text-emerald-800">
                      <Utensils className="h-3.5 w-3.5" />
                      {item.dietaryPreferences}
                    </span>
                  )}
                  {item.needsTranslator && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-1 font-semibold text-amber-800">
                      <Languages className="h-3.5 w-3.5" />
                      Translator
                    </span>
                  )}
                </div>

                {/* Inline Editor */}
                <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-3 lg:grid-cols-4">
                  <label className="text-xs">
                    <span className="font-medium text-slate-600">Status</span>
                    <select
                      value={getField(item, "status")}
                      onChange={(e) => setField(item.id, "status", e.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-sm"
                    >
                      {TRAVEL_STATUSES.map((s) => (
                        <option key={s} value={s}>
                          {s.replaceAll("_", " ")}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="text-xs">
                    <span className="font-medium text-slate-600">Inbound Airline</span>
                    <input
                      type="text"
                      value={getField(item, "inboundAirline") ?? ""}
                      onChange={(e) =>
                        setField(item.id, "inboundAirline", e.target.value)
                      }
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-sm"
                    />
                  </label>
                  <label className="text-xs">
                    <span className="font-medium text-slate-600">Flight # / PNR</span>
                    <input
                      type="text"
                      value={getField(item, "inboundPnr") ?? ""}
                      onChange={(e) =>
                        setField(item.id, "inboundPnr", e.target.value)
                      }
                      placeholder="PNR code"
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-sm font-mono"
                    />
                  </label>
                  <label className="text-xs">
                    <span className="font-medium text-slate-600">Airport (IATA)</span>
                    <input
                      type="text"
                      maxLength={3}
                      value={getField(item, "arrivalAirportCode") ?? ""}
                      onChange={(e) =>
                        setField(
                          item.id,
                          "arrivalAirportCode",
                          e.target.value.toUpperCase(),
                        )
                      }
                      placeholder="BOM / MAA"
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-sm font-mono uppercase"
                    />
                  </label>
                  <label className="text-xs">
                    <span className="font-medium text-slate-600">Pickup Driver</span>
                    <input
                      type="text"
                      value={getField(item, "pickupDriverName") ?? ""}
                      onChange={(e) =>
                        setField(item.id, "pickupDriverName", e.target.value)
                      }
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-sm"
                    />
                  </label>
                  <label className="text-xs">
                    <span className="font-medium text-slate-600">
                      Driver WhatsApp
                    </span>
                    <input
                      type="tel"
                      value={getField(item, "pickupDriverPhoneE164") ?? ""}
                      onChange={(e) =>
                        setField(item.id, "pickupDriverPhoneE164", e.target.value)
                      }
                      placeholder="+91..."
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-sm font-mono"
                    />
                  </label>
                  <label className="text-xs sm:col-span-2">
                    <span className="font-medium text-slate-600">Recovery Hotel</span>
                    <input
                      type="text"
                      value={getField(item, "hotelName") ?? ""}
                      onChange={(e) =>
                        setField(item.id, "hotelName", e.target.value)
                      }
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-sm"
                    />
                  </label>
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                  <label className="flex items-center gap-2 text-xs text-slate-700">
                    <input
                      type="checkbox"
                      checked={Boolean(getField(item, "pickupArranged"))}
                      onChange={(e) =>
                        setField(item.id, "pickupArranged", e.target.checked)
                      }
                      className="h-4 w-4 rounded border-slate-300 text-teal-700"
                    />
                    Airport pickup confirmed
                  </label>

                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => void handleSaveItinerary(item)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-60"
                  >
                    {isBusy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                    Save Logistics
                  </button>
                </div>

                {/* LOGISTICS_ONLY Messages */}
                <div className="mt-5 border-t border-slate-100 pt-4">
                  <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500">
                    <MessageSquare className="h-3.5 w-3.5 text-teal-700" />
                    Logistics-Only Messages ({item.messages.length})
                  </h3>

                  {item.messages.length > 0 && (
                    <ul className="mt-2 space-y-1.5">
                      {item.messages.map((m) => (
                        <li
                          key={m.id}
                          className="rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-700"
                        >
                          <span className="font-semibold text-slate-900">
                            {m.senderRole}:
                          </span>{" "}
                          {m.body}
                        </li>
                      ))}
                    </ul>
                  )}

                  <div className="mt-2 flex gap-2">
                    <input
                      type="text"
                      value={msgDrafts[item.id] ?? ""}
                      onChange={(e) =>
                        setMsgDrafts((prev) => ({
                          ...prev,
                          [item.id]: e.target.value,
                        }))
                      }
                      placeholder="Send flight/pickup update (logistics only)…"
                      className="min-w-0 flex-1 rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 text-sm"
                    />
                    <button
                      type="button"
                      disabled={isBusy || !(msgDrafts[item.id] ?? "").trim()}
                      onClick={() => void handleSendMessage(item.id)}
                      className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-slate-900 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
                    >
                      <Send className="h-3.5 w-3.5" />
                      Send
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
