// socket.io-client v2 liefert keine TypeScript-Typen mit.
// Wir nutzen daher eine permissive, lokale Signatur (handelt mit v2 und v3/4).
export interface SocketLike {
  on(event: string, cb: (...args: any[]) => void): this;
  once(event: string, cb: (...args: any[]) => void): this;
  off(event: string, cb?: (...args: any[]) => void): this;
  emit(event: string, ...args: any[]): this;
  close(): void;
  disconnect(): void;
  connected: boolean;
}
