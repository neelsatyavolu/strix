// Practice draws save the fixed tests' questions for last, so drilling doesn't
// spoil a practice test the student hasn't taken yet.

/**
 * 0 = in no test, 1 = in a Strix test, 2 = in an official Bluebook test.
 * @param {{ questionId: string, externalId: string | null }} stub
 * @param {{ official: Set<string>, strix: Set<string> }} tests ids used by each kind
 */
export function testTier(stub, tests) {
  const inSet = (set) => set.has(stub.questionId) || (!!stub.externalId && set.has(stub.externalId));
  if (inSet(tests.official)) return 2;
  return inSet(tests.strix) ? 1 : 0;
}

/**
 * Older College Board questions have no externalId and show their math as
 * images, so sharper ones go first when both fit.
 * @param {{ externalId: string | null }} stub
 */
export const isOlder = (stub) => !stub.externalId;

/**
 * Draw order, lowest first: new free questions, new older-format ones, new
 * Strix-test questions, repeats, then official-test questions the student hasn't met.
 * @param {{ questionId: string, externalId: string | null, ibn?: string | null }} stub
 * @param {{ official: Set<string>, strix: Set<string> }} tests
 * @param {Set<string>} [seen]
 */
export function drawRank(stub, tests, seen) {
  if (seen?.has(stub.externalId ?? stub.ibn ?? stub.questionId)) return 3;
  const tier = testTier(stub, tests);
  if (tier === 0) return isOlder(stub) ? 1 : 0;
  return tier === 2 ? 4 : 2;
}
