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

export function parseRequestPayload(request: PayloadSource): PayloadSections {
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

  return {
    queryParams: parseQueryParams(request.url),
    formData,
    jsonPayload,
    rawPayload,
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
