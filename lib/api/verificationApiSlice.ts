import { apiSlice } from "./apiSlice";

export type KycSubject = "provider" | "seller";
export type KycStatus = "unverified" | "pending" | "verified" | "rejected";

export interface KycDocument {
  id: string;
  kind: string;
  kind_label: string;
  name: string;
  uploaded_at: string;
  url: string | null;
}

export interface KycVerification {
  subject: KycSubject;
  id: string;
  title: string;
  service_type: string | null;
  status: KycStatus;
  reason: string;
  submitted_at: string | null;
  reviewed_at: string | null;
  deadline: string | null;
  required: { kind: string; label: string }[];
  missing: string[];
  documents: KycDocument[];
  offers_transport?: boolean;
  // reviewers only
  applicant?: { id: string; name: string; email: string; country: string };
  identity?: Record<string, string>;
  history?: { action: string; reason: string; at: string; by: string | null }[];
}

export interface KycQueueRow {
  subject: KycSubject;
  id: string;
  title: string;
  applicant: string;
  email: string;
  status: KycStatus;
  submitted_at: string | null;
  deadline: string | null;
  document_count: number;
}

export interface KycCounts {
  providers_pending: number;
  sellers_pending: number;
  eligibility_pending: number;
  orders_pending: number;
}

export const verificationApiSlice = apiSlice.injectEndpoints({
  overrideExisting: true,
  endpoints: (builder) => ({
    getMyVerification: builder.query<KycVerification[], void>({
      query: () => "/verification/me/",
      providesTags: ["Verification"],
    }),
    uploadKycDocument: builder.mutation<
      { verification: KycVerification },
      { subject: KycSubject; id: string; kind: string; file: File; offers_transport?: boolean }
    >({
      query: ({ subject, id, kind, file, offers_transport }) => {
        const body = new FormData();
        body.append("subject", subject);
        body.append("id", id);
        body.append("kind", kind);
        body.append("file", file);
        if (offers_transport !== undefined) body.append("offers_transport", String(offers_transport));
        return { url: "/verification/documents/", method: "POST", body };
      },
      invalidatesTags: ["Verification"],
    }),
    deleteKycDocument: builder.mutation<void, string>({
      query: (id) => ({ url: `/verification/documents/${id}/`, method: "DELETE" }),
      invalidatesTags: ["Verification"],
    }),
    setOffersTransport: builder.mutation<unknown, { id: string; value: boolean }>({
      query: ({ id, value }) => {
        const body = new FormData();
        body.append("offers_transport", String(value));
        return { url: `/services/provider-profiles/${id}/`, method: "PATCH", body };
      },
      invalidatesTags: ["Verification"],
    }),
    submitVerification: builder.mutation<KycVerification, { subject: KycSubject; id: string }>({
      query: (body) => ({ url: "/verification/submit/", method: "POST", body }),
      invalidatesTags: ["Verification"],
    }),

    // ── reviewers ──
    getReviewQueue: builder.query<KycQueueRow[], { status?: string; subject?: string; q?: string }>({
      query: (params) => ({ url: "/verification/queue/", params }),
      providesTags: ["Verification"],
    }),
    getReviewCounts: builder.query<KycCounts, void>({
      query: () => "/verification/queue/counts/",
      providesTags: ["Verification"],
    }),
    getReviewDetail: builder.query<KycVerification, { subject: KycSubject; id: string }>({
      query: ({ subject, id }) => `/verification/queue/${subject}/${id}/`,
      providesTags: ["Verification"],
    }),
    decideVerification: builder.mutation<
      KycVerification,
      { subject: KycSubject; id: string; action: "approve" | "reject"; reason?: string }
    >({
      query: ({ subject, id, ...body }) => ({
        url: `/verification/queue/${subject}/${id}/decide/`,
        method: "POST",
        body,
      }),
      invalidatesTags: ["Verification"],
    }),
  }),
});

export const {
  useGetMyVerificationQuery,
  useUploadKycDocumentMutation,
  useDeleteKycDocumentMutation,
  useSubmitVerificationMutation,
  useSetOffersTransportMutation,
  useGetReviewQueueQuery,
  useGetReviewCountsQuery,
  useGetReviewDetailQuery,
  useDecideVerificationMutation,
} = verificationApiSlice;
