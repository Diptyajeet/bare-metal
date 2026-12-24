import { partSchema } from '@bm/shared';

const NAME = partSchema.shape.nodes.element;
/** Looks at the bytes themselves, not at the file name or the type the browser claims. */
export function checkGlb(b: Uint8Array): string[] {
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength);
  if (b.length < 20 || v.getUint32(0, true) !== 0x46546c67) return ['This is not a GLB file.'];
  if (v.getUint32(4, true) !== 2) return ['Only glTF version 2 is supported.'];
  if (v.getUint32(8, true) !== b.length) return ['The file is incomplete.'];
  const len = v.getUint32(12, true);
  if (v.getUint32(16, true) !== 0x4e4f534a || 20 + len > b.length) return ['The file has no readable description.'];
  let doc: { nodes?: { name?: string; mesh?: number }[]; images?: { uri?: string }[]; buffers?: { uri?: string }[] };
  try { doc = JSON.parse(new TextDecoder().decode(b.subarray(20, 20 + len))) as typeof doc; } catch { return ['The description inside the file is damaged.']; }
  const out: string[] = [];
  if ([...(doc.images ?? []), ...(doc.buffers ?? [])].some((x) => x.uri && !x.uri.startsWith('data:'))) out.push('The file points to other files. Everything must be inside it.');
  const named = (doc.nodes ?? []).filter((n) => n.mesh !== undefined);
  if (!named.length) out.push('The file contains no objects.');
  for (const n of named.slice(0, 5000)) if (!NAME.safeParse((n.name ?? '').replace(/\.\d+$/, '')).success) out.push(`Object name "${(n.name ?? '').slice(0, 60)}" does not follow the naming rule (small letters, digits and _).`);
  return out.slice(0, 20);
}
