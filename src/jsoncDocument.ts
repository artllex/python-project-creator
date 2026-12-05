import {
  createScanner,
  getNodeValue,
  Node,
  ParseError,
  parseTree,
  SyntaxKind,
} from "jsonc-parser";

// Parse with the same JSONC grammar used by VS Code. Only insert at tree
// boundaries; never reserialize existing user values, comments or whitespace.
function tree(text: string): Node {
  const errors: ParseError[] = [];
  const source = text.replace(/^\uFEFF/, " ");
  const root = parseTree(source, errors, { allowTrailingComma: true });
  if (errors.length || !root || root.type !== "object") {
    throw new Error(
      "Invalid JSONC. Existing configuration will not be overwritten.",
    );
  }
  const validate = (node: Node): void => {
    if (node.type === "object") {
      const keys = new Set<string>();
      for (const property of node.children ?? []) {
        const key = property.children![0].value as string;
        if (keys.has(key))
          throw new Error(`Invalid JSONC: duplicate key ${key}.`);
        keys.add(key);
      }
    }
    node.children?.forEach(validate);
  };
  validate(root);
  return root;
}

function property(node: Node, key: string): Node | undefined {
  return node.children?.find((child) => child.children?.[0].value === key)
    ?.children?.[1];
}

export function parseJsoncObject(text: string): Record<string, unknown> {
  return getNodeValue(tree(text)) as Record<string, unknown>;
}

function insert(text: string, node: Node, values: readonly string[]): string {
  if (!values.length) return text;
  const close = node.offset + node.length - 1;
  const last = node.children?.at(-1);
  const end = last ? last.offset + last.length : node.offset + 1;
  const scanner = createScanner(text.slice(end, close), true);
  const hasComma = scanner.scan() === SyntaxKind.CommaToken;
  const prefix =
    last && !hasComma
      ? text.slice(0, end) + "," + text.slice(end, close)
      : text.slice(0, close);
  const nl = text.includes("\r\n") ? "\r\n" : "\n";
  const result =
    prefix +
    (prefix.endsWith("\n") ? "" : nl) +
    values.map((value) => `  ${value},`).join(nl) +
    nl +
    text.slice(close);
  tree(result);
  return result;
}

export function mergeJsoncDefaults(
  text: string,
  desired: Record<string, unknown>,
): string {
  tree(text);
  const merge = (keys: string[], defaults: Record<string, unknown>): void => {
    for (const [key, value] of Object.entries(defaults)) {
      let parent = tree(text);
      for (const part of keys) parent = property(parent, part)!;
      const current = property(parent, key);
      if (!current) {
        text = insert(text, parent, [
          `${JSON.stringify(key)}: ${JSON.stringify(value)}`,
        ]);
      } else if (
        current.type === "object" &&
        value !== null &&
        typeof value === "object" &&
        !Array.isArray(value)
      ) {
        merge([...keys, key], value as Record<string, unknown>);
      }
      // Manual values, including null, arrays and false, always win.
    }
  };
  merge([], desired);
  return text;
}

export function mergeJsoncRecommendations(
  text: string,
  desired: readonly string[],
): string {
  const root = tree(text);
  const current = property(root, "recommendations");
  const unwanted = property(root, "unwantedRecommendations");
  const strings = (node: Node | undefined, label: string): string[] => {
    if (!node) return [];
    if (
      node.type !== "array" ||
      node.children?.some((child) => child.type !== "string")
    ) {
      throw new Error(`Invalid ${label} array.`);
    }
    return getNodeValue(node) as string[];
  };
  const have = new Set(
    strings(current, "recommendations").map((value) => value.toLowerCase()),
  );
  const blocked = new Set(
    strings(unwanted, "unwantedRecommendations").map((value) =>
      value.toLowerCase(),
    ),
  );
  const added = desired.filter((value) => {
    const key = value.toLowerCase();
    if (have.has(key) || blocked.has(key)) return false;
    have.add(key);
    return true;
  });
  return current
    ? insert(
        text,
        current,
        added.map((value) => JSON.stringify(value)),
      )
    : mergeJsoncDefaults(text, { recommendations: added });
}
