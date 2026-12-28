/** The chain as React Query sees it. This is the only source of truth for circles. */
import { useEffect } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { buyUsdc, quoteUsdc, usdcBalance } from "@/lib/funds";
import { captureException } from "@/lib/sentry";
import {
  getCircleStateOnChain,
  getMemberCirclesOnChain,
  submitCloseCircle,
  submitCloseCycle,
  submitContribute,
  submitCreateCircle,
  submitJoinCircle,
  submitRepayDebt,
  submitWithdrawDeposit,
} from "@/lib/soroban";
import { fetchCircleEventsFromSupabase, hasSupabase, subscribeCircleEvents } from "@/lib/supabase";

/** The circle, kept fresh by polling, and at once when Supabase reports an event. */
export function useCircleState(circleId: string | null) {
  const queryClient = useQueryClient();
  useEffect(() => {
    if (!circleId) return;
    return subscribeCircleEvents(circleId, () => {
      void queryClient.invalidateQueries({ queryKey: ["circle", circleId] });
      void queryClient.invalidateQueries({ queryKey: ["circleEvents", circleId] });
    });
  }, [circleId, queryClient]);

  return useQuery({
    queryKey: ["circle", circleId],
    queryFn: () => getCircleStateOnChain(circleId!),
    enabled: circleId !== null,
    refetchInterval: 5_000,
    staleTime: 3_000,
    retry: 2,
  });
}

export function useUserCircles(address: string | null) {
  return useQuery({
    queryKey: ["userCircles", address],
    queryFn: () => getMemberCirclesOnChain(address!),
    enabled: address !== null,
    staleTime: 15_000,
  });
}

export function useCircleEvents(circleId: string | null) {
  return useQuery({
    queryKey: ["circleEvents", circleId],
    queryFn: () => fetchCircleEventsFromSupabase(circleId!),
    enabled: hasSupabase && circleId !== null,
    staleTime: 5_000,
  });
}

/** Every transaction changes something on screen, so all of it is read again afterwards. */
function useTransaction<Args, Result>(send: (args: Args) => Promise<Result>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: send,
    onSuccess: () => queryClient.invalidateQueries(),
    onError: (e) => captureException(e, { context: "transaction" }),
  });
}

type Move = { circleId: string; amount: bigint; token: string };

export const useCreateCircle = () => useTransaction(submitCreateCircle);
export const useJoinCircle = () =>
  useTransaction((m: Move) => submitJoinCircle(m.circleId, m.amount, m.token));
export const useContribute = () =>
  useTransaction((m: Move) => submitContribute(m.circleId, m.amount, m.token));
export const useCloseCycle = () =>
  useTransaction((m: Move) => submitCloseCycle(m.circleId, m.amount, m.token));
export const useCloseCircle = () =>
  useTransaction((m: Move) => submitCloseCircle(m.circleId, m.amount, m.token));
export const useWithdrawDeposit = () =>
  useTransaction((m: Move) => submitWithdrawDeposit(m.circleId, m.amount, m.token));
export const useRepayDebt = () =>
  useTransaction((m: Move) => submitRepayDebt(m.circleId, m.amount, m.token));

/** How much USDC is missing for a payment, and what it costs in XLM. */
export function useUsdcGap(address: string | null, need: bigint, token: string) {
  const enabled = address !== null && token === "USDC" && need > 0n;
  const { data: balance } = useQuery({
    queryKey: ["usdc", address],
    queryFn: () => usdcBalance(address!),
    enabled,
  });
  const missing = balance === undefined ? 0n : need - (balance ?? 0n);
  const quote = useQuery({
    queryKey: ["usdcQuote", String(missing)],
    queryFn: () => quoteUsdc(missing),
    enabled: enabled && missing > 0n,
    staleTime: 20_000,
  });
  return {
    missing: enabled && missing > 0n ? missing : 0n,
    price: quote.data,
    quoting: quote.isLoading,
  };
}

export const useBuyUsdc = () =>
  useTransaction((m: { amount: bigint; price: number }) => buyUsdc(m.amount, m.price));
