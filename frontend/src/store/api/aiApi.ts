import { createApi, fetchBaseQuery } from "@reduxjs/toolkit/query/react";
import { API_BASE_URL } from "@/lib/config";
import type {
  AiCommandRequest,
  AiCommandResponse,
  AiStatusResponse,
  GamerDnaRequest,
  GamerDnaResponse,
  GameVerdictRequest,
  GameVerdictResponse,
  VibeMatchRequest,
  VibeMatchResponse,
} from "@/types";

export const aiApi = createApi({
  reducerPath: "aiApi",
  baseQuery: fetchBaseQuery({
    baseUrl: API_BASE_URL,
    prepareHeaders: (headers) => {
      const token = localStorage.getItem("gamelibrary_token");
      if (token) {
        headers.set("authorization", `Bearer ${token}`);
      }
      return headers;
    },
  }),
  tagTypes: ["AiStatus"],
  endpoints: (builder) => ({
    getAiStatus: builder.query<AiStatusResponse, void>({
      query: () => "/ai/status",
      providesTags: ["AiStatus"],
    }),
    vibeMatch: builder.mutation<VibeMatchResponse, VibeMatchRequest>({
      query: (body) => ({
        url: "/ai/vibe-match",
        method: "POST",
        body,
      }),
    }),
    analyzeGamerDna: builder.mutation<GamerDnaResponse, GamerDnaRequest | void>({
      query: (body) => ({
        url: "/ai/gamer-dna",
        method: "POST",
        body: body ?? {},
      }),
    }),
    getGameVerdict: builder.mutation<
      GameVerdictResponse,
      { gameId: string; body?: GameVerdictRequest }
    >({
      query: ({ gameId, body }) => ({
        url: `/ai/games/${gameId}/verdict`,
        method: "POST",
        body: body ?? {},
      }),
    }),
    runAiCommand: builder.mutation<AiCommandResponse, AiCommandRequest>({
      query: (body) => ({
        url: "/ai/command",
        method: "POST",
        body,
      }),
    }),
  }),
});

export const {
  useGetAiStatusQuery,
  useVibeMatchMutation,
  useAnalyzeGamerDnaMutation,
  useGetGameVerdictMutation,
  useRunAiCommandMutation,
} = aiApi;
