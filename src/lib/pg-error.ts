// drizzle wraps driver errors; the pg code lives on `.cause` or on the error itself.
export function pgCode(e: unknown): string | undefined {
  const err = e as { code?: string; cause?: { code?: string } };
  return err?.cause?.code ?? err?.code;
}
