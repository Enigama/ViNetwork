export interface RequestListSnapshot {
  previousRequests: unknown[];
  previousCount: number;
  currentRequests: unknown[];
}

// Did the request list change since the last render?
//
// Reference inequality alone isn't enough: a filtered/searched result or a
// completion update's array-spread produces a new array object, but a
// brand-new live request is pushed in place onto the *same* array object (no
// reassignment), so it also needs a count comparison against a frozen
// previous count to be detected.
export function hasRequestListChanged({
  previousRequests,
  previousCount,
  currentRequests,
}: RequestListSnapshot): boolean {
  return previousRequests !== currentRequests || currentRequests.length !== previousCount;
}
