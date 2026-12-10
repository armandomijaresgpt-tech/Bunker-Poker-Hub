import {
  BotStyle,
  Card,
  GamePhase,
  HandEvaluation,
  PlayerActionType,
  PokerGameVariant,
  PotSlice,
  Rank,
  Suit,
  TableSeat,
} from '../types/poker';

const SUITS: Suit[] = ['spades', 'hearts', 'diamonds', 'clubs'];
const FULL_RANKS: Rank[] = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14];
const SHORT_DECK_RANKS: Rank[] = [6, 7, 8, 9, 10, 11, 12, 13, 14];

export const VARIANT_LABELS: Record<PokerGameVariant, string> = {
  texas_holdem: "Texas Hold'em",
  omaha: 'Omaha (4 Cartas)',
  short_deck: 'Short Deck (6+)',
  pineapple: 'Pineapple (3 Cartas)',
};

export function holeCardsCountForVariant(variant: PokerGameVariant): number {
  switch (variant) {
    case 'omaha':
      return 4;
    case 'pineapple':
      return 3;
    case 'texas_holdem':
    case 'short_deck':
    default:
      return 2;
  }
}

export function createDeck(variant: PokerGameVariant = 'texas_holdem'): Card[] {
  const ranks = variant === 'short_deck' ? SHORT_DECK_RANKS : FULL_RANKS;
  const deck: Card[] = [];
  for (const suit of SUITS) {
    for (const rank of ranks) {
      deck.push({
        id: `${rank}-${suit}`,
        suit,
        rank,
      });
    }
  }
  return shuffleDeck(deck);
}

