export interface Claim {
  id: string;
  kind: 'command' | 'path' | 'symbol' | 'version' | 'link' | 'badge';
  text: string;
  line: number;
  column: number;
  raw: string;
  file?: string;
}

export interface ClaimCheckResult {
  claim: Claim;
  status: 'verified' | 'stale' | 'unverifiable';
  detail?: string;
}
