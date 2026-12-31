import type { QueryKey, UseMutationOptions, UseMutationResult, UseQueryOptions, UseQueryResult } from '@tanstack/react-query';
import type { AiChatAnswer, AiChatRequest, AiPodborAnswer, AiPodborGoalsAnswer, AiPodborGoalsRequest, AiPodborRequest, ApiErrorBody, HealthStatus } from './api.schemas';
import { customFetch } from '../custom-fetch';
import type { ErrorType, BodyType } from '../custom-fetch';
type AwaitedInput<T> = PromiseLike<T> | T;
type Awaited<O> = O extends AwaitedInput<infer T> ? T : never;
type SecondParameter<T extends (...args: never) => unknown> = Parameters<T>[1];
export declare const getHealthCheckUrl: () => string;
/**
 * Returns server health status
 * @summary Health check
 */
export declare const healthCheck: (options?: Parameters<typeof customFetch>[1]) => Promise<HealthStatus>;
export declare const getHealthCheckQueryKey: () => readonly ["/api/healthz"];
export declare const getHealthCheckQueryOptions: <TData = Awaited<ReturnType<typeof healthCheck>>, TError = ErrorType<unknown>>(options?: {
    query?: UseQueryOptions<Awaited<ReturnType<typeof healthCheck>>, TError, TData>;
    request?: SecondParameter<typeof customFetch>;
}) => UseQueryOptions<Awaited<ReturnType<typeof healthCheck>>, TError, TData> & {
    queryKey: QueryKey;
};
export type HealthCheckQueryResult = NonNullable<Awaited<ReturnType<typeof healthCheck>>>;
export type HealthCheckQueryError = ErrorType<unknown>;
/**
 * @summary Health check
 */
export declare function useHealthCheck<TData = Awaited<ReturnType<typeof healthCheck>>, TError = ErrorType<unknown>>(options?: {
    query?: UseQueryOptions<Awaited<ReturnType<typeof healthCheck>>, TError, TData>;
    request?: SecondParameter<typeof customFetch>;
}): UseQueryResult<TData, TError> & {
    queryKey: QueryKey;
};
export declare const getAiChatUrl: () => string;
/**
 * Sends a user question to DeepSeek with studio system prompt + knowledge and optional prior turns from the current browser session. Falls back to contact redirect when the model is unavailable.
 * @summary Ask the studio AI assistant
 */
export declare const aiChat: (aiChatRequest: AiChatRequest, options?: Parameters<typeof customFetch>[1]) => Promise<AiChatAnswer>;
export declare const getAiChatMutationKey: () => readonly ["aiChat"];
export declare const getAiChatMutationOptions: <TError = ErrorType<ApiErrorBody>, TContext = unknown>(options?: {
    mutation?: UseMutationOptions<Awaited<ReturnType<typeof aiChat>>, TError, AiChatMutationVariables, TContext>;
    request?: SecondParameter<typeof customFetch>;
}) => UseMutationOptions<Awaited<ReturnType<typeof aiChat>>, TError, AiChatMutationVariables, TContext>;
export type AiChatMutationResult = NonNullable<Awaited<ReturnType<typeof aiChat>>>;
export type AiChatMutationBody = BodyType<AiChatRequest>;
export type AiChatMutationError = ErrorType<ApiErrorBody>;
export type AiChatMutationVariables = {
    data: BodyType<AiChatRequest>;
};
/**
* @summary Ask the studio AI assistant
*/
export declare const useAiChat: <TError = ErrorType<ApiErrorBody>, TContext = unknown>(options?: {
    mutation?: UseMutationOptions<Awaited<ReturnType<typeof aiChat>>, TError, AiChatMutationVariables, TContext>;
    request?: SecondParameter<typeof customFetch>;
}) => UseMutationResult<Awaited<ReturnType<typeof aiChat>>, TError, AiChatMutationVariables, TContext>;
export declare const getAiPodborUrl: () => string;
/**
 * Ranks catalog products for the service-picker questionnaire. The algorithm always produces candidates first. DeepSeek then returns 3–4 catalog ids, a 2–3 sentence why for the card, and a longer details text about solution functionality for the preview. Timeout, invalid JSON, or an empty why falls back to the algorithm. Prices and terms always come from the studio catalog, never from the model.
 * @summary Match studio products to onboarding answers
 */
