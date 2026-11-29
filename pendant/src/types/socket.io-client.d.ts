// Ambient-Typ fuer socket.io-client v2 (liefert keine eigenen Typen mit).
// v2 ist CommonJS: module.exports ist die io-Funktion selbst -> Default-Import.
declare module 'socket.io-client' {
  import type { SocketLike } from '../lib/socket';
  const io: (url: string, opts?: Record<string, unknown>) => SocketLike;
  export default io;
}
