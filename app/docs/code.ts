/** Writes the same request in each language the guide shows. */

export type Language = "curl" | "javascript" | "python";

export const LANGUAGES: { value: Language; label: string }[] = [
  { value: "curl", label: "Terminal" },
  { value: "javascript", label: "JavaScript" },
  { value: "python", label: "Python" },
];

export interface ApiRequest {
  method: string;
  /** The whole address. */
  url: string;
  body?: Record<string, unknown>;
  /** Set when a file comes back instead of data. */
  saveAs?: string;
}

export interface CodeLine {
  text: string;
  /** The field of the body this line belongs to, such as "items.0". */
  part?: string;
}

/** The body as JSON, with each line knowing which field it is part of. */
function bodyLines(
  body: Record<string, unknown>,
  indent: string,
  before: string,
  after: string,
): CodeLine[] {
  const pad = (text: string, part: string) =>
    text.split("\n").map((line) => ({ text: line, part }));
  const last = (index: number, all: unknown[]) =>
    index === all.length - 1 ? "" : ",";

  const lines = Object.entries(body).flatMap(([key, value], i, entries) => {
    if (!Array.isArray(value)) {
      const json = JSON.stringify(value, null, 2);
      return pad(`  "${key}": ${json}`, key).map((line, n, all) => ({
        ...line,
        text:
          (n === 0 ? line.text : `  ${line.text}`) +
          (n === all.length - 1 ? last(i, entries) : ""),
      }));
    }
    return [
      { text: `  "${key}": [` },
      // Two lines each: the first field, then the rest, so none runs too wide
      ...value.flatMap((item: Record<string, unknown>, n) => {
        const [first, ...rest] = Object.entries(item).map(
          ([name, field]) => `"${name}": ${JSON.stringify(field)}`,
        );
        return pad(
          `    { ${first},\n      ${rest.join(", ")} }${last(n, value)}`,
          `${key}.${n}`,
        );
      }),
      { text: `  ]${last(i, entries)}` },
    ];
  });

  return [
    { text: `${before}{` },
    ...lines.map((line) => ({ ...line, text: indent + line.text })),
    { text: `${indent}}${after}` },
  ];
}

const plain = (text: string): CodeLine[] =>
  text.split("\n").map((line) => ({ text: line }));

export function writeCode(
  { method, url, body, saveAs }: ApiRequest,
  language: Language,
): CodeLine[] {
  if (language === "curl") {
    const flags = [
      ...(method === "GET" || body ? [] : [`-X ${method}`]),
      ...(body && method !== "POST" ? [`-X ${method}`] : []),
      `-H "Authorization: Bearer YOUR_KEY"`,
      ...(body ? [`-H "Content-Type: application/json"`] : []),
      ...(saveAs ? [`-o ${saveAs}`] : []),
    ];
    const head = [`curl "${url}"`, ...flags].join(" \\\n  ");
    return body
      ? [...plain(`${head} \\`), ...bodyLines(body, "  ", "  -d '", "'")]
      : plain(head);
  }

  if (language === "javascript") {
    const end = saveAs
      ? "const pdf = await response.arrayBuffer();"
      : "const { data } = await response.json();";
    return [
      ...plain(`const response = await fetch("${url}", {`),
      ...(method === "GET" ? [] : plain(`  method: "${method}",`)),
      ...plain(
        body
          ? `  headers: {\n    Authorization: "Bearer YOUR_KEY",\n    "Content-Type": "application/json",\n  },`
          : `  headers: { Authorization: "Bearer YOUR_KEY" },`,
      ),
      ...(body ? bodyLines(body, "  ", "  body: JSON.stringify(", "),") : []),
      ...plain(`});\n${end}`),
    ];
  }

  return [
    ...plain(
      `import requests\n\nresponse = requests.${method.toLowerCase()}(\n    "${url}",\n    headers={"Authorization": "Bearer YOUR_KEY"},`,
    ),
    ...(body
      ? bodyLines(body, "    ", "    json=", ",").map((line) => ({
          ...line,
          // Python writes these with a capital
          text: line.text.replace(/: (true|false)\b/g, (_, word) =>
            word === "true" ? ": True" : ": False",
          ),
        }))
      : []),
    ...plain(
      saveAs
        ? `)\nopen("${saveAs}", "wb").write(response.content)`
        : `)\ndata = response.json()["data"]`,
    ),
  ];
}
