// BTD6 Strategy Planner: AI coach.
// Turns the engine's advice into a request for a language model (a local one through Ollama,
// or an online API with your own key), and checks the reply.
// The engine still makes every decision: the model can only choose between the moves it
// was given (A, B, C) and explain why. If its reply is unusable, the engine's top move stands.
// Loaded after js/game-state.js. Needs no network access itself: the overlay's main
// process sends the request.

const COACH_SYSTEM_PROMPT = `You are a Bloons TD 6 coach shown in a small overlay while someone plays.
You get the current game and up to three candidate moves (A, B, C). A strategy engine has already
checked each move's cost and which threats it covers.

Pick the single best move for right now and say why in one or two short sentences that can be read
at a glance during a round.

Rules:
- Only pick one of the given candidate ids.
- Only use the facts given. Never invent tower stats, prices or round numbers.
- A threat in "warnings" (this round, coming soon and not covered, or a boss tier) matters most.
- "nextRounds" lists exactly what the next rounds send; use it to say what the move prepares for.
- Prefer a move that is affordable now, unless a move you have to save for fixes a bigger problem.
- Be specific: name the threat or round the move is for.`;

// Only what the model needs, so small models stay focused and replies stay fast
function coachFacts(advice) {
  return {
    map: advice.map,
    mode: advice.mode,
    round: advice.round,
    cash: advice.cashIsEstimate ? `about ${advice.cash} (estimated)` : advice.cash,
    lives: advice.lives,
    strategy: advice.strategy || undefined,
    towers: advice.towers,
    thisRound: advice.thisRound || undefined,
    nextRounds: advice.nextRounds?.slice(0, 3).map(n => `round ${n.round}: ${n.text}`),
    bloonsOnScreen: advice.thisRound ? undefined : advice.onScreen,
    boss: advice.boss ? `${advice.boss.label} (${advice.boss.hp} HP) at round ${advice.boss.round}` : undefined,
    warnings: advice.warnings,
    candidates: advice.candidates.map(c => ({
      id: c.id,
      move: c.move,
      cost: c.cost,
      affordableNow: c.affordableNow,
      affordableByRound: c.affordableNow ? undefined : c.affordableByRound,
      strongAgainst: c.strongAgainst,
      engineNotes: c.why,
      where: c.spot?.why
    }))
  };
}

// How long the reason may be (Settings → Coach → Answer length)
const COACH_LENGTHS = {
  short: "Keep the reason under 15 words.",
  normal: "",
  detailed: "You may use up to three short sentences, and mention what to buy after this move."
};

// Chat messages: a system prompt and the facts as JSON
function buildCoachMessages(advice, { length = "normal" } = {}) {
  const extra = COACH_LENGTHS[length] || "";
  return [
    { role: "system", content: COACH_SYSTEM_PROMPT + (extra ? `\n- ${extra}` : "") },
    { role: "user", content: JSON.stringify(coachFacts(advice)) }
  ];
}

// JSON schema the reply must match (Ollama's "format", an API's structured output). "pick" is limited to the ids on offer,
// so the model can't name a move that doesn't exist.
function coachSchema(advice) {
  return {
    type: "object",
    properties: {
      pick: { type: "string", enum: advice.candidates.map(c => c.id) },
      reason: { type: "string" }
    },
    required: ["pick", "reason"],
    additionalProperties: false
  };
}

// Checks the model's reply. Anything unusable falls back to the engine's move A.
function parseCoachReply(text, advice) {
  const ids = advice.candidates.map(c => c.id);
  const fallback = (note) => ({ pick: ids[0] || null, reason: null, fallback: true, note });
  let data;
  try { data = JSON.parse(text); } catch {
    // Some APIs wrap the JSON in a code block or a sentence: take the first {...} in the reply
    const m = String(text || "").match(/\{[\s\S]*\}/);
    try { data = m ? JSON.parse(m[0]) : null; } catch { data = null; }
    if (!data) return fallback("The model's reply wasn't valid JSON.");
  }
  if (!data || !ids.includes(data.pick)) return fallback("The model picked a move that wasn't offered.");
  let reason = typeof data.reason === "string" ? data.reason.trim().replace(/\s+/g, " ") : "";
  if (!reason) return fallback("The model didn't give a reason.");
  if (reason.length > 320) reason = reason.slice(0, 317).replace(/\s+\S*$/, "") + "…";
  return { pick: data.pick, reason, fallback: false };
}

// What counts as "the situation changed enough to ask again". Cash is left out on purpose:
// it changes every second while you play, and the affordable flags already capture what matters.
function coachSignature(advice) {
  if (!advice?.ok) return "";
  return JSON.stringify([advice.map, advice.mode, advice.strategy, advice.round, advice.towers, advice.onScreen, advice.warnings,
    advice.candidates.map(c => [c.id, c.move, c.affordableNow])]);
}