export function shuffleDeck(cards: Card[]): Card[] {
  const arr = [...cards];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function formatRank(rank: Rank): string {
  switch (rank) {
    case 14:
      return 'A';
    case 13:
      return 'K';
    case 12:
      return 'Q';
    case 11:
      return 'J';
    default:
      return String(rank);
  }
}

export function suitSymbol(suit: Suit): string {
  switch (suit) {
    case 'spades':
      return '♠';
    case 'hearts':
      return '♥';
    case 'diamonds':
      return '♦';
    case 'clubs':
      return '♣';
  }
}

export function isRedSuit(suit: Suit): boolean {
  return suit === 'hearts' || suit === 'diamonds';
}

export function formatCardShort(card: Card): string {
  return `${formatRank(card.rank)}${suitSymbol(card.suit)}`;
}

function encodeScore(category: number, tiebreakers: number[]): number {
  let score = category * Math.pow(15, 5);
  for (let i = 0; i < 5; i++) {
    const val = tiebreakers[i] ?? 0;
    score += val * Math.pow(15, 4 - i);
  }
  return score;
}

function evaluateFiveCards(cards: Card[], isShortDeck: boolean = false): HandEvaluation {
  const sorted = [...cards].sort((a, b) => b.rank - a.rank);
  const ranks = sorted.map((c) => c.rank);
  const isFlush = sorted.every((c) => c.suit === sorted[0].suit);

  const uniqueRanks = Array.from(new Set(ranks));
  let isStraight = false;
  let straightHigh = 0;

  if (uniqueRanks.length === 5) {
    if (uniqueRanks[0] - uniqueRanks[4] === 4) {
      isStraight = true;
      straightHigh = uniqueRanks[0];
    } else if (
      !isShortDeck &&
      uniqueRanks[0] === 14 &&
      uniqueRanks[1] === 5 &&
      uniqueRanks[2] === 4 &&
      uniqueRanks[3] === 3 &&
      uniqueRanks[4] === 2
    ) {
      isStraight = true;
      straightHigh = 5;
    } else if (
      isShortDeck &&
      uniqueRanks[0] === 14 &&
      uniqueRanks[1] === 9 &&
      uniqueRanks[2] === 8 &&
      uniqueRanks[3] === 7 &&
      uniqueRanks[4] === 6
    ) {
      // Short Deck wheel: A-6-7-8-9
      isStraight = true;
      straightHigh = 9;
    }
  }

  const counts = new Map<number, number>();
  for (const r of ranks) {
    counts.set(r, (counts.get(r) ?? 0) + 1);
  }
  const groups = Array.from(counts.entries()).sort((a, b) => {
    if (b[1] !== a[1]) return b[1] - a[1];
    return b[0] - a[0];
  });

  if (isFlush && isStraight) {
    if (straightHigh === 14) {
      return { category: 9, name: 'Escalera Real', score: encodeScore(9, [14]), bestFive: sorted };
    }
    return {
      category: 8,
      name: 'Escalera de Color',
      score: encodeScore(8, [straightHigh]),
      bestFive: sorted,
    };
  }

  if (groups[0][1] === 4) {
    return {
      category: 7,
      name: 'Póker',
      score: encodeScore(7, [groups[0][0], groups[1][0]]),
      bestFive: sorted,
    };
  }

  // In Short Deck 6+, Flush (Color) outranks Full House!
  const flushRankCategory = isShortDeck ? 6 : 5;
  const fullHouseRankCategory = isShortDeck ? 5 : 6;

  if (isShortDeck && isFlush) {
    return {
      category: flushRankCategory,
      name: 'Color (6+)',
      score: encodeScore(flushRankCategory, ranks),
      bestFive: sorted,
    };
  }

  if (groups[0][1] === 3 && groups[1][1] === 2) {
    return {
      category: fullHouseRankCategory,
      name: 'Full House',
      score: encodeScore(fullHouseRankCategory, [groups[0][0], groups[1][0]]),
      bestFive: sorted,
    };
  }

  if (!isShortDeck && isFlush) {
    return {
      category: 5,
      name: 'Color',
      score: encodeScore(5, ranks),
      bestFive: sorted,
    };
  }

  if (isStraight) {
    return {
      category: 4,
      name: 'Escalera',
      score: encodeScore(4, [straightHigh]),
      bestFive: sorted,
    };
  }

  if (groups[0][1] === 3) {
    return {
      category: 3,
      name: 'Trío',
      score: encodeScore(3, [groups[0][0], groups[1][0], groups[2][0]]),
      bestFive: sorted,
    };
  }

  if (groups[0][1] === 2 && groups[1][1] === 2) {
    return {
      category: 2,
      name: 'Doble Pareja',
      score: encodeScore(2, [groups[0][0], groups[1][0], groups[2][0]]),
      bestFive: sorted,
    };
  }

  if (groups[0][1] === 2) {
    return {
      category: 1,
      name: 'Pareja',
      score: encodeScore(1, [groups[0][0], groups[1][0], groups[2][0], groups[3][0]]),
      bestFive: sorted,
    };
  }

  return {
    category: 0,
    name: 'Carta Alta',
    score: encodeScore(0, ranks),
    bestFive: sorted,
  };
}

function getCombinations<T>(arr: T[], k: number): T[][] {
  const result: T[][] = [];
  function backtrack(start: number, current: T[]) {
    if (current.length === k) {
      result.push([...current]);
      return;
    }
    for (let i = start; i < arr.length; i++) {
      current.push(arr[i]);
      backtrack(i + 1, current);
      current.pop();
    }
  }
  backtrack(0, []);
  return result;
}

export function evaluateBestHand(
  holeCards: Card[],
  communityCards: Card[] = [],
  variant: PokerGameVariant = 'texas_holdem'
): HandEvaluation {
  const isShortDeck = variant === 'short_deck';
  const combined = [...holeCards, ...communityCards];

  if (combined.length < 2) {
    return { category: 0, name: 'Sin Cartas', score: 0, bestFive: combined };
  }

  // Preflop partial read before flop is dealt
  if (communityCards.length < 3 || (variant === 'omaha' && communityCards.length < 3)) {
    const sorted = [...holeCards].sort((a, b) => b.rank - a.rank);
    const counts = new Map<number, number>();
    for (const c of sorted) counts.set(c.rank, (counts.get(c.rank) ?? 0) + 1);
    const topPair = Array.from(counts.entries()).find(([, cnt]) => cnt >= 2);
    return {
      category: topPair ? 1 : 0,
      name: topPair ? `Pareja de ${formatRank(topPair[0] as Rank)}` : `Carta Alta ${formatRank(sorted[0].rank)}`,
      score: topPair ? encodeScore(1, [topPair[0]]) : encodeScore(0, sorted.map((c) => c.rank)),
      bestFive: sorted,
    };
  }

  // Omaha strictly requires exactly 2 hole cards + 3 community cards
  if (variant === 'omaha' && holeCards.length >= 2 && communityCards.length >= 3) {
    const holePairs = getCombinations(holeCards, 2);
    const boardTriples = getCombinations(communityCards, 3);
    let best: HandEvaluation | null = null;
    for (const hp of holePairs) {
      for (const bt of boardTriples) {
        const evalRes = evaluateFiveCards([...hp, ...bt], false);
        if (!best || evalRes.score > best.score) {
          best = evalRes;
        }
      }
    }
    return best ?? evaluateFiveCards(combined.slice(0, 5), false);
  }

  // Texas Hold'em, Short Deck 6+, and Pineapple (best 5 of all available)
  if (combined.length === 5) {
    return evaluateFiveCards(combined, isShortDeck);
  }

  const combos = getCombinations(combined, 5);
  let best: HandEvaluation | null = null;
  for (const combo of combos) {
    const evalResult = evaluateFiveCards(combo, isShortDeck);
    if (!best || evalResult.score > best.score) {
      best = evalResult;
    }
  }
  return best ?? evaluateFiveCards(combined.slice(0, 5), isShortDeck);
}

/**
 * Computes exact Main Pot and Side Pots (Bote Principal & Botes Secundarios)
 * when one or more players go All-In with unequal stacks.
 */
export function computePotSlices(seats: TableSeat[]): PotSlice[] {
  const contributors = seats.filter((s) => s.totalBetInHand > 0);
  if (contributors.length === 0) return [];

  const uniqueLevels = Array.from(
    new Set(contributors.filter((s) => !s.folded).map((s) => s.totalBetInHand))
  ).sort((a, b) => a - b);

  // Fallback if everyone folded except one or all contributors folded at same level
  if (uniqueLevels.length === 0) {
    const total = contributors.reduce((sum, s) => sum + s.totalBetInHand, 0);
    return [
      {
        id: 'pot-main',
        label: 'Bote Principal',
        amount: total,
        eligibleSeatIds: seats.filter((s) => !s.folded).map((s) => s.id),
      },
    ];
  }

  const slices: PotSlice[] = [];
  let prevCap = 0;

  for (let i = 0; i < uniqueLevels.length; i++) {
    const cap = uniqueLevels[i];
    let sliceAmount = 0;
    for (const s of contributors) {
      const contribution = Math.max(0, Math.min(s.totalBetInHand, cap) - prevCap);
      sliceAmount += contribution;
    }
    if (sliceAmount > 0) {
      const eligible = seats
        .filter((s) => !s.folded && s.totalBetInHand >= cap)
        .map((s) => s.id);
      slices.push({
        id: i === 0 ? 'pot-main' : `pot-side-${i}`,
        label: i === 0 ? 'Bote Principal' : `Bote Secundario #${i}`,
        amount: sliceAmount,
        eligibleSeatIds: eligible,
      });
    }
    prevCap = cap;
  }

  // Any uncalled excess bet above max non-folded cap merges into last pot or returns;
  // here we merge any folded-only excess into the last slice if needed
  const maxCovered = prevCap;
  let extraFolded = 0;
  for (const s of contributors) {
    if (s.totalBetInHand > maxCovered) {
      extraFolded += s.totalBetInHand - maxCovered;
    }
  }
  if (extraFolded > 0 && slices.length > 0) {
    slices[slices.length - 1].amount += extraFolded;
  }

  // Merge consecutive slices with identical eligibleSeatIds for cleaner presentation
  const merged: PotSlice[] = [];
  for (const slice of slices) {
    const prev = merged[merged.length - 1];
    if (
      prev &&
      prev.eligibleSeatIds.length === slice.eligibleSeatIds.length &&
      prev.eligibleSeatIds.every((id) => slice.eligibleSeatIds.includes(id))
    ) {
      prev.amount += slice.amount;
    } else {
      merged.push({ ...slice, label: merged.length === 0 ? 'Bote Principal' : `Bote Secundario #${merged.length}` });
    }
  }

  return merged;
}

function preflopStrength(cards: Card[]): number {
  if (cards.length < 2) return 0.3;
  const sorted = [...cards].sort((a, b) => b.rank - a.rank);
  const a = sorted[0];
  const b = sorted[1];
  const suited = a.suit === b.suit;
  const gap = a.rank - b.rank;
  let score = 0.18;

  if (a.rank === b.rank) {
    score = 0.56 + (a.rank / 14) * 0.38;
  } else {
    score = ((a.rank + b.rank) / 28) * 0.65;
    if (suited) score += 0.08;
    if (gap <= 2) score += 0.06;
    if (a.rank >= 13 && b.rank >= 10) score += 0.14;
  }
  return Math.min(1, Math.max(0.1, score));
}

export interface BotDecision {
  action: PlayerActionType;
  raiseTo?: number;
}

export function decideBotAction(
  seat: TableSeat,
  communityCards: Card[],
  phase: GamePhase,
  highestBet: number,
  minRaiseDelta: number,
  pot: number,
  bigBlind: number,
  variant: PokerGameVariant = 'texas_holdem',
  isPotLimit: boolean = false
): BotDecision {
  const toCall = Math.max(0, highestBet - seat.currentBet);
  const style: BotStyle = seat.botStyle ?? 'Equilibrado';

  let strength = 0.35;
  if (phase === 'preflop') {
    strength = preflopStrength(seat.cards);
  } else {
    const evalHand = evaluateBestHand(seat.cards, communityCards, variant);
    strength = Math.min(1, 0.18 + evalHand.category * 0.11 + (evalHand.bestFive[0]?.rank ?? 7) / 70);
  }

  const aggressionBias =
    style === 'Agresivo' ? 0.14 : style === 'Calculador' ? 0.04 : style === 'Conservador' ? -0.09 : 0.0;
  const bluffChance = style === 'Agresivo' ? 0.18 : style === 'Equilibrado' ? 0.08 : 0.03;
  const isBluffing = Math.random() < bluffChance;
  const effectiveStrength = Math.min(1, Math.max(0.05, strength + aggressionBias + (Math.random() - 0.5) * 0.12));

  const potOdds = toCall > 0 ? toCall / Math.max(1, pot + toCall) : 0;
  const potLimitCap = isPotLimit ? highestBet + pot + toCall : Infinity;
  const maxBetTotal = Math.min(seat.currentBet + seat.points, potLimitCap);
  const minRaiseTarget = Math.min(maxBetTotal, highestBet + Math.max(minRaiseDelta, bigBlind));

  if (toCall === 0) {
    if ((effectiveStrength > 0.62 || isBluffing) && seat.points > bigBlind) {
      const sizingFactor = effectiveStrength > 0.8 ? 0.75 : 0.5;
      const desiredBet = Math.max(bigBlind, Math.round((pot * sizingFactor) / 5) * 5);
      const raiseTo = Math.min(maxBetTotal, Math.max(minRaiseTarget, seat.currentBet + desiredBet));
      if (raiseTo >= seat.currentBet + seat.points) {
        return { action: 'allin', raiseTo: seat.currentBet + seat.points };
      }
      return { action: 'raise', raiseTo };
    }
    return { action: 'check' };
  }

  if (toCall >= seat.points) {
    if (effectiveStrength > 0.56 || potOdds < 0.22) {
      return { action: 'allin', raiseTo: seat.currentBet + seat.points };
    }
    return { action: 'fold' };
  }

  if (effectiveStrength > 0.74 && seat.points > toCall + bigBlind && Math.random() < 0.65) {
    const extra = Math.round((pot * 0.55) / 5) * 5;
    const raiseTo = Math.min(maxBetTotal, Math.max(minRaiseTarget, highestBet + extra));
    if (raiseTo >= seat.currentBet + seat.points) {
      return { action: 'allin', raiseTo: seat.currentBet + seat.points };
    }
    return { action: 'raise', raiseTo };
  }

  if (effectiveStrength >= potOdds + 0.14 || toCall <= bigBlind * 1.5 || isBluffing) {
    return { action: 'call' };
  }

  return { action: 'fold' };
}
