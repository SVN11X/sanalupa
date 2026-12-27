export type CapabilityState='implemented'|'tested_fixture'|'tested_live'|'blocked_external'|'disabled_policy';
export type Health={state:CapabilityState;lastAttempt:string|null;lastSuccess:string|null;lastFailure:string|null;reason:string|null};
export type Cursor={offset:number;token:string|null};
export interface SourceConnector<TCandidate,TRaw,TNormalized>{
 id:string;
 discover(cursor:Cursor,limit:number):Promise<{candidates:TCandidate[];cursor:Cursor|null}>;
 fetch(candidate:TCandidate):Promise<TRaw>;
 normalize(raw:TRaw,candidate:TCandidate):TNormalized;
 health():Health;
}
