// One-minute guides to the Reading & Writing skills. Examples are original.

/** @typedef {{ asks: string, steps: string[], know?: string[], trap: string, example: { q: string, a: string } }} Guide */

/** @type {Record<string, Guide>} */
export const RW_GUIDES = {
  WIC: {
    asks: 'Which word or phrase fits the blank, or what a word means in this sentence.',
    steps: [
      'Cover the choices. Read the whole text and put your own plain word in the blank.',
      'Find the clue that made you pick it: a contrast, a cause, or a restatement nearby.',
      'Match your word to a choice, then read the sentence once more with it in.',
    ],
    know: ['“But”, “although” and “despite” mean the blank goes against the clue.', 'A colon or dash often restates the blank in simpler words.'],
    trap: 'A familiar word used in its everyday meaning. The test likes second meanings, like “check” for “hold back”.',
    example: { q: 'Although critics expected the sequel to be dull, most found it ____.', a: '“Although” flips “dull”, so your word is something like “exciting”. Choose “engrossing”, not “predictable”.' },
  },
  TSP: {
    asks: 'What the text is for, or what one sentence does in it.',
    steps: [
      'Label each sentence with a job in two or three words: “gives old view”, “adds evidence”, “states problem”.',
      'For a purpose question, say what the author wanted you to know by the end.',
      'Check every word of the choice. Each half has to be true.',
    ],
    trap: 'A choice that describes something the text says but not why it’s there.',
    example: { q: 'A text describes how bees dance, then says one scientist doubted it until she filmed a hive. What does the second sentence do?', a: 'Its job is “doubt, then proof”. Pick the choice about evidence changing a mind, not the one that only says bees dance.' },
  },
  CTC: {
    asks: 'How the author of Text 2 would respond to an idea in Text 1.',
    steps: [
      'Sum up Text 1’s claim in one sentence.',
      'Sum up Text 2’s claim, then decide: agree, disagree, or agree in part?',
      'Throw out choices with the wrong direction first. Then check the reason.',
    ],
    trap: 'A choice that’s too strong. Most pairs disagree about one point, not everything.',
    example: { q: 'Text 1: tools prove early humans planned ahead. Text 2: similar tools can be made without planning.', a: 'Text 2 doesn’t deny the tools are real. It says they aren’t proof of planning. Pick that.' },
  },
  CID: {
    asks: 'The main idea of the text, or a detail it states.',
    steps: [
      'For the main idea, ask what most of the sentences are about and what they say about it.',
      'For a detail, go back and put your finger on the line that answers it.',
      'Pick the choice that says the same thing in different words.',
    ],
    trap: 'A true detail offered as the main idea. If it covers one sentence, it isn’t the main idea.',
    example: { q: 'Four sentences explain how a city cooled its streets with trees; one mentions the budget. Main idea?', a: 'Trees cooled the streets. The budget is a detail, even though it’s true.' },
  },
  COE: {
    asks: 'Which quotation, finding or number best supports or weakens a claim.',
    steps: [
      'Underline the claim and split it into parts: who, what, and which direction.',
      'Say what you’d have to see for it to be true.',
      'Test each choice against every part of the claim. For a table or graph, check the labels before the numbers.',
    ],
    know: ['“Weaken” means the choice makes the claim less likely, not that it’s about something else.'],
    trap: 'A choice that reads the graph correctly but doesn’t speak to the claim.',
    example: { q: 'Claim: the new route is faster at rush hour. Which data helps?', a: 'You need rush-hour times for both routes. A choice about total riders is true and useless.' },
  },
  INF: {
    asks: 'Which choice most logically completes the text.',
    steps: [
      'List the facts the text gives you, in order.',
      'Ask what has to be true if all of them are.',
      'Pick the choice that needs no new facts. The smallest step wins.',
    ],
    trap: 'A choice that sounds likely in real life but isn’t backed by the text.',
    example: { q: 'A plant only flowers after a frost. In a warm greenhouse it never flowered. So ____.', a: 'The greenhouse was probably too warm for frost. “The plant was unhealthy” adds something the text never said.' },
  },
  SYN: {
    asks: 'Which sentence uses the notes to reach a stated goal.',
    steps: [
      'Read the goal first, at the end of the question. Underline what it asks for.',
      'Go straight to the choices. Cross out any that don’t do that exact thing.',
      'Only look back at the notes if two are left.',
    ],
    trap: 'Accurate sentences that miss the goal. Nearly every choice is true, so truth doesn’t help.',
    example: { q: 'Goal: emphasize a difference between two telescopes.', a: 'The answer names both and has a contrast word like “while” or “whereas”. A sentence about one telescope is out.' },
  },
  TRA: {
    asks: 'Which transition connects two ideas.',
    steps: [
      'Cover the choices. Say how the second sentence relates to the first: same, opposite, result, example or next step.',
      'Pick the word from that group.',
      'If two choices mean the same thing, neither is right.',
    ],
    know: ['Result: therefore, thus, as a result.', 'Opposite: however, nevertheless, by contrast.', 'More of the same: moreover, in addition, similarly.', 'Example: for instance, specifically.'],
    trap: 'Choosing by sound. Any transition sounds fine until you name the relationship.',
    example: { q: 'The bridge was closed for repairs. ____, drivers used the ferry.', a: 'The second is a result of the first: “As a result”. “However” would mean a surprise.' },
  },
  BOU: {
    asks: 'Where sentences and parts of sentences should start, stop and join.',
    steps: [
      'Check each side of the punctuation: could it stand alone as a sentence?',
      'Both can: use a period, a semicolon, or a comma with and, but or so.',
      'Only one can: use a comma, a colon, a dash or nothing.',
    ],
    know: ['A comma alone can’t join two full sentences.', 'What comes before a colon must be a full sentence.', 'Extra information takes a matching pair: two commas or two dashes.', 'Don’t put a single comma between a subject and its verb.'],
    trap: 'Adding a comma where you’d take a breath. Test the two sides instead.',
    example: { q: 'The museum opened in 1912 ____ it now holds two million objects.', a: 'Both sides stand alone, so “1912; it” works. “1912, it” doesn’t.' },
  },
  FSS: {
    asks: 'The right verb, pronoun, possessive or word order.',
    steps: [
      'See what changes between the choices. That tells you which rule is being tested.',
      'For a verb, find its real subject and cross out everything between them.',
      'For an opening description, check that the very next noun is what it describes.',
    ],
    know: ['“The list of names is”, not “are”: the subject is “list”.', '“Its” belongs to it. “It’s” means it is.', 'One dog’s bowl, two dogs’ bowl.', 'Keep the tense the nearby sentences use.'],
    trap: 'Matching the verb to the nearest noun instead of the subject.',
    example: { q: 'The colors in the painting ____ faded.', a: 'Cross out “in the painting”. “The colors have faded.”' },
  },
};