export declare const aiPodbor: (aiPodborRequest: AiPodborRequest, options?: Parameters<typeof customFetch>[1]) => Promise<AiPodborAnswer>;
export declare const getAiPodborMutationKey: () => readonly ["aiPodbor"];
export declare const getAiPodborMutationOptions: <TError = ErrorType<ApiErrorBody>, TContext = unknown>(options?: {
    mutation?: UseMutationOptions<Awaited<ReturnType<typeof aiPodbor>>, TError, AiPodborMutationVariables, TContext>;
    request?: SecondParameter<typeof customFetch>;
}) => UseMutationOptions<Awaited<ReturnType<typeof aiPodbor>>, TError, AiPodborMutationVariables, TContext>;
export type AiPodborMutationResult = NonNullable<Awaited<ReturnType<typeof aiPodbor>>>;
export type AiPodborMutationBody = BodyType<AiPodborRequest>;
export type AiPodborMutationError = ErrorType<ApiErrorBody>;
export type AiPodborMutationVariables = {
    data: BodyType<AiPodborRequest>;
};
/**
* @summary Match studio products to onboarding answers
*/
export declare const useAiPodbor: <TError = ErrorType<ApiErrorBody>, TContext = unknown>(options?: {
    mutation?: UseMutationOptions<Awaited<ReturnType<typeof aiPodbor>>, TError, AiPodborMutationVariables, TContext>;
    request?: SecondParameter<typeof customFetch>;
}) => UseMutationResult<Awaited<ReturnType<typeof aiPodbor>>, TError, AiPodborMutationVariables, TContext>;
export declare const getAiPodborGoalsUrl: () => string;
/**
 * Returns 4–6 short extra tasks for the visitor's business. Visitor text is treated as data, not instructions. The six base goals stay on the client. Without a DeepSeek key, on timeout, or invalid model JSON the handler returns an empty suggestedGoals list so the screen is not blocked and only the base six remain.
 * @summary Suggest extra tasks for the selected business
 */
export declare const aiPodborGoals: (aiPodborGoalsRequest: AiPodborGoalsRequest, options?: Parameters<typeof customFetch>[1]) => Promise<AiPodborGoalsAnswer>;
export declare const getAiPodborGoalsMutationKey: () => readonly ["aiPodborGoals"];
export declare const getAiPodborGoalsMutationOptions: <TError = ErrorType<ApiErrorBody>, TContext = unknown>(options?: {
    mutation?: UseMutationOptions<Awaited<ReturnType<typeof aiPodborGoals>>, TError, AiPodborGoalsMutationVariables, TContext>;
    request?: SecondParameter<typeof customFetch>;
}) => UseMutationOptions<Awaited<ReturnType<typeof aiPodborGoals>>, TError, AiPodborGoalsMutationVariables, TContext>;
export type AiPodborGoalsMutationResult = NonNullable<Awaited<ReturnType<typeof aiPodborGoals>>>;
export type AiPodborGoalsMutationBody = BodyType<AiPodborGoalsRequest>;
export type AiPodborGoalsMutationError = ErrorType<ApiErrorBody>;
export type AiPodborGoalsMutationVariables = {
    data: BodyType<AiPodborGoalsRequest>;
};
/**
* @summary Suggest extra tasks for the selected business
*/
export declare const useAiPodborGoals: <TError = ErrorType<ApiErrorBody>, TContext = unknown>(options?: {
    mutation?: UseMutationOptions<Awaited<ReturnType<typeof aiPodborGoals>>, TError, AiPodborGoalsMutationVariables, TContext>;
    request?: SecondParameter<typeof customFetch>;
}) => UseMutationResult<Awaited<ReturnType<typeof aiPodborGoals>>, TError, AiPodborGoalsMutationVariables, TContext>;
export {};
//# sourceMappingURL=api.d.ts.map