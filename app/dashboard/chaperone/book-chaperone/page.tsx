"use client"

import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { Label } from "@/components/ui/label"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { ArrowLeft, UserCheck, Clock } from "lucide-react"
import { useAuth } from "@/components/contexts/auth-context"
import { showCountryAccessError, UPGRADE_PATH } from "@/lib/gold-access"
import { useGetChaperoneQuoteQuery } from "@/lib/api/riderApiSlice"

// Hours a customer can book; 8 hours or more is a full day.
const HOUR_OPTIONS = ["1", "1.5", "2", "2.5", "3", "3.5", "4", "4.5", "5", "5.5", "6", "6.5", "7", "7.5"]

function formatMoney(amount: string | number | null | undefined, currency: string) {
  if (amount === null || amount === undefined || amount === "") return "—"
  try {
    return new Intl.NumberFormat("en-AU", { style: "currency", currency }).format(Number(amount))
  } catch {
    return `${currency} ${Number(amount).toFixed(2)}`
  }
}

function localDateString(d: Date) {
  const pad = (n: number) => String(n).padStart(2, "0")
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

const HELP_TYPES = [
  { value: "arrival", label: "Arrival", description: "Airport pickup, transport assistance, orientation around the local area" },
  { value: "housing", label: "Housing", description: "Help inspect properties, attend inspections, understand rental processes, move-in assistance" },
  { value: "administration", label: "Administration", description: "TFN application assistance, bank-account setup assistance, document organisation" },
  { value: "employment", label: "Employment", description: "CV preparation, job-search assistance, interview preparation, application assistance" },
  { value: "settlement", label: "Settlement", description: "Finding supermarkets, pharmacies, schools, childcare, churches/community groups, public transport" },
  { value: "appointments", label: "Appointments", description: "Help book appointments and accompany customers where appropriate" },
  { value: "transport", label: "Transport", description: "Assistance learning public transport, accompanying customers on initial trips" },
  { value: "education", label: "Education", description: "Help research schools, TAFE, universities and training options" },
  { value: "digital", label: "Digital", description: "Help set up email, basic online accounts, apps and digital services" },
  { value: "shopping", label: "Shopping", description: "Accompany customers when buying essential household items, furniture, appliances etc." },
  { value: "communication", label: "Communication", description: "Help customers understand everyday processes and communicate with service providers" },
  { value: "community", label: "Community", description: "Introduce newcomers to community activities, groups and events" },
  { value: "local_orientation", label: "Local Orientation", description: "Explain everyday Australian practices, local services and community facilities" },
  { value: "moving", label: "Moving", description: "Assistance coordinating removalists, furniture delivery and basic relocation tasks" },
  { value: "family_settlement", label: "Family Settlement", description: "Help families understand local school, childcare and community options" },
  { value: "business_setup", label: "Business Setup", description: "General administrative assistance for people starting a small business, with professional referrals where required" },
  { value: "general_errands", label: "General Errands", description: "Pre-agreed practical errands or accompaniment that are lawful and within the chaperone's capability" },
]

interface ChaperoneProfile {
  id: string
  first_name: string
  last_name: string
  city: string
  country_code: string
  offers_translation_service: boolean
  sim_card_reference: string
  tax_file_number_reference: string
  full_name: string
}

function isInPast(date: Date): boolean {
  return date.getTime() < Date.now()
}

// "AU" -> "Australia", falling back to the code itself.
function countryName(code: string): string {
  if (!code) return "your country"
  try {
    return new Intl.DisplayNames(["en"], { type: "region" }).of(code) ?? code
  } catch {
    return code
  }
}

function useAuthToken() {
  const [token, setToken] = useState<string | null>(null)

  useEffect(() => {
    const storedToken = localStorage.getItem("access_token") ||
      localStorage.getItem("token")
    setToken(storedToken)
  }, [])

  return token
}

export default function BookChaperonePage() {
  const router = useRouter()
  const token = useAuthToken()
  const { user } = useAuth()
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [chaperones, setChaperones] = useState<ChaperoneProfile[]>([])
  const [loadingChaperones, setLoadingChaperones] = useState(true)

  const [formData, setFormData] = useState({
    helpTypes: ["arrival"] as string[],
    location: "",
    address: "",
    description: "",
    notes: "",
    selectedChaperoneId: "",
    isFullDay: false,
    expectedHours: "2",
    date: "",
    time: "09:00",
  })

  // Where the chaperone is needed: where the user lives now, or (to book before
  // arriving) their destination country. Defaults to the destination when there is one.
  const homeCountry = (user?.current_country || user?.currentCountry || "").toUpperCase()
  const destinationCountry = (user?.destination_country || user?.destinationCountry || "").toUpperCase()
  const hasDestination = !!destinationCountry && destinationCountry !== homeCountry
  const [countryChoice, setCountryChoice] = useState<"home" | "destination" | null>(null)
  const serviceCountry =
    (countryChoice ?? (hasDestination ? "destination" : "home")) === "destination" && hasDestination
      ? destinationCountry
      : homeCountry

  // Price estimate and booking rules for that country (from the backend).
  const { data: quote, error: quoteError, isFetching: quoteLoading } = useGetChaperoneQuoteQuery(
    { hours: formData.expectedHours, fullDay: formData.isFullDay, country: serviceCountry || undefined },
    { skip: !token },
  )
  const quoteErr = (quoteError as { data?: { detail?: string; code?: string } } | undefined)?.data
  const goldRequired = quoteErr?.code === "gold_required"
  const chaperoneUnavailable =
    quoteErr?.code === "chaperone_unavailable" ||
    quoteErr?.code === "country_required" ||
    quoteErr?.code === "country_not_available"
  const maxServices = quote?.max_services_per_booking ?? 2
  const maxAdvanceDays = quote?.max_advance_days ?? 6
  const today = new Date()
  const minDate = localDateString(today)
  const maxDate = localDateString(new Date(today.getTime() + maxAdvanceDays * 24 * 60 * 60 * 1000))

  const updateField = (field: string, value: string) => {
    setFormData((prev) => ({ ...prev, [field]: value }))
  }

  const toggleHelpType = (value: string) => {
    const adding = !formData.helpTypes.includes(value)
    if (adding && !formData.isFullDay && formData.helpTypes.length >= maxServices) {
      toast.error(`A standard booking covers up to ${maxServices} services. Choose a full day for more.`)
      return
    }
    setFormData((prev) => {
      const selected = prev.helpTypes.includes(value)
        ? prev.helpTypes.filter((v) => v !== value)
        : [...prev.helpTypes, value]
      return { ...prev, helpTypes: selected }
    })
  }

  const setFullDay = (isFullDay: boolean) => {
    setFormData((prev) => ({ ...prev, isFullDay }))
  }

  useEffect(() => {
    if (!token) {
      setLoadingChaperones(false)
      return
    }

    async function fetchChaperones() {
      try {
        const res = await fetch(
          `${process.env.NEXT_PUBLIC_API_URL}/api/services/chaperones/available/`,
          {
            headers: { Authorization: `Bearer ${token}` },
          }
        )
        if (res.ok) {
          const data = await res.json()
          const list = Array.isArray(data) ? data : data.results || []
          setChaperones(list)
        }
      } catch {
        // silently fail
      } finally {
        setLoadingChaperones(false)
      }
    }

    fetchChaperones()
  }, [token])

  const handleSubmit = async () => {
    if (!token) {
      toast.error("You must be logged in to book a chaperone.")
      router.push("/login")
      return
    }

    if (!formData.helpTypes.length) {
      toast.error("Please select at least one help type.")
      return
    }

    if (!formData.location) {
      toast.error("Please enter your location.")
      return
    }

    if (!formData.address) {
      toast.error("Please enter your address.")
      return
    }

    if (!formData.isFullDay && formData.helpTypes.length > maxServices) {
      toast.error(`A standard booking covers up to ${maxServices} services. Choose a full day, or remove some.`)
      return
    }

    if (!formData.date || !formData.time) {
      toast.error("Please choose a date and time.")
      return
    }
    const scheduledAt = new Date(`${formData.date}T${formData.time}`)
    if (Number.isNaN(scheduledAt.getTime()) || isInPast(scheduledAt)) {
      toast.error("Please choose a date and time in the future.")
      return
    }

    setIsSubmitting(true)

    try {
      const selectedHelpLabels = formData.helpTypes
        .map((value) => HELP_TYPES.find((h) => h.value === value)?.label || value)
        .join(", ")
      const description = [
        `Help needed: ${selectedHelpLabels}`,
        formData.description && `Details: ${formData.description}`,
      ].filter(Boolean).join("\n")

      const payload = {
        service_type: "chaperone",
        description,
        // The country the chaperone is needed in (home or destination, chosen above).
        country_code: serviceCountry,
        city: formData.location,
        notes: formData.notes,
        scheduled_at: scheduledAt.toISOString(),
        chaperone_details: {
          help_type: formData.helpTypes,
          location: formData.location,
          address: formData.address,
          is_full_day: formData.isFullDay,
          expected_hours: formData.isFullDay ? null : formData.expectedHours,
        },
      }

      const response = await fetch(
        `${process.env.NEXT_PUBLIC_API_URL}/api/services/`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify(payload),
        }
      )

      const responseText = await response.text()
      let responseData
      try {
        responseData = responseText ? JSON.parse(responseText) : {}
      } catch {
        responseData = { detail: responseText || "No error details" }
      }

      if (!response.ok) {
        if (showCountryAccessError(responseData)) {
          return
        }
        if (responseData.detail) {
          toast.error(responseData.detail)
        } else {
          toast.error("Failed to submit booking request.")
        }
        return
      }

      const serviceId = responseData.id

      // ── Broadcast to chaperones ─────────────────────────────────────
      try {
        await fetch(
          `${process.env.NEXT_PUBLIC_API_URL}/api/services/${serviceId}/broadcast-chaperone/`,
          {
            method: "POST",
            headers: {
              Authorization: `Bearer ${token}`,
            },
          }
        )
      } catch (broadcastError) {
        console.error("Broadcast failed (non-critical):", broadcastError)
      }

      toast.success("Chaperone service request submitted successfully!")
      // Hold the payment on the customer's card, then continue to the terms page
      router.push(
        `/dashboard/service-payment?id=${encodeURIComponent(serviceId)}&next=${encodeURIComponent("/terms/chaperone")}`
      )

    } catch (error) {
      console.error("Booking error:", error)
      toast.error(error instanceof Error ? error.message : "Booking failed. Please try again.")
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className="max-w-4xl mx-auto py-8 px-4">
      <div className="py-1">
        <Button
          variant="ghost"
          className="mb-6 bg-gray-200 hover:bg-gray-400 text-gray-700"
          onClick={() => router.back()}
        >
          <ArrowLeft className="h-4 w-4 mr-2" />
          Back
        </Button>
      </div>

      <div className="bg-white rounded-2xl border border-gray-300 p-8 lg:p-12 shadow-sm">
        <h2 className="text-2xl sm:text-3xl font-bold text-center mb-2 text-gray-900">
          Book Chaperone Services
        </h2>
        <p className="text-center text-gray-500 mb-8 text-sm">
          Request assistance with registrations, tax filings, and more.
        </p>

        <div className="space-y-8">
          {hasDestination && (
            <section className="space-y-3">
              <h3 className="font-semibold text-gray-900">Where do you need the chaperone?</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {([
                  ["destination", destinationCountry, "My destination: book before you arrive"],
                  ["home", homeCountry, "Where I live now"],
                ] as const).map(([choice, code, hint]) => {
                  const selected = serviceCountry === code
                  return (
                    <button
                      key={choice}
                      type="button"
                      onClick={() => setCountryChoice(choice)}
                      className={`rounded-xl border p-4 text-left transition-colors ${
                        selected ? "border-teal-500 bg-teal-50" : "border-gray-200 hover:border-teal-300"
                      }`}
                    >
                      <span className="block font-medium text-gray-900">{countryName(code)}</span>
                      <span className="block text-xs text-gray-500 mt-1">{hint}</span>
                    </button>
                  )
                })}
              </div>
            </section>
          )}

          {/* Section 1: Help Type */}
          <section className="space-y-4">
            <div className="flex items-center gap-2 pb-2 border-b border-gray-100">
              <span className="flex items-center justify-center w-6 h-6 rounded-full bg-teal-100 text-teal-800 text-xs font-bold">1</span>
              <h3 className="font-semibold text-gray-900">
                What do you need help with?{" "}
                <span className="font-normal text-gray-500 text-sm">
                  {formData.isFullDay ? "(select all that apply)" : `(up to ${maxServices}, or more with a full day)`}
                </span>
              </h3>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {HELP_TYPES.map((help) => (
                <div
                  key={help.value}
                  className="relative group"
                >
                  <button
                    type="button"
                    onClick={() => toggleHelpType(help.value)}
                    className={`w-full p-4 rounded-xl border-2 text-left transition-all ${
                      formData.helpTypes.includes(help.value)
                        ? "border-teal-500 bg-teal-50"
                        : "border-gray-200 hover:border-gray-300 hover:bg-gray-50"
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <div className={`w-4 h-4 rounded-md border-2 flex items-center justify-center shrink-0 ${
                        formData.helpTypes.includes(help.value) ? "border-teal-500 bg-teal-500" : "border-gray-300"
                      }`}>
                        {formData.helpTypes.includes(help.value) && (
                          <svg className="w-2.5 h-2.5 text-white" viewBox="0 0 12 10" fill="none">
                            <path d="M1 5.5L4 8.5L11 1.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                          </svg>
                        )}
                      </div>
                      <span className="font-medium text-sm text-gray-900">{help.label}</span>
                    </div>
                  </button>
                  {/* Hover tooltip */}
                  <div className="absolute z-50 left-1/2 -translate-x-1/2 bottom-full mb-2 w-64 px-3 py-2 bg-gray-900 text-white text-xs leading-relaxed rounded-lg shadow-lg opacity-0 group-hover:opacity-100 pointer-events-none transition-opacity duration-150">
                    {help.description}
                    <div className="absolute top-full left-1/2 -translate-x-1/2 -mt-px border-4 border-transparent border-t-gray-900" />
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Section: Date & duration */}
          <section className="space-y-4">
            <div className="flex items-center gap-2 pb-2 border-b border-gray-100">
              <span className="flex items-center justify-center w-6 h-6 rounded-full bg-teal-100 text-teal-800 text-xs font-bold">
                <Clock className="w-3 h-3" />
              </span>
              <h3 className="font-semibold text-gray-900">When, and for how long?</h3>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Date <span className="text-red-500">*</span></Label>
                <Input
                  type="date"
                  min={minDate}
                  max={maxDate}
                  value={formData.date}
                  onChange={(e) => updateField("date", e.target.value)}
                  className="h-12"
                />
                <p className="text-xs text-gray-400">Up to {maxAdvanceDays} days ahead</p>
              </div>
              <div className="space-y-2">
                <Label>Start time <span className="text-red-500">*</span></Label>
                <Input
                  type="time"
                  value={formData.time}
                  onChange={(e) => updateField("time", e.target.value)}
                  className="h-12"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setFullDay(false)}
                className={`p-4 rounded-xl border-2 text-left transition-all ${
                  !formData.isFullDay ? "border-teal-500 bg-teal-50" : "border-gray-200 hover:border-gray-300"
                }`}
              >
                <span className="block font-medium text-sm text-gray-900">By the hour</span>
                <span className="block text-xs text-gray-500 mt-1">Up to {maxServices} services</span>
              </button>
              <button
                type="button"
                onClick={() => setFullDay(true)}
                className={`p-4 rounded-xl border-2 text-left transition-all ${
                  formData.isFullDay ? "border-teal-500 bg-teal-50" : "border-gray-200 hover:border-gray-300"
                }`}
              >
                <span className="block font-medium text-sm text-gray-900">
                  Full day ({quote?.full_day_hours ? Number(quote.full_day_hours) : 8} hours)
                </span>
                <span className="block text-xs text-gray-500 mt-1">Any number of services</span>
              </button>
            </div>

            {!formData.isFullDay && (
              <div className="space-y-2">
                <Label>Expected hours</Label>
                <select
                  value={formData.expectedHours}
                  onChange={(e) => updateField("expectedHours", e.target.value)}
                  className="h-12 w-full rounded-md border border-gray-300 bg-white px-3 text-sm"
                >
                  {HOUR_OPTIONS.map((h) => (
                    <option key={h} value={h}>
                      {h} {h === "1" ? "hour" : "hours"}
                    </option>
                  ))}
                </select>
                <p className="text-xs text-gray-400">
                  You&apos;re charged for the actual time, rounded up to the next 15 minutes, with a minimum of{" "}
                  {quote?.min_hours ? Number(quote.min_hours) : 1} hour.
                </p>
              </div>
            )}

            {/* Price estimate */}
            {goldRequired ? (
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800 space-y-2">
                <p>
                  Booking a chaperone in {countryName(serviceCountry)} before you arrive needs a Gold membership.
                </p>
                <Button type="button" size="sm" onClick={() => router.push(UPGRADE_PATH)}>
                  Upgrade to Gold
                </Button>
              </div>
            ) : chaperoneUnavailable ? (
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
                {quoteErr?.detail || `Chaperone services are not available in ${countryName(serviceCountry)} yet.`}
              </div>
            ) : quote ? (
              <div className="rounded-xl border border-teal-200 bg-teal-50 p-4 text-sm space-y-2">
                <div className="flex justify-between">
                  <span className="text-gray-700">
                    {Number(quote.hours)} {Number(quote.hours) === 1 ? "hour" : "hours"} ×{" "}
                    {formatMoney(quote.hourly_rate, quote.currency)}
                  </span>
                  <span className="font-semibold text-gray-900">{formatMoney(quote.estimate, quote.currency)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-700">Petrol</span>
                  <span className="text-gray-900">{formatMoney(quote.per_km_rate, quote.currency)} per km driven</span>
                </div>
                <p className="text-xs text-gray-600 pt-2 border-t border-teal-200">
                  We&apos;ll hold up to <strong>{formatMoney(quote.hold_amount, quote.currency)}</strong> on your card.
                  You&apos;re only charged for the actual time and kilometres when the service ends, and the rest is
                  released. Tips are optional.
                </p>
              </div>
            ) : quoteLoading ? (
              <p className="text-sm text-gray-500">Working out the price…</p>
            ) : null}
          </section>

          {/* Section 2: Location & Details */}
          <section className="space-y-4">
            <div className="flex items-center gap-2 pb-2 border-b border-gray-100">
              <span className="flex items-center justify-center w-6 h-6 rounded-full bg-teal-100 text-teal-800 text-xs font-bold">2</span>
              <h3 className="font-semibold text-gray-900">Location & Details</h3>
            </div>

            <div className="space-y-2">
              <Label>
                City in {countryName(serviceCountry)} <span className="text-red-500">*</span>
              </Label>
              <Input
                placeholder={serviceCountry === "AU" ? "e.g., Sydney, Melbourne" : "e.g., Lagos, Abuja"}
                value={formData.location}
                onChange={(e) => updateField("location", e.target.value)}
                className="h-12"
              />
            </div>

            <div className="space-y-2">
              <Label>Full Address <span className="text-red-500">*</span></Label>
              <Input
                placeholder={
                  serviceCountry === "AU"
                    ? "e.g., 12 George Street, Sydney NSW (where you'll be staying)"
                    : "e.g., 123 Main Street, Victoria Island, Lagos"
                }
                value={formData.address}
                onChange={(e) => updateField("address", e.target.value)}
                className="h-12"
              />
              <p className="text-xs text-gray-400">Street address, apartment/unit number, suburb or landmark</p>
            </div>

            <div className="space-y-2">
              <Label>Description</Label>
              <Textarea
                placeholder="Describe what you need help with..."
                value={formData.description}
                onChange={(e) => updateField("description", e.target.value)}
                className="min-h-[100px]"
              />
            </div>

            <div className="space-y-2">
              <Label>Additional Notes</Label>
              <Textarea
                placeholder="Any special requirements or notes..."
                value={formData.notes}
                onChange={(e) => updateField("notes", e.target.value)}
                className="min-h-[80px]"
              />
            </div>
          </section>

          {/* Available Chaperones */}
          {!loadingChaperones && chaperones.length > 0 && (
            <section className="space-y-4">
              <div className="flex items-center gap-2 pb-2 border-b border-gray-100">
                <span className="flex items-center justify-center w-6 h-6 rounded-full bg-teal-100 text-teal-800 text-xs font-bold">
                  <UserCheck className="w-3 h-3" />
                </span>
                <h3 className="font-semibold text-gray-900">Available Chaperones ({chaperones.length})</h3>
              </div>
              <p className="text-sm text-gray-500">
                Your request will be sent to {chaperones.length} available chaperone(s) in your area.
              </p>
            </section>
          )}

          {loadingChaperones && (
            <div className="text-center py-4">
              <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-teal-500 mx-auto"></div>
              <p className="text-sm text-gray-500 mt-2">Finding available chaperones...</p>
            </div>
          )}
        </div>

        <div className="flex justify-between mt-12">
          <Button
            variant="outline"
            onClick={() => router.back()}
            className="px-6 py-3"
          >
            Back
          </Button>

          <Button
            onClick={handleSubmit}
            disabled={isSubmitting || chaperoneUnavailable}
            className="px-8 py-3 bg-teal-500 text-white rounded-lg hover:bg-teal-600 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isSubmitting ? "Submitting..." : "Submit Request"}
          </Button>
        </div>
      </div>
    </div>
  )
}
