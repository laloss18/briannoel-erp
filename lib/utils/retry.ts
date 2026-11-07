export interface RetryOptions {
  maxRetries?: number;
  initialDelayMs?: number;
  maxDelayMs?: number;
  backoffMultiplier?: number;
  jitter?: boolean;
  shouldRetry?: (error: unknown, attempt: number) => boolean;
}

/**
 * Executes an async operation with recursive exponential backoff and jitter.
 *
 * @param operation Async function to execute, receiving current attempt number (1-based).
 * @param options Configuration for retry attempts, delay, multiplier, and predicate.
 * @returns Resolves with the result of `operation` or rejects with the last encountered error.
 */
export async function retryWithBackoff<T>(
  operation: (attempt: number) => Promise<T>,
  options: RetryOptions = {},
): Promise<T> {
  const {
    maxRetries = 3,
    initialDelayMs = 300,
    maxDelayMs = 3000,
    backoffMultiplier = 2,
    jitter = true,
    shouldRetry = () => true,
  } = options;

  async function attemptStep(attempt: number): Promise<T> {
    try {
      return await operation(attempt);
    } catch (error) {
      if (attempt >= maxRetries || !shouldRetry(error, attempt)) {
        throw error;
      }

      const rawDelay = Math.min(
        maxDelayMs,
        initialDelayMs * Math.pow(backoffMultiplier, attempt - 1),
      );
      const delay = jitter
        ? Math.round(rawDelay * (0.8 + Math.random() * 0.4))
        : rawDelay;

      await new Promise<void>((resolve) => setTimeout(resolve, delay));
      return attemptStep(attempt + 1);
    }
  }

  return attemptStep(1);
}
