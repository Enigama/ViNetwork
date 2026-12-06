// Flattens a nested JSON value into the flat array of JsonNode rows the
// Preview tab's tree view renders. Caches each subtree by path, so that
// toggling one node's expansion only re-walks that node's own children -
// sibling subtrees whose value and expansion state are unchanged are reused
// as-is, instead of rebuilding the whole tree on every toggle.

import { JsonNode } from '../types';

export interface SubtreeCacheEntry {
  value: unknown;
  isExpanded: boolean;
  nodes: JsonNode[];
}

export type SubtreeCache = Map<string, SubtreeCacheEntry>;

export function createSubtreeCache(): SubtreeCache {
  return new Map();
}

export type ExpansionLookup = (path: string) => boolean;

function getValueType(value: unknown): JsonNode['type'] {
  if (value === null) return 'null';
  if (Array.isArray(value)) return 'array';
  const type = typeof value;
  if (type === 'object') return 'object';
  if (type === 'string') return 'string';
  if (type === 'number') return 'number';
  if (type === 'boolean') return 'boolean';
  return 'string'; // fallback
}

export function flattenJsonTree(
  obj: unknown,
  path: string,
  level: number,
  isPathExpanded: ExpansionLookup,
  cache: SubtreeCache
): JsonNode[] {
  if (obj === null) {
    return [
      {
        key: path.split('.').pop() || 'null',
        value: null,
        type: 'null',
        path: path || 'root',
        isExpanded: false,
        level,
      },
    ];
  }

  if (typeof obj !== 'object') {
    return [
      {
        key: path.split('.').pop() || '',
        value: obj,
        type: getValueType(obj),
        path: path || 'root',
        isExpanded: false,
        level,
      },
    ];
  }

  const entries = Array.isArray(obj)
    ? obj.map((v, i) => [String(i), v] as const)
    : Object.entries(obj as Record<string, unknown>);

  const nodes: JsonNode[] = [];

  for (const [key, value] of entries) {
    const isArrayItem = Array.isArray(obj);
    const nodePath = path ? (isArrayItem ? `${path}[${key}]` : `${path}.${key}`) : key;
    const isExpanded = isPathExpanded(nodePath);

    const cached = cache.get(nodePath);
    if (cached && cached.value === value && cached.isExpanded === isExpanded) {
      nodes.push(...cached.nodes);
      continue;
    }

    const node: JsonNode = {
      key,
      value,
      type: getValueType(value),
      path: nodePath,
      isExpanded,
      level,
    };

    let subtreeNodes: JsonNode[] = [node];

    if (isExpanded && value !== null && typeof value === 'object') {
      subtreeNodes = subtreeNodes.concat(
        flattenJsonTree(value, nodePath, level + 1, isPathExpanded, cache)
      );
    }

    cache.set(nodePath, { value, isExpanded, nodes: subtreeNodes });
    nodes.push(...subtreeNodes);
  }

  return nodes;
}
