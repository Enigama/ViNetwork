// Parses a request's query string, form data, and body into the sections
// shown by the Payload tab (Query String Parameters / Form Data / Request Payload).

export interface PayloadParam {
  key: string;
  value: string;
}

export interface PayloadSections {
  queryParams: PayloadParam[];
  formData: PayloadParam[] | null;
  jsonPayload: unknown | null;
  rawPayload: string | null;
}

export interface PayloadSource {
  url: string;
  requestHeaders: Record<string, string>;
  requestBody?: unknown;
}

function searchParamsToList(params: URLSearchParams): PayloadParam[] {
  const result: PayloadParam[] = [];
  params.forEach((value, key) => result.push({ key, value }));
  return result;
}

function parseQueryParams(url: string): PayloadParam[] {
  try {
    const parsed = new URL(url);
    return searchParamsToList(parsed.searchParams);
  } catch {
    return [];
  }
}

function getContentType(requestHeaders: Record<string, string>): string {
  const key = Object.keys(requestHeaders).find((k) => k.toLowerCase() === 'content-type');
  return key ? requestHeaders[key].toLowerCase() : '';
}

function parseUrlencodedFormData(body: string): PayloadParam[] {
  return searchParamsToList(new URLSearchParams(body));
}

// Caches the most recently parsed request's sections. A size-1 cache is
// enough because callers in the same render pass (the Payload-tab visibility
// check and the Payload tab's own render) always re-parse the same, currently
// selected request object before moving on to a different one.
let lastRequest: PayloadSource | null = null;
let lastSections: PayloadSections | null = null;

export function parseRequestPayload(request: PayloadSource): PayloadSections {
  if (request === lastRequest && lastSections !== null) {
    return lastSections;
  }

  const body = request.requestBody;
  let formData: PayloadParam[] | null = null;
  let jsonPayload: unknown | null = null;
  let rawPayload: string | null = null;

  if (typeof body === 'string' && body.length > 0) {
    const contentType = getContentType(request.requestHeaders);

    if (contentType.includes('application/x-www-form-urlencoded')) {
      formData = parseUrlencodedFormData(body);
    } else {
      try {
        jsonPayload = JSON.parse(body);
      } catch {
        rawPayload = body;
      }
    }
  }

  const sections: PayloadSections = {
    queryParams: parseQueryParams(request.url),
    formData,
    jsonPayload,
    rawPayload,
  };

  lastRequest = request;
  lastSections = sections;

  return sections;
}

export type PreviewTab = 'headers' | 'payload' | 'response' | 'preview';

export interface PayloadTabDecision {
  payloadTabVisible: boolean;
  nextPreviewTab: PreviewTab;
}

// Decides whether the Payload tab button should be shown for the newly
// selected request, and whether the active tab needs to fall back to
// Headers. The active tab is otherwise left exactly as it was - switching
// requests must never reset it on its own.
export function decidePayloadTabState(hasPayload: boolean, currentPreviewTab: PreviewTab): PayloadTabDecision {
  const fallbackNeeded = !hasPayload && currentPreviewTab === 'payload';

  return {
    payloadTabVisible: hasPayload,
    nextPreviewTab: fallbackNeeded ? 'headers' : currentPreviewTab,
  };
}

export function hasPayloadContent(sections: PayloadSections): boolean {
  return (
    sections.queryParams.length > 0 ||
    (sections.formData !== null && sections.formData.length > 0) ||
    sections.jsonPayload !== null ||
    sections.rawPayload !== null
  );
}
